// KMI-017.05/.06/.07 — Termin risk bildirimi ve gecikme danışmanı kaydı için SAF yük (payload) üretimi. Karar/kapı sunucudadır (risk_alert_sync, delay_advice_*).
// Kural: eksik veri varsa ETA kaydedilmez; termin, kapasite ve operasyon süreleri bu modülle asla değişmez.
const NOTIFY = ['LATE', 'TIGHT', 'UNKNOWN_INPUT'];
export const notifiable = (state) => NOTIFY.includes(state);
/** scanRisks satırından risk_alert_sync parametreleri. OK/DONE/NO_DUE → sunucu açık uyarıyı kapatır. */
export function alertPayload(row) {
    return { orderId: row.orderId, itemId: row.itemId, state: row.state, causes: [...(row.causes ?? [])].map(String).sort(), basis: { dueDate: row.dueDate ?? null, eta: row.eta ?? null, slackDays: row.slackDays ?? null, missing: [...(row.missing ?? [])] } };
}
/** Kalem riskinden danışman kaydı. Dayanak yoksa veya öneri yoksa null (kayıt açılmaz). */
export function advicePayload(item, r, sc, adv) {
    if (!item?.orderId || !item?.id || !adv?.length) return null;
    const missing = (r.missing ?? []).map((x) => (typeof x === 'string' ? x : x.missing ?? String(x)));
    const complete = missing.length === 0 && r.eta != null && r.minutes != null;
    return {
        orderId: item.orderId, itemId: item.id,
        text: adv.map((a) => a.text).join(' | '),
        basis: { dueDate: item.dueDate ?? null, state: r.state, remaining: r.obligation?.remaining ?? null, toProduce: r.obligation?.toProduce ?? null, minutes: r.minutes ?? null, lowerBoundMinutes: r.lowerBoundMinutes ?? null, eta: r.eta ?? null, slackDays: r.slackDays ?? null, evidence: adv.map((a) => a.evidence) },
        scenarios: (sc?.list ?? []).map((x) => ({ label: x.label, eta: x.eta ?? null, slackDays: x.slackDays ?? null, state: x.state ?? null })),
        missing, dataComplete: complete, eta: complete ? r.eta : null,
    };
}
export const ADVICE_STATE_TR = { PROPOSED: 'Karar bekliyor', APPROVED: 'Onaylandı (kayıt)', REJECTED: 'Reddedildi', DEFERRED: 'Ertelendi' };
