// KMI-017 — Termin ve Gecikme Analizi: kalan yükümlülük, pay (slack) ve tahmini bitiş (ETA). Saf hesap, I/O yok.
// İlke: bilinmeyen veri uydurulmaz. Süre/kapasite yoksa ETA null döner ve EKSİK girdiler adıyla listelenir (gerçek veri açığı = kullanıcı görevi).
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const toMs = (iso) => Date.parse(`${iso}T00:00:00Z`);
const fmt = (ms) => new Date(ms).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / 86400000);
/** Çalışma günü ileri sarma: pazar ve verilen tatiller atlanır (cumartesi çalışılır; atölye düzeni). workDays = Pazar dışı günler. */
export function addWorkDays(iso, n, holidays = []) {
    let ms = toMs(iso), left = n;
    const hol = new Set(holidays);
    while (left > 0) {
        ms += 86400000;
        const d = new Date(ms).getUTCDay();
        if (d !== 0 && !hol.has(fmt(ms)))
            left -= 1;
    }
    return fmt(ms);
}
/** Kalan yükümlülük: siparişte sevk edilmemiş adet. produced sevkten fazla ise stokta bekleyen = fark. */
export function remainingObligation({ qtyOrdered, qtyShipped, qtyProduced }) {
    if (!Number.isFinite(qtyOrdered))
        return { remaining: null, toProduce: null, inStock: null };
    const shipped = Number.isFinite(qtyShipped) ? qtyShipped : 0;
    const remaining = Math.max(0, qtyOrdered - shipped);
    if (!Number.isFinite(qtyProduced))
        return { remaining, toProduce: null, inStock: null };
    const available = Math.max(0, qtyProduced - shipped);
    return { remaining, toProduce: Math.max(0, remaining - available), inStock: Math.max(0, available) };
}
/**
 * ops: kalan operasyonlar [{opNo, status, setupMinutes, cycleSeconds}] ; toProduce: üretilecek adet.
 * Toplam dakika = Σ (kurulum + çevrim×adet/60) yalnız bitmemiş operasyonlar. Süresi eksik her operasyon `missing` listesine girer; biri bile eksikse süre null.
 */
export function remainingMinutes(ops, toProduce) {
    if (!Number.isFinite(toProduce))
        return { minutes: null, missing: ['üretilecek adet bilinmiyor'] };
    const open = (ops ?? []).filter((o) => !['DONE', 'COMPLETED', 'CANCELLED'].includes(o.status));
    const missing = [];
    let total = 0;
    for (const o of open) {
        const s = Number(o.setupMinutes), c = Number(o.cycleSeconds);
        if (!(s > 0) || !(c > 0)) {
            missing.push(`OP${o.opNo}: kurulum (dk) ve çevrim (sn) süresi`);
            continue;
        }
        total += s + (c * toProduce) / 60;
    }
    return { minutes: missing.length ? null : Math.round(total * 10) / 10, missing };
}
/** Karar: DONE | NO_DUE | UNKNOWN_INPUT | LATE | TIGHT (0–2 gün pay) | OK. ETA ve pay yalnız bilinen girdiyle hesaplanır. */
export function forecast({ today, dueDate, remaining, minutes, missing = [], dailyCapacityMinutes, holidays = [] }) {
    if (!ISO.test(today ?? ''))
        throw new Error('today ISO gün olmalı');
    if (remaining === 0)
        return { state: 'DONE', eta: null, slackDays: null, missing: [], reason: 'Kalan yükümlülük yok' };
    const miss = [...missing];
    if (!(dailyCapacityMinutes > 0))
        miss.push('günlük kapasite (dk) tanımsız');
    if (minutes === null || minutes === undefined || !Number.isFinite(minutes))
        miss.push('operasyon süreleri eksik');
    const unique = [...new Set(miss)];
    if (unique.length) {
        const overdue = dueDate && ISO.test(dueDate) && dueDate < today;
        return { state: overdue ? 'LATE' : 'UNKNOWN_INPUT', eta: null, slackDays: overdue ? daysBetween(today, dueDate) : null, missing: unique, reason: overdue ? `Termin geçti (${dueDate}); ETA eksik veriyle hesaplanamıyor` : 'ETA eksik veriyle hesaplanamaz' };
    }
    const days = Math.max(1, Math.ceil(minutes / dailyCapacityMinutes));
    const eta = addWorkDays(today, days, holidays);
    if (!dueDate || !ISO.test(dueDate))
        return { state: 'NO_DUE', eta, slackDays: null, missing: [], reason: 'Termin tarihi yok' };
    const slackDays = daysBetween(eta, dueDate);
    const state = slackDays < 0 ? 'LATE' : slackDays <= 2 ? 'TIGHT' : 'OK';
    return { state, eta, slackDays, missing: [], reason: state === 'LATE' ? `Tahmini bitiş termini ${-slackDays} gün aşıyor` : state === 'TIGHT' ? `Pay yalnız ${slackDays} gün` : `${slackDays} gün pay var` };
}
