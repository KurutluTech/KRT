// MASTER 051 — önleyici bakım takvimi ve güvenilirlik özeti: saf mantık (ağ/DOM yok). Durum, kalan gün ve ortalamalar sunucudan gelir; burada yeniden hesaplanmaz.
export const PLAN_STATE_TR = { OVERDUE: ['Gecikti', 'bad'], DUE_SOON: ['Yaklaşıyor', 'warn'], OK: ['Zamanında', 'ok'], PASSIVE: ['Kapalı', ''] };
/** Sunucuyla aynı sınırlar; hata kodları da aynı. */
export function parsePlanForm(f = {}) {
    const title = String(f.title ?? '').trim().replace(/\s+/g, ' ');
    if (title.length < 3 || title.length > 120) throw new Error('INVALID_PLAN_TITLE');
    const int = (v, lo, hi, code) => { const t = String(v ?? '').trim(); if (!/^\d+$/.test(t) || Number(t) < lo || Number(t) > hi) throw new Error(code); return Number(t); };
    const intervalDays = int(f.intervalDays, 1, 1825, 'INVALID_PLAN_INTERVAL'), warnDays = int(f.warnDays, 0, 90, 'INVALID_PLAN_WARN');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f.nextDue ?? ''))) throw new Error('INVALID_PLAN_DATE');
    return { title, intervalDays, warnDays, nextDue: f.nextDue };
}
export function dueText(p) {
    if (p.state === 'PASSIVE') return 'Takip edilmiyor';
    const d = Number(p.daysLeft);
    return d < 0 ? `${-d} gün gecikti` : d === 0 ? 'Bugün' : `${d} gün kaldı`;
}
/** Ana sayfa / bakım ekranı uyarısı: yalnız geciken ve yaklaşan planlar. */
export function planAlert(plans) {
    const o = (plans ?? []).filter((p) => p.state === 'OVERDUE').length, s = (plans ?? []).filter((p) => p.state === 'DUE_SOON').length;
    return o + s ? { overdue: o, soon: s, count: o + s, tone: o ? 'bad' : 'warn', text: [o ? `${o} planlı bakım gecikti` : '', s ? `${s} planlı bakım yaklaşıyor` : ''].filter(Boolean).join(' · ') } : null;
}
const num = (v) => v.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
const hours = (v) => { const n = Number(v); return n >= 48 ? `${num(n / 24)} gün` : `${num(n)} saat`; };
/** Yeterli veri yoksa sayı değil, kaç ölçüm olduğu yazılır. */
export function metricText(value, have, need) { return value === null || value === undefined ? `Yeterli veri yok (${have}/${need})` : hours(value); }
export const dateTr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('.') : '—');
