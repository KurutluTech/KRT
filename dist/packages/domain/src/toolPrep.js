// KMI-022/024/025 — Holder, takım montajı ve preset: SAF görünüm kuralları. Sunucu kapıları (tool_assembly_mark_ready vb.) esastır; bu modül aynı kuralı GÖSTERİR.
export const HOLDER_TYPE_TR = { SHRINK: 'Shrink (ısıl)', HYDRAULIC: 'Hidrolik', ER_COLLET: 'ER pens', WELDON: 'Weldon', MILLING_CHUCK: 'Freze mandreni', DRILL_CHUCK: 'Matkap mandreni', OTHER: 'Diğer' };
export const ASM_STATE_TR = { ASSEMBLED: 'Monte edildi — ölçü yok/uygunsuz', PRESET_DONE: 'Preset ölçüldü — hazır beyanı yok', READY: 'HAZIR (fiziksel beyan)', DISASSEMBLED: 'Söküldü' };
export const PREP_STATE_TR = { HAZIR: 'Hazır', KISMI_HAZIR: 'Kısmen hazır', MONTAJ_VAR_HAZIR_DEGIL: 'Montaj var, hazır değil', EKSIK: 'Eksik' };
/** Preset ölçüsü nominal±tolerans içinde mi? Nominal/tolerans yoksa BİLİNMİYOR (null) — uygun sayılmaz. */
export function presetVerdict(assembly, preset) {
    if (!preset) return { ok: null, text: 'Ölçü kaydı yok' };
    if (assembly?.nominalLengthMm == null || assembly?.lengthToleranceMm == null) return { ok: null, text: 'Nominal/tolerans tanımsız — uygunluk bilinmiyor' };
    const d = Math.abs(Number(preset.lengthMm) - Number(assembly.nominalLengthMm));
    return d <= Number(assembly.lengthToleranceMm) ? { ok: true, text: `Uygun (sapma ${d.toFixed(3)} mm)` } : { ok: false, text: `Tolerans dışı (sapma ${d.toFixed(3)} mm > ${assembly.lengthToleranceMm})` };
}
/** tool_prep_summary satırlarından operasyon düzeyi fiziksel hazırlık. Satır yoksa HAZIR denmez (CAM ihtiyacı bilinmiyor). */
export function physicalPrep(rows) {
    if (!rows?.length) return { ready: false, state: 'UNKNOWN', text: 'CAM takım ihtiyacı kayıtlı değil — fiziksel hazırlık değerlendirilemez' };
    const miss = rows.filter((r) => Number(r.missingQty) > 0);
    if (!miss.length) return { ready: true, state: 'HAZIR', text: 'Tüm takımlar fiziksel olarak hazır beyan edildi' };
    return { ready: false, state: miss.some((r) => r.state === 'EKSIK') ? 'EKSIK' : 'KISMI', text: `Eksik: ${miss.map((r) => `${r.toolType} ×${r.missingQty} (${PREP_STATE_TR[r.state] ?? r.state})`).join(', ')}` };
}
const LEVEL_RANK = { KRITIK: 0, YUKSEK: 1, PLAN_TARIHI_YOK: 2, NORMAL: 3, HAZIR: 4 };
export const LEVEL_TR = { KRITIK: 'Plan tarihi geçti — takım hazır değil', YUKSEK: 'Plan tarihine ≤2 gün — takım hazır değil', PLAN_TARIHI_YOK: 'Plan tarihi yok — gecikme hesaplanamıyor', NORMAL: 'Takım hazırlığı sürüyor', HAZIR: 'Takımlar fiziksel olarak hazır' };
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
/** 023.01/.02/.04: tool_prep_queue satırlarından operasyon bazlı hazırlık kuyruğu. Plan tarihi yoksa gecikme uydurulmaz. */
export function prepQueue(rows = [], today) {
    const m = new Map();
    for (const r of rows) {
        const k = `${r.workOrderId}:${r.opNo}`;
        if (!m.has(k)) m.set(k, { key: k, woId: r.workOrderId, opNo: r.opNo, programId: r.camProgramId ?? null, plannedDate: r.plannedDate ?? null, items: [], missingTotal: 0, presetOut: 0 });
        const e = m.get(k); e.items.push({ toolType: r.toolType, required: r.requiredQty, ready: r.readyQty, pending: r.pendingQty, missing: r.missingQty, state: r.state });
        e.missingTotal += Number(r.missingQty); e.presetOut += Number(r.presetOutQty ?? 0);
    }
    const out = [...m.values()].map((e) => {
        let level, waitDays = null;
        if (e.missingTotal === 0) level = 'HAZIR';
        else if (!e.plannedDate) level = 'PLAN_TARIHI_YOK';
        else { const d = dayDiff(today, e.plannedDate); level = d < 0 ? 'KRITIK' : d <= 2 ? 'YUKSEK' : 'NORMAL'; waitDays = d < 0 ? -d : null; }
        const exceptions = [...(e.presetOut ? [`Preset tolerans dışı montaj: ${e.presetOut}`] : []), ...(!e.plannedDate && e.missingTotal ? ['Plan tarihi yok'] : [])];
        return { ...e, level, waitDays, exceptions };
    });
    return out.sort((a, b) => LEVEL_RANK[a.level] - LEVEL_RANK[b.level] || String(a.plannedDate ?? '9999').localeCompare(String(b.plannedDate ?? '9999')));
}
/** 028.01/.02/.05: takım ömrü durumu (tools.life_minutes_used / life_minutes_rated). Ömür tanımsızsa uyarı uydurulmaz. */
export const LIFE_TR = { EXPIRED: 'Ömür doldu — değiştir', SOON: 'Değişim yakın (≥%85)', OK: 'Ömür yeterli', UNDEFINED: 'Ömür tanımsız' };
export function toolLife(t) {
    const rated = Number(t?.lifeMinutesRated), used = Number(t?.lifeMinutesUsed ?? 0);
    if (!Number.isFinite(rated) || rated <= 0) return { state: 'UNDEFINED', pct: null };
    const pct = Math.round((used / rated) * 1000) / 10;
    return { state: pct >= 100 ? 'EXPIRED' : pct >= 85 ? 'SOON' : 'OK', pct };
}
