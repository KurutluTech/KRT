// KMI 002.V6-01 — veri kalitesi görevleri kişisel akışta: eksik müşteri ülkesi, sıfır/eksik birim fiyat, yayınlanmış revizyonu olmayan açık sipariş kalemi.
// Yalnız okur (RLS); kayıt/atama yok. Kaynak okunamazsa kalem UYDURULMAZ ve ana sorgu bozulmaz (boş = "okunamadı" olabilir; ana görev kaynağı kendi durumunu bildirir).
// NOT: GTİP r39'da product_master.gtip olarak eklendi; Ender Bey kararı K4 (17.12.2026) gereği ZORUNLU DEĞİL — bu yüzden eksik GTİP veri kalitesi görevi üretmez.
export const DQ_CAP = 50;
export function buildDataQualityItems({ customers = [], items = [], releasedProductIds = null, productCodes = new Map() } = {}) {
    const out = [];
    for (const c of customers.slice(0, DQ_CAP))
        out.push({ sourceType: 'CUSTOMER', sourceId: c.id, title: `Veri eksik: müşteri ülkesi — ${c.name ?? c.code ?? 'müşteri'}`, status: 'OPEN', route: `/musteriler?id=${encodeURIComponent(c.id)}`, role: 'MANAGEMENT', due: null, dataQuality: 'COUNTRY' });
    for (const it of items.slice(0, DQ_CAP)) {
        const open = (Number(it.qty) || 0) > (Number(it.qtyShipped) || 0);
        if (!open)
            continue;
        const code = productCodes.get(it.productId) ?? String(it.productId ?? '').slice(0, 8);
        if (!(Number(it.unitPrice) > 0))
            out.push({ sourceType: 'ORDER_ITEM', sourceId: it.id, title: `Veri eksik: birim fiyat — ${code}`, status: 'OPEN', route: `/siparisler?id=${encodeURIComponent(it.orderId)}`, role: 'MANAGEMENT', due: null, dataQuality: 'PRICE' });
        if (releasedProductIds instanceof Set && it.productId && !releasedProductIds.has(it.productId))
            out.push({ sourceType: 'PRODUCT', sourceId: it.productId, title: `Veri eksik: yayınlanmış revizyon — ${code}`, status: 'OPEN', route: `/urun-calisma?urun=${encodeURIComponent(it.productId)}`, role: 'CAM', due: null, dataQuality: 'REVISION' });
    }
    const seen = new Set();
    return out.filter((x) => { const k = `${x.sourceType}:${x.sourceId}:${x.dataQuality}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
const safe = async (fn, d) => { try { return await fn(); } catch { return d; } };
/** can: { customers, orders } — yalnız o ekranı açabilen kişi o veri eksiğini görür. */
export async function loadDataQualityItems(client, session, can) {
    const [customers, items] = await Promise.all([
        can.customers ? safe(() => client.select('customers', { columns: 'id,code,name,country', filters: { active: 'eq.true', or: '(country.is.null,country.eq.)' }, limit: DQ_CAP }, session), []) : [],
        can.orders ? safe(() => client.select('order_items', { columns: 'id,order_id,product_id,qty,qty_shipped,unit_price', limit: 500 }, session), []) : [],
    ]);
    let released = null;
    const pids = [...new Set(items.map((i) => i.productId).filter(Boolean))].slice(0, 100);
    if (pids.length) {
        const rows = await safe(() => client.select('product_revisions', { columns: 'product_id', filters: { status: 'eq.RELEASED', product_id: `in.(${pids.join(',')})` }, limit: 2000 }, session), null);
        if (rows && rows.length < 2000)
            released = new Set(rows.map((r) => r.productId));
    }
    const codes = new Map();
    if (pids.length)
        for (const p of await safe(() => client.select('products', { columns: 'id,code', filters: { id: `in.(${pids.join(',')})` }, limit: 100 }, session), []))
            codes.set(p.id, p.code);
    return buildDataQualityItems({ customers, items, releasedProductIds: released, productCodes: codes });
}
/** KMI-080.V6-02: puanı hedefin altındaki modül, sahibinin akışına tek kalem düşer; puan düzelince kalkar. Hedef konmamışsa sunucu boş döner. */
export async function loadLowQualityItems(client, session) {
    const rows = await safe(() => client.rpc('data_quality_tasks', {}, session), []);
    return (Array.isArray(rows) ? rows : []).filter((m) => m?.module && m.below === true).map((m) => ({ sourceType: 'DATA_QUALITY', sourceId: m.title, title: `Veri kalitesi düşük: ${m.title} %${m.score} (hedef %${m.threshold})${m.top ? ` — ${m.top}` : ''}`, status: 'OPEN', route: m.route, role: m.ownerRole, due: null, dataQuality: 'MODULE' }));
}
/** KMI-077.V6-02: beyan ile tezgâh verisi arasında eşiği aşan, incelenmemiş fark varsa karar yetkilisine tek kalem. Eşik yoksa sunucu 0 döner. */
export async function loadSourceDiffItems(client, session) {
    const r = await safe(() => client.rpc('source_compare_tasks', {}, session), null), n = Number(r?.open);
    return Number.isInteger(n) && n > 0 ? [{ sourceType: 'DATA_QUALITY', sourceId: 'Beyan ile tezgâh verisi', title: `Beyan ile tezgâh verisi uyuşmuyor: ${n} fark inceleme bekliyor`, status: 'OPEN', route: '/raporlar', role: 'MANAGEMENT', due: null, dataQuality: 'SOURCE' }] : [];
}
/** Görev kaynağına (task_floor sonucu) veri kalitesi kalemlerini ekler; asıl sonuç değişmez. */
export async function withDataQuality(floor, client, session, can) {
    if (!floor)
        return floor;
    const [rows, low, src] = await Promise.all([can.customers || can.orders ? loadDataQualityItems(client, session, can) : [], loadLowQualityItems(client, session), loadSourceDiffItems(client, session)]);
    const dq = [...rows, ...low, ...src];
    return dq.length ? { ...floor, derived: [...(floor.derived ?? []), ...dq] } : floor;
}
