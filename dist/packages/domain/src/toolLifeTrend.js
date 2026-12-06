// KMI-028.04 — Takım ömrü trendi: SAF hesap. Yalnız kayıtlı haftalık kullanımdan; veri yoksa tahmin ÜRETİLMEZ.
/** rows: [{weekStart, usageMinutes, resets}] ; tool: {lifeMinutesRated, lifeMinutesUsed}. */
export function lifeTrendSummary(rows, tool) {
    const list = (rows ?? []).filter((r) => Number.isFinite(Number(r.usageMinutes)));
    const total = list.reduce((s, r) => s + Number(r.usageMinutes), 0);
    const resets = (rows ?? []).reduce((s, r) => s + Number(r.resets ?? 0), 0);
    const weeks = list.length;
    const rated = Number(tool?.lifeMinutesRated), used = Number(tool?.lifeMinutesUsed);
    const base = { weeks, totalMinutes: total, resets, avgWeekly: null, remainingMinutes: null, weeksLeft: null, note: '' };
    if (weeks === 0 || total <= 0) return { ...base, note: 'Kayıtlı kullanım yok; trend ve kalan süre hesaplanamaz' };
    const avgWeekly = Math.round((total / weeks) * 10) / 10;   // yalnız kullanım KAYDI olan haftaların ortalaması
    if (!(rated > 0) || !Number.isFinite(used)) return { ...base, avgWeekly, note: 'Nominal ömür tanımsız; kalan süre hesaplanamaz' };
    const remainingMinutes = Math.max(0, Math.round((rated - used) * 10) / 10);
    return { ...base, avgWeekly, remainingMinutes, weeksLeft: Math.round((remainingMinutes / avgWeekly) * 10) / 10, note: `Kayıtlı ${weeks} haftalık kullanım ortalamasına göre tahmindir; gerçek aşınma/kırılma bilgisi DEĞİLDİR` };
}
