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
export const DEFAULT_WARN_DAYS = 2;
/** Eşik 0..30 tam sayı; geçersizse varsayılan 2. YALNIZ görsel uyarı seviyesi — üretim engeli üretmez. */
export function normWarnDays(v) { if (v === null || v === undefined || v === '') return DEFAULT_WARN_DAYS; const n = Number(v); return Number.isInteger(n) && n >= 0 && n <= 30 ? n : DEFAULT_WARN_DAYS; }
export function levelText(level, warnDays = DEFAULT_WARN_DAYS) { return level === 'YUKSEK' ? `Plan tarihine ≤${normWarnDays(warnDays)} gün — takım hazır değil` : LEVEL_TR[level]; }
export function prepQueue(rows = [], today, warnDays = DEFAULT_WARN_DAYS) {
    const wd = normWarnDays(warnDays);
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
        else { const d = dayDiff(today, e.plannedDate); level = d < 0 ? 'KRITIK' : d <= wd ? 'YUKSEK' : 'NORMAL'; waitDays = d < 0 ? -d : null; }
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

/** 026: presetter/Nikken CSV satırları. Gerçek cihaz çıktı biçimi DOĞRULANMADI → başlık eşlemesi açık ve sıkı; tanınmayan/eksik satır gerekçeyle reddedilir, tahmin edilmez. */
const norm = (s) => String(s ?? '').toLowerCase().replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const HEAD = { assembly_code: ['montaj', 'montaj kodu', 'assembly', 'assembly code', 'asm', 'kod', 'tool id', 'takim kodu'], length_mm: ['boy', 'boy mm', 'uzunluk', 'length', 'length mm', 'z', 'z mm', 'olculen boy'], diameter_mm: ['cap', 'cap mm', 'dia', 'diameter', 'diameter mm', 'x', 'x mm', 'radius dia'], runout_um: ['runout', 'runout um', 'salgi', 'salgi um', 'tir'], measured_at: ['zaman', 'tarih', 'olcum zamani', 'measured at', 'date', 'datetime', 'timestamp'] };
const toNum = (v, comma) => { const t = String(v ?? '').trim(); if (t === '') return null; const x = Number(comma ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.')); return Number.isFinite(x) ? x : NaN; };
export function parsePresetCsv(text) {
    const lines = String(text ?? '').replace(/^﻿/, '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return { rows: [], errors: [{ line: 1, text: 'Başlık ve en az bir veri satırı gerekir.' }], delimiter: null };
    const delim = [';', '\t', ','].map((d) => [d, lines[0].split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
    const heads = lines[0].split(delim).map(norm), col = {};
    for (const [key, names] of Object.entries(HEAD)) { const i = heads.findIndex((x) => names.includes(x)); if (i >= 0) col[key] = i; }
    if (col.assembly_code === undefined || col.length_mm === undefined) return { rows: [], errors: [{ line: 1, text: `Başlıkta "Montaj kodu" ve "Boy" sütunları bulunamadı (bulunan: ${heads.join(' | ')}).` }], delimiter: delim };
    const rows = [], errors = [], decComma = delim !== ',';
    for (let n = 1; n < lines.length; n++) {
        const c = lines[n].split(delim), line = n + 1;
        const code = String(c[col.assembly_code] ?? '').trim(), len = toNum(c[col.length_mm], decComma);
        if (!code) { errors.push({ line, text: 'Montaj kodu boş.' }); continue; }
        if (len === null || Number.isNaN(len) || len <= 0) { errors.push({ line, text: `Boy geçersiz: "${c[col.length_mm] ?? ''}"` }); continue; }
        const dia = col.diameter_mm === undefined ? null : toNum(c[col.diameter_mm], decComma), run = col.runout_um === undefined ? null : toNum(c[col.runout_um], decComma);
        if (Number.isNaN(dia) || Number.isNaN(run)) { errors.push({ line, text: 'Çap veya runout sayı değil.' }); continue; }
        let at = null;
        if (col.measured_at !== undefined && String(c[col.measured_at] ?? '').trim()) { const d = new Date(String(c[col.measured_at]).trim().replace(' ', 'T')); if (Number.isNaN(d.getTime())) { errors.push({ line, text: `Ölçüm zamanı okunamadı: "${c[col.measured_at]}"` }); continue; } at = d.toISOString(); }
        rows.push({ assembly_code: code, length_mm: len, diameter_mm: dia, runout_um: run, measured_at: at });
    }
    if (rows.length > 500) return { rows: [], errors: [{ line: 0, text: `En fazla 500 satır aktarılır (dosyada ${rows.length}).` }], delimiter: delim };
    return { rows, errors, delimiter: delim };
}
/** 026.02: montaj etiketi içeriği (operatörün tezgâha elle gireceği değerler + QR yükü). Ölçü yoksa "ÖLÇÜ YOK" yazar; değer uydurmaz. */
export function labelModel(P) {
    if (!P?.assembly) return null;
    const a = P.assembly, pr = P.preset;
    return { qr: P.qr, title: a.assemblyCode, lines: [
        `Takım: ${P.tool?.code ?? '?'} · ${P.tool?.toolType ?? '?'}`, `Holder: ${P.holder?.code ?? '?'} · ${P.holder?.taper ?? '?'}`,
        `Nominal: ${a.nominalLengthMm ?? '—'} ± ${a.lengthToleranceMm ?? '—'} mm`,
        pr ? `Ölçülen boy: ${pr.lengthMm} mm · Ø ${pr.diameterMm ?? '—'} · runout ${pr.runoutUm ?? '—'} µm` : 'ÖLÇÜ YOK — etiket hazır değildir',
        pr ? `Ölçüm: ${String(pr.measuredAt).slice(0, 16).replace('T', ' ')} · ${pr.instrument}${pr.withinTolerance === false ? ' · TOLERANS DIŞI' : ''}` : '',
    ].filter(Boolean) };
}
