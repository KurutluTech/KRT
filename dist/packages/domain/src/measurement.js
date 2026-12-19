// KMI r56 · Ölçüm hesapları (KMI-040 / KMI-041). Tolerans kontrol planındaki gibi SAPMA'dır: sınırlar = nominal + alt … nominal + üst. Kararı sunucu verir; buradaki sonuç ön gösterimdir.
export const SPC_MIN = 25;
const fix = (x) => Number(x.toFixed(9)); // 32 + 0.02 gibi toplamlarda kayan nokta artığı kalmasın
export const limitsOf = (c) => ({ lo: fix(Number(c.nominal) + Number(c.tolLower)), hi: fix(Number(c.nominal) + Number(c.tolUpper)) });
/** "32,015" → 32.015; anlaşılmayan yazı null (binlik ayırıcı kabul edilmez: yanlış okunmasın). */
export const parseMeasured = (s) => { const t = String(s ?? '').trim(); return /^[-+]?\d+([.,]\d+)?$/.test(t) ? Number(t.replace(',', '.')) : null; };
export const isInside = (c, v) => { const { lo, hi } = limitsOf(c); return v >= lo && v <= hi; };
export const numTr = (n) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 6, useGrouping: false }).format(Number(n));
export const limitText = (c) => { const { lo, hi } = limitsOf(c); return `${numTr(lo)} … ${numTr(hi)} ${c.unit}`; };
/** Yöntemi mastar / pim / şablon olan karakteristikte "geçti / geçmedi" de seçilebilir. */
export const isGauge = (c) => /mastar|\bpim\b|şablon/i.test(String(c.method ?? ''));
/** Bu aşamanın (ilk parçada: bu turun) ve geçerli planın son ölçümleri: kod → ölçüm. */
export function latestByCode(sheet) {
    const out = new Map();
    for (const m of sheet.measurements ?? [])
        if (m.stage === sheet.stage && m.planId === sheet.plan?.id && (!sheet.roundFrom || Date.parse(m.at) >= Date.parse(sheet.roundFrom)))
            out.set(m.code, m);
    return out;
}
export function progressOf(sheet) {
    const rows = sheet.plan?.rows ?? [], last = latestByCode(sheet);
    const out = rows.filter((c) => last.get(c.code)?.result === 'FAIL').map((c) => c.code);
    return { total: rows.length, done: rows.filter((c) => last.has(c.code)).length, out };
}
/** "İlk parça + her 25 parça" → 25; yazmıyorsa null. */
export const everyN = (f) => { const m = /her\s+(\d+)\s*parça/i.exec(String(f ?? '')); return m && Number(m[1]) > 0 ? Number(m[1]) : null; };
/** Üretilen adede göre ölçüm zamanı gelmiş (o kontrol noktasından beri ölçülmemiş) karakteristikler. */
export function dueRows(sheet) {
    if (sheet.stage !== 'IN_PROCESS')
        return [];
    const last = latestByCode(sheet), n = Number(sheet.produced ?? 0);
    return (sheet.plan?.rows ?? []).flatMap((c) => { const k = everyN(c.frequency), at = k ? Math.floor(n / k) * k : 0; return at > 0 && (last.get(c.code)?.pieceNo ?? 0) < at ? [{ code: c.code, at }] : []; });
}
/** Eğilim: proses içi, aynı plan, sayısal; aynı parçanın yeniden ölçümünde son değer geçerli. */
export function trendOf(sheet, code) {
    const by = new Map();
    for (const m of sheet.measurements ?? [])
        if (m.code === code && m.planId === sheet.plan?.id && m.stage === 'IN_PROCESS' && m.measured !== null && m.measured !== undefined) {
            by.delete(m.pieceNo);
            by.set(m.pieceNo, m);
        }
    return [...by.values()].sort((a, b) => a.pieceNo - b.pieceNo);
}
/** Son 6 değer hep artıyor ya da hep azalıyorsa yön; değilse null. */
export function driftOf(points) {
    const v = points.slice(-6).map((p) => Number(p.measured));
    if (v.length < 6)
        return null;
    const d = v.slice(1).map((x, i) => Math.sign(x - v[i]));
    return d.every((x) => x === 1) ? 'UP' : d.every((x) => x === -1) ? 'DOWN' : null;
}
/** Pp / Ppk yalnız en az 25 parça varsa. Alt sınırı doğal sıfır olan ölçüde (salgı, eş merkezlilik) yalnız üst sınır hesaplanır. */
export function spcOf(c, points) {
    const v = points.map((p) => Number(p.measured)), n = v.length;
    if (n < SPC_MIN)
        return { n, ready: false };
    const mean = v.reduce((a, b) => a + b, 0) / n, s = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)), { lo, hi } = limitsOf(c);
    if (!(s > 1e-9))
        return { n, ready: true, mean, s: 0, pp: null, ppk: null };
    const oneSided = Number(c.nominal) === 0 && lo === 0;
    return { n, ready: true, mean, s, pp: oneSided ? null : (hi - lo) / (6 * s), ppk: oneSided ? (hi - mean) / (3 * s) : Math.min(hi - mean, mean - lo) / (3 * s) };
}
