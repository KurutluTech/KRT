// KMI-079 · PULSE ve istisna merkezi: uyarının sahibi, takibi, tekrarı, yükseltmesi. Kayıt ve kurallar sunucuda (pulse_follow_up / pulse_case_act, 15 dakikalık tarama).
// Uyarı buradan kapatılamaz; kaynağı düzelince kendiliğinden kapanır.
import { humanError } from './errorText.js';
import { ROLE_TR } from '../../../packages/domain/src/notices.js';
import { h, mount } from '../../../packages/ui/src/h.js';
import { formatStamp as trDateTime } from '../../../packages/domain/src/temporal.js';
export const pulseApi = (client, session) => { const rpc = (f, a = {}) => client.rpc(f, a, session); return {
    followUp: (closed = false) => rpc('pulse_follow_up', { p_closed: closed }), people: () => rpc('task_assignable_people', {}),
    act: (id, action, o = {}) => rpc('pulse_case_act', { p_case: id, p_action: action, p_note: o.note || null, p_user: o.user ?? null, p_role: o.role ?? null, p_due: o.due ?? null }),
}; };
export { ROLE_TR };
const EVENT_TR = { RAISED: 'Uyarı açıldı', OWNED: 'Üstlendi', ASSIGNED: 'Görev verdi', RELEASED: 'Bıraktı', NOTE: 'Not', ESCALATED: 'Yükseldi', TASK_ENDED: 'Görev bitti', RESOLVED: 'Kapandı' };
const TASK_TR = { OPEN: 'başlamadı', IN_PROGRESS: 'sürüyor', COMPLETED: 'tamamlandı', APPROVED: 'onaylandı', CANCELLED: 'iptal' };
export const SCAN_STALE_MIN = 45;
export function ageText(from, to) {
    const m = Math.floor((Date.parse(to) - Date.parse(from)) / 60000); if (!from || !Number.isFinite(m)) return 'süre bilinmiyor';
    return m < 1 ? 'az önce' : m < 60 ? `${m} dk` : m < 2880 ? `${Math.floor(m / 60)} saat` : `${Math.floor(m / 1440)} gün`;
}
/** Tarama durmuşsa "uyarı yok" gibi görünmesin. */
export function scanState(f) {
    if (!f.lastScanAt) return ['Uyarı takibi henüz başlamadı; ilk tarama bekleniyor.', 'warn'];
    const m = (Date.parse(f.now) - Date.parse(f.lastScanAt)) / 60000;
    return m > SCAN_STALE_MIN ? [`Uyarı takibi durdu: son tarama ${ageText(f.lastScanAt, f.now)} önce. Sahip ve seviye bilgisi eski olabilir.`, 'bad'] : [`Uyarılar 15 dakikada bir taranır · son tarama ${m < 1 ? 'az önce' : ageText(f.lastScanAt, f.now) + ' önce'}`, ''];
}
const day = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('.') : null);
export function impactText(c) {
    if (c.kind === 'INTEGRATION_FEED_DOWN') return 'Bu veriyi kullanan ekranlar eksik ya da eski bilgi gösterir';
    if (c.kind === 'INTEGRATION_DEVICE_SILENT') return 'Bu cihazın canlı bilgisi gelmiyor';
    const i = c.impact; if (!i) return 'İş etkisi bilinmiyor';
    const due = i.nextDue ? ` · ${c.entityType === 'PURCHASE_REQUEST' ? 'ihtiyaç' : 'termin'} ${day(i.nextDue)}` : '';
    if (c.entityType === 'MACHINE') return i.workOrders ? `Bu tezgâhta ${i.workOrders} açık iş emri${i.nextDue ? ` · en yakın termin ${day(i.nextDue)}` : ' · termin bilinmiyor'}` : 'Bu tezgâhta açık iş emri yok';
    if (c.entityType === 'PURCHASE_REQUEST') return i.nextDue ? `İhtiyaç tarihi ${day(i.nextDue)}` : 'İhtiyaç tarihi yazılmamış';
    const t = [i.productCode, i.remaining == null ? null : `${Number(i.remaining)} adet teslim edilmedi`].filter(Boolean).join(' · ') + due; return t || 'Siparişe bağlı değil; iş etkisi bilinmiyor';
}
export function ownerText(c, now) {
    if (c.state === 'RESOLVED') return [`Kapandı · ${ageText(c.firstSeenAt, c.closedAt)} sürdü`, 'ok'];
    if (!c.owned) return [`Sahipsiz · ${ageText(c.unownedSince, now)}`, c.level > 1 ? 'bad' : 'warn'];
    return [`Sahibi: ${c.ownerName ?? (c.ownerRole ? `${ROLE_TR[c.ownerRole] ?? c.ownerRole} ekibi` : 'adı bilinmiyor')}${c.ownerIsMe ? ' (siz)' : ''}`, c.level > 1 ? 'bad' : 'ok'];
}
export const PULSE_CSS = `
.pc{margin-top:12px;border-top:1px solid #243452;padding-top:10px;display:flex;flex-direction:column;gap:8px}.pc .ps{display:flex;flex-wrap:wrap;gap:6px}
.pc .p{display:inline-flex;align-items:center;border-radius:999px;padding:4px 10px;font-size:13px;font-weight:800;background:#1e293b;color:#e2e8f0}.pc .p.ok{background:#14532d;color:#dcfce7}.pc .p.warn{background:#78350f;color:#fef3c7}.pc .p.bad{background:#7f1d1d;color:#fee2e2}
.pc .im{font-size:14px;color:#cbd5e1}.pc .bt{display:flex;flex-wrap:wrap;gap:8px}.pc button{min-height:44px;padding:0 16px;border-radius:10px;border:0;background:#1e293b;color:#fff;font-weight:800;font-size:14px;cursor:pointer}.pc button.go{background:#15803d}.pc button:disabled{opacity:.6}
.pc form{display:grid;gap:8px;max-width:560px}.pc label{display:grid;gap:4px;font-size:13px;color:#9fb0cf}.pc input,.pc select,.pc textarea{min-height:44px;width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;padding:8px 10px;font-size:16px;font-family:inherit}
.pc summary{cursor:pointer;box-sizing:border-box;min-height:44px;line-height:20px;padding:12px 0;font-size:14px;color:#9fb0cf}.pc li{font-size:13px;color:#cbd5e1;margin:4px 0;overflow-wrap:anywhere}.pc ul{margin:4px 0 0;padding-left:18px}.pc .er{color:#fca5a5;font-weight:700}
.nt .scan{font-size:13px;color:#9fb0cf;margin:0 0 8px}.nt .scan.warn{color:#fcd34d}.nt .scan.bad{color:#fca5a5;font-weight:800}`;
const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
/** Bir uyarının takip kutusu. ctx: {api, now, canAssign, onDone} */
export function pulseCaseBox(c, ctx) {
    const id = (x) => ({ 'data-testid': `pc-${x}` }), [ot, tone] = ownerText(c, ctx.now), msg = h('div', { class: 'er', role: 'alert', ...id('msg') }), slot = h('div', {}), live = c.state === 'ACTIVE', openTask = c.task && ['OPEN', 'IN_PROGRESS'].includes(c.task.status);
    let busy = false;
    const run = async (action, o) => { if (busy) return; busy = true; msg.textContent = ''; box.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        try { await ctx.api.act(c.id, action, o); } catch (e) { msg.textContent = humanError(e instanceof Error ? e.message : String(e), e?.code); busy = false; box.querySelectorAll('button').forEach((b) => { b.disabled = false; }); return; }
        await ctx.onDone?.(); };
    const noteForm = (action, label, btn) => { const t = h('textarea', { rows: '2', maxlength: '500', ...id('note') });
        mount(slot, h('form', { onSubmit: (e) => { e.preventDefault(); if (t.value.trim().length < 3) { msg.textContent = 'Kısa bir açıklama yazın.'; return; } void run(action, { note: t.value.trim() }); } }, h('label', {}, label, t), h('div', { class: 'bt' }, h('button', { type: 'submit', class: 'go', ...id('send') }, btn), h('button', { type: 'button', onClick: () => mount(slot) }, 'Vazgeç')))); t.focus(); };
    const assignForm = async () => {
        msg.textContent = ''; let people = []; try { people = await ctx.api.people(); } catch { msg.textContent = 'Kişi listesi okunamadı; yalnız ekip seçilebilir.'; }
        const who = h('select', id('who'), ...Object.entries(ROLE_TR).sort((a, b) => (b[0] === c.roleCode) - (a[0] === c.roleCode)).map(([k, v]) => h('option', { value: `R:${k}` }, `${v} ekibi${k === c.roleCode ? ' (sorumlu)' : ''}`)), ...people.map((p) => h('option', { value: `U:${p.userId}` }, p.name)));
        const due = h('input', { type: 'datetime-local', value: local(new Date(Date.now() + 864e5)), ...id('due') }), t = h('textarea', { rows: '2', maxlength: '500', ...id('note') });
        mount(slot, h('form', { onSubmit: (e) => { e.preventDefault(); const d = new Date(due.value); if (!Number.isFinite(d.getTime()) || d <= new Date()) { msg.textContent = 'Bitiş zamanı ileride olmalı.'; return; } const v = who.value.slice(2); void run('ASSIGN', { [who.value[0] === 'U' ? 'user' : 'role']: v, due: d.toISOString(), note: t.value.trim() }); } },
            h('label', {}, 'Kime', who), h('label', {}, 'Ne zamana kadar', due), h('label', {}, 'Ne yapılacak (isteğe bağlı)', t), h('div', { class: 'bt' }, h('button', { type: 'submit', class: 'go', ...id('send') }, 'Görevi ver'), h('button', { type: 'button', onClick: () => mount(slot) }, 'Vazgeç'))));
    };
    const b = (k, text, on, cls = '') => h('button', { type: 'button', class: cls, ...id(k), onClick: on }, text);
    const box = h('div', { class: 'pc', ...id('case'), 'data-kind': c.kind },
        h('div', { class: 'ps' }, h('span', { class: `p ${tone}`, ...id('owner') }, ot), live && c.level > 1 ? h('span', { class: 'p bad', ...id('level') }, `Yükseldi · seviye ${c.level}/3`) : null, c.recurrence > 1 ? h('span', { class: 'p warn', ...id('again') }, `30 günde ${c.recurrence}. kez`) : null, c.rowCount > 1 ? h('span', { class: 'p' }, `${c.rowCount} kayıt`) : null,
            c.task ? h('a', { class: `p ${c.task.late ? 'bad' : ''}`, href: '#/gorevler', ...id('task') }, `Görev ${TASK_TR[c.task.status] ?? c.task.status}${c.task.dueAt && openTask ? ` · ${c.task.late ? 'süresi geçti' : `bitiş ${trDateTime(c.task.dueAt)}`}` : ''}`) : null),
        live ? h('div', { class: 'im', ...id('impact') }, impactText(c)) : null,
        live ? h('div', { class: 'bt' }, !c.owned ? b('own', 'Ben ilgileniyorum', () => void run('OWN'), 'go') : null, ctx.canAssign && !openTask ? b('assign', 'Görev ver', () => void assignForm()) : null, b('addnote', 'Not yaz', () => noteForm('NOTE', 'Not', 'Notu kaydet')), c.owned && !openTask && (c.ownerIsMe || ctx.canAssign) ? b('release', 'Bırak', () => noteForm('RELEASE', 'Neden bırakıyorsunuz?', 'Bırak')) : null) : null,
        slot, msg,
        c.events?.length ? h('details', id('history'), h('summary', {}, `Geçmiş (${c.events.length})`), h('ul', {}, ...c.events.map((e) => h('li', {}, `${trDateTime(e.at)} · ${e.actor ? `${e.actor}: ` : ''}${EVENT_TR[e.event] ?? e.event}${e.note ? ` — ${e.note}` : ''}`)))) : null);
    return box;
}
