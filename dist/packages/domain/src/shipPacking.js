// r40 KMI-061/062/063 — Koli / palet (paketleme istasyonu) saf mantığı. Kararlar sunucudadır
// (ship_packaging_gap, ship_package_* RPC); burada yalnız metin, özet ve etiket satırları üretilir.
import { addressLines } from './shipTo.js';
export const KIND_TR = { KOLI: 'Koli', PALET: 'Palet' };
const GAP_TR = {
    NO_PACKAGES: () => 'Henüz koli/palet açılmadı.',
    EMPTY_PACKAGE: (c) => `Boş paket: ${c} — içine parça koyun ya da silin.`,
    LOT_NOT_FULLY_PACKED: (c) => `Lot ${c} adedinin tamamı kolilere konmadı.`,
    LABEL_NOT_PRINTED: (c) => `Etiketi basılmadı: ${c}.`,
    LABEL_OUTDATED: (c) => `Etiketi eski: ${c}. Sevk adresi ya da müşteri etiket bilgisi değişti; etiketi yeniden basıp okutun.`,
    PACKAGE_NOT_SCANNED: (c) => `Okutulmadı: ${c} (içerik değiştiyse yeniden okutun).`,
};
/** Sunucu açık kodu → Türkçe. null = paketleme tam. Bilinmeyen kod gizlenmez. */
export function packingGapText(gap) {
    if (!gap) return null;
    const [code, arg = ''] = String(gap).split(':');
    const f = GAP_TR[code];
    return f ? f(arg) : `Paketleme açığı: ${gap}`;
}
export const SCAN_TR = {
    OK: { ok: true, text: 'Doğru koli/palet — okutma kaydedildi.' },
    WRONG_SHIPMENT: { ok: false, text: 'YANLIŞ SEVKİYAT: bu koli/palet başka bir sevkiyata ait. Ayırın.' },
    UNKNOWN: { ok: false, text: 'Kod tanınmadı: KMI koli/palet etiketi değil.' },
    NOT_PRINTED: { ok: false, text: 'Bu paketin etiketi henüz basılmamış; önce etiketi basın.' },
};
export function scanResult(r) {
    const s = SCAN_TR[r?.result] ?? { ok: false, text: `Okutma sonucu: ${r?.result ?? '—'}` };
    return { ...s, code: r?.code ?? '' };
}
/** "120 x 80 x 90", "120×80×90", "120*80*90" → "120x80x90"; boş → null; geçersiz → undefined. */
export function normalizeDims(s) {
    const v = String(s ?? '').trim().toLowerCase().replace(/[\s×*]+/g, 'x');
    if (!v) return null;
    return /^[0-9]{1,4}x[0-9]{1,4}x[0-9]{1,4}$/.test(v) ? v : undefined;
}
/** Hazırlık kaydındaki "paket bilgisi" alanı için özet: "PA000001 (KO000002, KO000003); KO000004". */
export function packagingRef(packages = []) {
    const pal = packages.filter((p) => p.kind === 'PALET');
    const kids = (id) => packages.filter((p) => p.parentId === id).map((p) => p.code);
    const loose = packages.filter((p) => p.kind === 'KOLI' && !p.parentId).map((p) => p.code);
    return [...pal.map((p) => `${p.code} (${kids(p.id).join(', ') || 'boş'})`), ...loose].join('; ');
}
/** Satır başına paketlenen / kalan. */
export function lineProgress(lines = []) {
    return lines.map((l) => ({ ...l, qty: Number(l.qty) || 0, packed: Number(l.packed) || 0, remaining: (Number(l.qty) || 0) - (Number(l.packed) || 0) }));
}
export function packingTotals(lines = [], packages = []) {
    const lp = lineProgress(lines);
    return {
        qty: lp.reduce((a, l) => a + l.qty, 0), packed: lp.reduce((a, l) => a + l.packed, 0),
        koli: packages.filter((p) => p.kind === 'KOLI').length, palet: packages.filter((p) => p.kind === 'PALET').length,
        scanned: packages.filter((p) => p.scanned).length, printed: packages.filter((p) => Number(p.prints) > 0).length,
    };
}
/** Paket için izinli işlemler (yalnız görünürlük; sunucu yine denetler). */
export function packageActions(p, { canManage, locked }) {
    if (!canManage || locked) return [];
    const a = [];
    if (p.kind === 'KOLI') a.push('PUT', 'MOVE');
    a.push('WEIGH', Number(p.prints) > 0 ? 'REPRINT' : 'PRINT');
    if (!Number(p.prints) && !(p.contents ?? []).length && !(Number(p.qty) > 0)) a.push('DELETE');
    return a;
}
/** Kurumsal etiket satırları (062.07/062.08). Fiyat/ticari veri yok (062.12). */
export function labelRows(d) {
    const en = d.language === 'TR_EN', L = (tr, e) => (en ? `${tr} / ${e}` : tr); // r72: müşteri isterse iki dilli başlık
    const to = addressLines(d.shipTo);
    const lots = (d.lots ?? []).map((l) => `${l.lot} (${l.qty})`).join(', ');
    return [
        [L('Müşteri', 'Customer'), d.customer], ...(to.length ? [[L('Sevk adresi', 'Ship to'), to.join(', ')]] : []), ...(d.shipTo?.unloadingPoint ? [[L('Boşaltma', 'Unloading'), d.shipTo.unloadingPoint]] : []), ...(d.supplierNo ? [[L('Tedarikçi no', 'Supplier no'), d.supplierNo]] : []),
        [L('Sipariş', 'PO'), d.customerPo], [L('Parça', 'Part'), [d.productCode, d.productName].filter(Boolean).join(' — ')],
        [L('Revizyon', 'Rev.'), d.revision], ['Lot', lots], [L('Miktar', 'Qty'), `${d.qty} ${d.unit ?? 'adet'}${en ? ' / pcs' : ''}`],
        [L(KIND_TR[d.kind] ?? d.kind, d.kind === 'PALET' ? 'Pallet' : 'Box'), `${d.seqNo} / ${d.seqOf}${d.kind === 'PALET' ? ` · ${d.childCount} koli` : ''}`],
        [L('Brüt', 'Gross'), d.grossKg != null ? `${d.grossKg} kg` : '—'], [L('Ölçü', 'Size'), d.dimsCm ? `${d.dimsCm} cm` : '—'], [L('İrsaliye', 'Delivery note'), d.deliveryNoteNo ?? '—'],
        // r41 lojistik kartı: yalnız girilmişse basılır
        ...(d.nameEn ? [['Description', d.nameEn]] : []), ...(d.originCountry ? [['Menşe / Origin', d.originCountry]] : []), ...(d.netTotalKg != null ? [['Net', `${Number(d.netTotalKg)} kg`]] : []),
    ];
}
export function newRequestId() {
    const c = globalThis.crypto;
    return c && typeof c.randomUUID === 'function' ? c.randomUUID() : `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
