// 009.V6-02 ürün lojistik kartı (r41) — saf mantık. Asıl doğrulama sunucuda (product_logistics_set); burada yalnız girişi temizler
// ve sunucuya gitmeden bariz hataları aynı hata koduyla yakalar. Boş alan = null (sil). Ondalıkta virgül kabul edilir.
const blank = (s) => s == null || String(s).trim() === '';
export function parseLogisticsForm(f = {}) {
    const nameEn = blank(f.nameEn) ? null : String(f.nameEn).trim().replace(/\s+/g, ' ');
    if (nameEn && nameEn.length > 200) throw new Error('NAME_EN_TOO_LONG');
    const origin = blank(f.origin) ? null : String(f.origin).trim().toUpperCase();
    if (origin && !/^[A-Z]{2}$/.test(origin)) throw new Error('INVALID_ORIGIN_COUNTRY');
    let netKg = null;
    if (!blank(f.netKg)) {
        const t = String(f.netKg).trim().replace(',', '.');
        netKg = /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
        if (!(netKg > 0 && netKg < 100000)) throw new Error('INVALID_NET_WEIGHT');
    }
    let stdPack = null;
    if (!blank(f.stdPack)) {
        const t = String(f.stdPack).trim();
        stdPack = /^\d+$/.test(t) ? Number(t) : NaN;
        if (!(stdPack > 0 && stdPack <= 1000000)) throw new Error('INVALID_STD_PACK_QTY');
    }
    return { nameEn, origin, netKg, stdPack };
}
export function logisticsSummary(d = {}) {
    const v = (x, suf = '') => (x == null || x === '' ? '— girilmemiş' : `${x}${suf}`);
    return [['İngilizce tanım', v(d.nameEn)], ['Menşe ülke', v(d.originCountry)], ['Net ağırlık / adet', v(d.netWeightKg, ' kg')], ['Standart koli adedi', v(d.stdPackQty, ' adet')]];
}
/** Standart koli adedine göre koli önerisi: kalan adet kaç tam koli + artık. stdPack yoksa null. */
export function packSuggestion(qty, stdPack) {
    const q = Number(qty), s = Number(stdPack);
    if (!(s > 0) || !(q > 0)) return null;
    const full = Math.floor(q / s), rest = q - full * s;
    return { full, rest, boxes: full + (rest > 0 ? 1 : 0), text: `${q} adet = ${full} tam koli × ${s}${rest > 0 ? ` + 1 koli ${rest} adet` : ''} (toplam ${full + (rest > 0 ? 1 : 0)} koli)` };
}
