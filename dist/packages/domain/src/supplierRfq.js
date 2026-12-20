// KMI r58 · 053 tedarikçi teklif kıyası (saf hesap). Kural sunucudadır (supplier_quote_reason_need); buradaki hesap yalnız ekrana nedenini yazar.
// Kur çevirisi YAPILMAZ: farklı para birimindeki fiyatlar birbiriyle kıyaslanmaz.
/** "1.234,50" / "1234.5" → sayı; boş → null; okunamayan → NaN. Tek noktadan sonra tam üç hane belirsizdir (1.234) → NaN. */
export function parsePrice(v) {
    const s = String(v ?? '').trim().replace(/\s/g, '');
    if (!s)
        return null;
    if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s) || /^\d+,\d+$/.test(s))
        return Number(s.replace(/\./g, '').replace(',', '.'));
    if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s))
        return NaN;
    return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
export const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const trDate = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '—');
/** Her tedarikçinin yalnız son teklifi. */
export function latestQuotes(rfq) {
    const m = new Map();
    for (const q of rfq.quotes)
        if (!m.has(q.supplierId) || m.get(q.supplierId).revision < q.revision)
            m.set(q.supplierId, q);
    return [...m.values()];
}
export const isExpired = (q, today) => !!q.validUntil && q.validUntil < today;
/** Kalem × tedarikçi tablosu. cheapest: aynı para birimindeki geçerli teklifler içinde en düşük (en az iki teklif varsa). late: bugün sipariş verilse istenen tarihe yetişmez. */
export function compareRfq(rfq, today) {
    const names = new Map(rfq.invites.map((i) => [i.supplierId, i.name]));
    const columns = latestQuotes(rfq).map((q) => ({ ...q, name: names.get(q.supplierId) ?? '—', expired: isExpired(q, today) })).sort((a, b) => a.name.localeCompare(b.name, 'tr'));
    const awarded = new Map(rfq.awards.map((a) => [a.requestId, a]));
    const rows = rfq.lines.map((line) => {
        const cells = columns.map((q) => {
            const l = q.lines.find((x) => x.requestId === line.requestId);
            if (!l)
                return null;
            const arrival = l.leadDays == null ? null : addDays(today, l.leadDays);
            return { quoteId: q.id, currency: q.currency, expired: q.expired, unitPrice: Number(l.unitPrice), total: Number(l.unitPrice) * Number(line.qty), leadDays: l.leadDays ?? null, arrival, late: !!(arrival && line.neededBy && arrival > line.neededBy), cheapest: false };
        });
        const valid = cells.filter((c) => c && !c.expired);
        for (const cur of new Set(valid.map((c) => c.currency))) {
            const same = valid.filter((c) => c.currency === cur), min = Math.min(...same.map((c) => c.unitPrice));
            if (same.length > 1)
                for (const c of same)
                    c.cheapest = c.unitPrice === min;
        }
        return { line, cells, mixed: new Set(valid.map((c) => c.currency)).size > 1, award: awarded.get(line.requestId) ?? null, open: line.status === 'APPROVED' };
    });
    return { columns, rows };
}
/** Gerekçe neden gerekiyor? Sunucudaki sırayla aynı. null = gerekmiyor. */
export function reasonNeed(cmp, quoteId, requestIds) {
    const need = new Set();
    for (const r of cmp.rows.filter((x) => requestIds.includes(x.line.requestId))) {
        const me = r.cells.find((c) => c?.quoteId === quoteId);
        const others = r.cells.filter((c) => c && c.quoteId !== quoteId && !c.expired);
        if (!me || !others.length)
            need.add('SINGLE_QUOTE');
        else if (others.some((c) => c.currency === me.currency && c.unitPrice < me.unitPrice))
            need.add('NOT_CHEAPEST');
        else if (others.some((c) => c.currency !== me.currency))
            need.add('MIXED_CURRENCY');
    }
    return ['NOT_CHEAPEST', 'SINGLE_QUOTE', 'MIXED_CURRENCY'].find((x) => need.has(x)) ?? null;
}
export const REASON_TR = {
    NOT_CHEAPEST: 'Seçilen kalemlerden en az birinde daha ucuz teklif var.',
    SINGLE_QUOTE: 'Seçilen kalemlerden en az birinde başka teklif yok.',
    MIXED_CURRENCY: 'Teklifler farklı para biriminde; KMI kur çevirmez.',
};
export const PO_TR = { DRAFT: 'Taslak', SUBMITTED: 'Onay bekliyor', APPROVED: 'Onaylandı', SENT: 'Gönderildi', PARTIALLY_RECEIVED: 'Kısmi geldi', RECEIVED: 'Geldi', CANCELLED: 'İptal' };
/** Teklif giriş formu → satırlar. Boş fiyat = tedarikçi o kaleme teklif vermedi. */
export function quoteLines(inputs) {
    const lines = [];
    for (const i of inputs) {
        const price = parsePrice(i.price);
        if (price === null) {
            if (String(i.lead ?? '').trim())
                return { error: `${i.label}: termin yazılmış ama fiyat boş.` };
            continue;
        }
        if (!(price > 0))
            return { error: `${i.label}: birim fiyat anlaşılamadı. Örnek: 1234,50` };
        const lead = String(i.lead ?? '').trim();
        if (lead && !(/^\d{1,3}$/.test(lead) && Number(lead) <= 730))
            return { error: `${i.label}: termin 0–730 gün arasında tam sayı olmalı.` };
        lines.push({ requestId: i.requestId, unitPrice: price, leadDays: lead ? Number(lead) : null });
    }
    return lines.length ? { lines } : { error: 'En az bir kaleme fiyat yazın.' };
}
