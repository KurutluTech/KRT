// KMI-026.05 — Preset ölçüm geçerliliği ve capability: SAF hesap. Örnek sayısı yetersizse capability ÜRETİLMEZ.
export const MIN_SAMPLES = 5;
/** stats: {n, meanLen, stdevLen, outOfTol, maxRunoutUm, lastMeasuredAt}; asm: {nominalLengthMm, lengthToleranceMm}; today ISO gün. */
export function presetCapability(stats, asm, today) {
    const n = Number(stats?.n ?? 0);
    if (!(n > 0)) return { n: 0, level: 'YOK', cpk: null, note: 'Ölçüm kaydı yok', ageDays: null };
    const ageDays = stats.lastMeasuredAt && today ? Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(String(stats.lastMeasuredAt))) / 86400000) : null;
    const base = { n, level: 'YETERSİZ', cpk: null, outOfTol: Number(stats.outOfTol ?? 0), maxRunoutUm: stats.maxRunoutUm ?? null, ageDays };
    const tol = Number(asm?.lengthToleranceMm), nom = Number(asm?.nominalLengthMm), mean = Number(stats.meanLen), sd = Number(stats.stdevLen);
    if (n < MIN_SAMPLES) return { ...base, note: `${n} ölçüm var; capability için en az ${MIN_SAMPLES} ölçüm gerekir (hesaplanmadı)` };
    if (!(tol > 0) || !Number.isFinite(nom)) return { ...base, note: 'Nominal boy/tolerans tanımsız; capability hesaplanamaz' };
    if (!(sd > 0)) return { ...base, note: 'Ölçümler aynı; standart sapma 0, Cpk tanımsız' };
    const cpk = Math.round((Math.min(nom + tol - mean, mean - (nom - tol)) / (3 * sd)) * 100) / 100;
    return { ...base, level: cpk >= 1.33 ? 'YETERLİ' : cpk >= 1 ? 'SINIRDA' : 'YETERSİZ', cpk, note: `Boy Cpk ${cpk} (${n} ölçüm); ölçüm cihazı tekrarlanabilirliği (MSA) doğrulanmadı, ön gösterge` };
}
