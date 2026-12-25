// KMI r62 · Gruptan gelen arızalar: KURUTLU Teknoloji grubuna yazılanlar burada TASLAK durur. Taslak tezgâhı durdurmaz; kararı yetkili kişi verir.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { pill } from './ds.js';
import { fromBase64 } from './kx.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { stationHref } from '../../../packages/domain/src/stationLink.js';
import { createStopChoice, runningSentence } from './runningFault.js';
import { SEV_TR, TICKET_TR } from './maintenanceText.js';
import { passportHref } from './passport/registry.js';
import { createPowerForm, powerLines, powerResult } from './powerCycle.js';
export const groupApi = (client, session) => ({
    overview: (decided) => client.rpc('group_fault_overview', { p_decided: !!decided }, session),
    photo: (id) => client.rpc('group_fault_photo', { p_photo: id }, session),
    decide: (id, decision, x = {}) => client.rpc('group_fault_decide', { p_draft: id, p_decision: decision, p_machine: x.machine || null, p_ticket: x.ticket || null, p_severity: x.severity || 'MEDIUM', p_text: x.text || null }, session),
    decideRunning: (id, x) => client.rpc('group_fault_running', { p_draft: id, p_machine: x.machine, p_severity: x.severity, p_text: x.text, p_waiting: x.waiting }, session),
    powerInfo: (id, machine) => client.rpc('group_fault_power_info', { p_draft: id, p_machine: machine }, session),
    powerCycle: (id, x) => client.rpc('group_fault_power_cycle', { p_draft: id, p_fixed: x.fixed, p_machine: x.machine, p_running_at: x.runningAt || null, p_alarm: x.alarm || null, p_no_code: !!x.noCode, p_same_as: x.sameAs || null, p_not_same: !!x.notSame, p_severity: x.severity || 'MEDIUM' }, session),
    readerSet: (hash) => client.rpc('group_fault_reader_set', { p_token_sha256: hash || null }, session),
});
export const STALE_MINUTES = 30;
const ago = (iso, now) => { const m = Math.max(0, Math.floor((Date.parse(now) - Date.parse(iso)) / 60000)); return m < 1 ? 'az önce' : m < 60 ? `${m} dk önce` : m < 2880 ? `${Math.floor(m / 60)} saat önce` : `${Math.floor(m / 1440)} gün önce`; };
/** Okuyucunun durumu: [metin, ton]. Durmuşsa "sorun yok" gibi görünmez. */
export function readerState(r, now) {
    if (!r) return ['Mac okuyucusu henüz kurulmadı; gruptan taslak gelmez.', ''];
    if (!r.active) return ['Gruptan okuma kapatıldı.', ''];
    if (!r.lastSeenAt) return ['Okuyucu tanıtıldı; ilk bağlantısı bekleniyor.', 'warn'];
    if (r.state === 'FORMAT_CHANGED') return ['Gruptan okuma durdu: WhatsApp’ın Mac’teki kayıt biçimi değişmiş ya da grubun adı değişmiş.', 'bad'];
    if (r.state === 'NO_ACCESS') return ['Gruptan okuma durdu: Mac, WhatsApp kaydını okumaya izin vermiyor.', 'bad'];
    if (Date.parse(now) - Date.parse(r.lastSeenAt) > STALE_MINUTES * 60000) return [`Gruptan okuma durdu: son bağlantı ${ago(r.lastSeenAt, now)}. Mac kapalı ya da uykuda olabilir.`, 'bad'];
    return [`Grup okunuyor · son bağlantı ${ago(r.lastSeenAt, now)}${r.lastMessageAt ? ` · gruptaki son mesaj ${formatStamp(r.lastMessageAt)}` : ''}`, 'ok'];
}
/** Üstteki kutu: [sayı, açıklama, ton]; yetkisi olmayana undefined (kutu gizlenir). */
export function groupFacts(o) {
    if (!o?.allowed) return undefined;
    const [, tone] = readerState(o.reader, o.now);
    return o.waiting ? [o.waiting, tone === 'bad' ? 'onay bekliyor · okuma durdu' : 'onay bekliyor', tone === 'bad' ? 'bad' : 'warn'] : tone === 'bad' ? [0, 'okuma durdu', 'bad'] : !o.reader ? [0, 'okuyucu kurulmadı', ''] : [0, 'bekleyen yok', tone];
}
export const BASIS_TR = { NEARBY: 'Tezgâh yakın mesajdan; kontrol edin', SCREEN: 'Tezgâh ekran tipinden; kontrol edin' };
export const DECISION_TR = { TICKET: ['Arıza kaydı açıldı', 'bad'], ATTACHED: ['Var olan kayda eklendi', 'info'], RESET: ['Reset’le geçti', 'ok'], POWER_CYCLE: ['Kapat-aç ile düzeldi', 'ok'], NOT_FAULT: ['Arıza değil', ''] };
/** Arıza kaydının açıklaması: alarm + mesaj; kullanıcı düzeltebilir. */
export const draftReason = (d) => [d.alarmCode ? `Alarm ${d.alarmCode}` : null, d.alarmText, d.message].filter(Boolean).join(' · ').replace(/\s+/g, ' ').slice(0, 300);
const CSS = `.gf-l{display:grid;gap:10px;margin-top:10px}.gf-c{border:1px solid #334155;border-left:4px solid #f59e0b;border-radius:10px;padding:10px 12px;display:grid;gap:8px;min-width:0;background:#0f172a}.gf-c[data-status]:not([data-status=NEW]){border-left-color:#475569}
.gf-h,.gf-a{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.gf-m{white-space:pre-wrap;overflow-wrap:anywhere;color:#e2e8f0}.gf-p{display:flex;flex-wrap:wrap;gap:8px}.gf-p a{display:block;width:96px;height:96px;border-radius:8px;overflow:hidden;background:#1e293b}.gf-p img{width:100%;height:100%;object-fit:cover;display:block;font-size:11px}
.gf-f{display:grid;gap:8px;border-top:1px solid #1e293b;padding-top:8px}.gf-f input,.gf-f textarea,.gf-f select{width:100%;box-sizing:border-box}.gf-f textarea{min-height:70px;padding:8px 10px}.gf-c .gf-w{color:#fcd34d;font-weight:700;font-size:13px}.gf-tk{justify-content:flex-start;text-align:left}
@media(max-width:560px){.gf-a{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}.gf-a>*{width:100%;min-width:0}.kd .gf-a button{min-height:44px;padding:4px 8px;font-size:13px;line-height:1.2}.gf-a select,.gf-a [data-testid=gf-not]{grid-column:1/-1}}`;
export function createGroupFaultPanel({ api, onOpened }) {
    const el = h('div', { class: 'panel', 'data-testid': 'gf' }), head = h('div', {}), msg = h('div', { role: 'status', 'data-testid': 'gf-msg', hidden: true }), list = h('div', { class: 'gf-l' }), setup = h('div', {});
    el.append(h('style', {}, CSS), h('h2', {}, 'Gruptan gelen arızalar'), head, msg, list, setup);
    let o = null, decided = false, busy = false;
    const say = (tone, ...x) => { msg.hidden = !x.length; msg.className = `banner ${tone}`; msg.replaceChildren(...x); };
    const btn = (testid, cls, text, onClick) => h('button', { type: 'button', class: cls, 'data-testid': testid, onClick }, text);
    async function load() { o = await api.overview(decided); draw(); }
    async function act(fn, done) {
        if (busy) return;
        busy = true;
        try { const r = await fn(); if (done(r) !== false) await load(); }
        catch (e) { say('error', errorText(e)); if (/GROUP_DRAFT_DECIDED/.test(String(e?.message))) await load().catch(() => {}); }
        finally { busy = false; }
    }
    const undo = (d, text) => [`${text} `, btn('gf-undo', 'ghost', 'Geri al', () => void act(() => api.decide(d.id, 'NEW'), () => say('info', 'Karar geri alındı; taslak yeniden bekliyor.')))];
    function photoTile(id) {
        const img = h('img', { alt: 'Gruptaki fotoğraf' }), a = h('a', { target: '_blank', rel: 'noopener', 'data-testid': 'gf-photo' }, img);
        const read = () => api.photo(id).then((c) => { const u = URL.createObjectURL(new Blob([fromBase64(c.contentBase64)], { type: c.mimeType })); img.src = u; a.href = u; }).catch(() => { img.alt = 'Fotoğraf açılamadı'; });
        if (typeof IntersectionObserver === 'undefined') void read();
        else { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); void read(); } }, { rootMargin: '200px' }); io.observe(a); } // görünmeyen fotoğraf indirilmez
        return a;
    }
    function actions(d) {
        const form = h('div', { class: 'gf-f', hidden: true, 'data-testid': 'gf-form' });
        const sel = h('select', { 'data-testid': 'gf-machine', 'aria-label': 'Tezgâh' }, h('option', { value: '' }, 'Tezgâh seçin'), ...[...o.machines].sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true })).map((m) => h('option', m.id === d.machineId ? { value: m.id, selected: 'selected' } : { value: m.id }, `${m.code} · ${m.name}`)));
        let open = null;
        const machine = () => o.machines.find((m) => m.id === sel.value);
        const forms = {
            TICKET(m) {
                if (!['UP', 'HOLD'].includes(m.status)) return [h('div', { class: 'gf-w', 'data-testid': 'gf-stopped' }, `${m.code} zaten duruyor; ikinci kayıt açılmaz. “Var olan kayda ekle”yi kullanın.`)];
                const sev = h('select', { 'data-testid': 'gf-sev', 'aria-label': 'Önem' }, ...Object.entries(SEV_TR).map(([k, [t]]) => h('option', k === 'MEDIUM' ? { value: k, selected: 'selected' } : { value: k }, `Önem: ${t}`)));
                const why = h('textarea', { 'data-testid': 'gf-why', maxlength: '300', 'aria-label': 'Arıza açıklaması' }); why.value = draftReason(d);
                const choice = createStopChoice();
                return [choice.el, sev, why, btn('gf-ticket-ok', 'danger', `${m.code} için arıza kaydı aç`, () => {
                        if (why.value.trim().length < 5) return say('error', 'Arızayı en az 5 karakterle yazın.');
                        const c = choice.need();
                        if (!c) return;
                        if (c.running) return void act(() => api.decideRunning(d.id, { machine: m.id, severity: sev.value, text: why.value.trim(), waiting: c.waiting }), (r) => opened(r, runningSentence(m.code)));
                        void act(() => api.decide(d.id, 'TICKET', { machine: m.id, severity: sev.value, text: why.value.trim() }), (r) => opened(r, `${m.code} için arıza kaydı açıldı; tezgâh ARIZA durumunda.`));
                    })];
            },
            ATTACHED: (m) => (m.tickets.length ? [h('div', { class: 'mut' }, `${m.code} için açık kayıtlar`), ...m.tickets.map((x) => btn('gf-attach-ok', 'ghost gf-tk', `${formatStamp(x.createdAt)} · ${TICKET_TR[x.status]?.[0] ?? x.status} · ${x.reason}`, () => void act(() => api.decide(d.id, 'ATTACHED', { ticket: x.id }), (r) => opened(r, 'Mesaj ve fotoğraflar açık kayda eklendi.'))))]
                : [h('div', { class: 'gf-w', 'data-testid': 'gf-none-open' }, `${m.code} için açık kayıt yok.`)]),
            RESET(m) {
                const note = h('input', { type: 'text', maxlength: '300', 'data-testid': 'gf-note', placeholder: 'Ne yapıldı? (isteğe bağlı)', 'aria-label': 'Ne yapıldı' });
                return [h('div', { class: 'mut' }, `${m.code} durdurulmaz; bildirim arıza hafızasına girer.`), note, btn('gf-reset-ok', 'okb', 'Kaydet', () => void act(() => api.decide(d.id, 'RESET', { machine: m.id, text: note.value.trim() }), () => say('info', ...undo(d, `${m.code}: reset’le geçti olarak arıza hafızasına yazıldı.`))))];
            },
            POWER: (m) => [createPowerForm({ machine: m, say, errorText, info: () => api.powerInfo(d.id, m.id),
                    submit: (x, ask) => void act(() => api.powerCycle(d.id, x), (r) => { if (r.needs) { msg.hidden = true; ask(r.candidates); return false; } return r.ticketId ? opened(r, powerResult(r)) : say('info', ...undo(d, powerResult(r))); }) })],
        };
        const show = (k) => {
            open = k; say('');  msg.hidden = true;
            if (!k) { form.hidden = true; return; }
            form.hidden = false;
            form.replaceChildren(...(machine() ? forms[k](machine()) : [h('div', { class: 'gf-w', 'data-testid': 'gf-need-machine' }, 'Önce tezgâhı seçin.')]));
        };
        sel.addEventListener('change', () => { if (open) show(open); });
        const opened = (r, text) => { if (onOpened) { onOpened(text + (r?.photosSkipped ? ` ${r.photosSkipped} fotoğraf eklenemedi (kayıtta aynısı var ya da sınır doldu).` : '')); return false; } say('info', text); return true; };
        return [h('div', { class: 'gf-a' }, sel, btn('gf-ticket', 'danger', 'Arıza kaydı aç', () => show('TICKET')), btn('gf-attach', 'ghost', 'Var olan kayda ekle', () => show('ATTACHED')), btn('gf-reset', 'okb', 'Reset’le geçti', () => show('RESET')), btn('gf-power', 'okb', 'Kapat-aç yapıldı', () => show('POWER')),
                btn('gf-not', 'ghost', 'Arıza değil', () => void act(() => api.decide(d.id, 'NOT_FAULT'), () => say('info', ...undo(d, 'Arıza değil olarak ayrıldı.'))))), form];
    }
    function draftCard(d) {
        const dt = DECISION_TR[d.status], code = d.decidedMachine ?? d.machineCode;
        return h('div', { class: 'gf-c', 'data-testid': 'gf-draft', 'data-id': d.id, 'data-status': d.status },
            h('div', { class: 'gf-h' }, code ? h('a', { href: stationHref(code), class: 'mt-l', 'data-testid': 'gf-code' }, code) : h('span', { 'data-testid': 'gf-code' }, pill('Tezgâh?', 'warn')), d.alarmCode ? h('b', {}, `Alarm ${d.alarmCode}`) : null, dt ? pill(...dt) : null, h('span', { class: 'mut' }, `${formatStamp(d.sentAt)} · ${d.sender}`)),
            d.alarmText ? h('div', {}, d.alarmText) : null, d.message ? h('div', { class: 'gf-m', 'data-testid': 'gf-text' }, d.message) : null,
            !dt && BASIS_TR[d.machineBasis] ? h('div', { class: 'gf-w' }, BASIS_TR[d.machineBasis]) : null, d.photos.length ? h('div', { class: 'gf-p' }, ...d.photos.map(photoTile)) : null,
            d.photosMissing ? h('div', { class: 'mut', 'data-testid': 'gf-missing' }, `${d.photosMissing} fotoğraf Mac’e inmemiş; WhatsApp’tan bakın.`) : null,
            ...(dt ? [h('div', { class: 'mut' }, `${d.decidedBy ?? 'Kayıtlı kullanıcı'} · ${formatStamp(d.decidedAt)}${d.decisionNote && d.status === 'RESET' ? ` · ${d.decisionNote}` : ''}`), ...powerLines(d.power).map((x) => h('div', { 'data-testid': 'gf-power-line' }, x)), d.ticketId ? h('a', { href: passportHref('MAINTENANCE_TICKET', d.ticketId), class: 'mt-l' }, d.power?.result === 'FIXED' ? 'Bakım işi →' : 'Arıza kaydı →') : null, o.canDecide && (d.power ? d.power.canUndo : !d.ticketId) ? h('div', {}, btn('gf-undo-row', 'ghost', 'Geri al', () => void act(() => api.decide(d.id, 'NEW'), () => say('info', 'Karar geri alındı; taslak yeniden bekliyor.')))) : null]
                : o.canDecide ? actions(d) : [h('div', { class: 'mut', 'data-testid': 'gf-readonly' }, 'Karar vermek için bakım yetkisi gerekir.')]));
    }
    function setupFold() {
        const key = h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', maxlength: '64', 'data-testid': 'gf-key', placeholder: 'Kurulumun gösterdiği 64 karakterlik özet', 'aria-label': 'Okuyucu özeti', style: 'width:100%;box-sizing:border-box' });
        return h('details', { 'data-testid': 'gf-setup', style: 'margin-top:12px' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700;font-size:13px' }, 'Mac okuyucusu (yönetici)'), h('div', { class: 'gf-f' },
            h('div', { class: 'mut' }, 'Okuyucu yalnız taslak ekler; KMI’den hiçbir şey okuyamaz, silemez. Buraya anahtar değil, kurulumun gösterdiği özet yazılır. Yeni özet eskisini geçersiz kılar.'), key,
            h('div', { class: 'gf-a' }, btn('gf-key-save', 'primary', 'Okuyucuyu tanıt', () => { if (!/^[0-9a-f]{64}$/i.test(key.value.trim())) return say('error', 'Özet 64 karakter olmalı (0-9, a-f).'); void act(() => api.readerSet(key.value.trim().toLowerCase()), () => say('info', 'Okuyucu tanıtıldı. İlk bağlantı birkaç dakika sürebilir.')); }),
                o.reader?.active ? btn('gf-key-stop', 'ghost', 'Gruptan okumayı kapat', () => void act(() => api.readerSet(null), () => say('info', 'Gruptan okuma kapatıldı.'))) : null)));
    }
    function draw() {
        if (!o.allowed) { head.replaceChildren(h('div', { class: 'mut', 'data-testid': 'gf-denied' }, 'Gruptan gelenleri yalnız bakım ve yönetim görür.')); list.replaceChildren(); setup.replaceChildren(); return; }
        const [text, tone] = readerState(o.reader, o.now);
        head.replaceChildren(h('div', { class: tone === 'bad' ? 'banner error' : 'mut', 'data-testid': 'gf-reader', 'data-tone': tone }, text), h('div', { class: 'mut' }, 'Taslak tezgâhı durdurmaz ve raporlara girmez. KMI gruba yazmaz.'),
            h('div', { class: 'gf-a', role: 'group', 'aria-label': 'Süz', style: 'margin-top:8px' }, ...[[false, `Bekleyen (${o.waiting})`, 'gf-v-new'], [true, 'Karar verilen', 'gf-v-done']].map(([v, t, id]) => h('button', { type: 'button', class: decided === v ? 'primary' : 'ghost', 'data-testid': id, 'aria-pressed': String(decided === v), onClick: () => { if (decided === v) return; decided = v; msg.hidden = true; void load().catch((e) => say('error', errorText(e))); } }, t))));
        list.replaceChildren(...(o.drafts.length ? o.drafts.map(draftCard) : [h('div', { class: 'empty', 'data-testid': 'gf-empty' }, decided ? 'Henüz karar verilmiş taslak yok.' : 'Bekleyen taslak yok.')]));
        setup.replaceChildren(o.canSetup ? setupFold() : '');
    }
    head.textContent = 'Okunuyor…';
    void load().catch((e) => { head.replaceChildren(h('div', { class: 'banner error', 'data-testid': 'gf-load-error' }, `Okunamadı: ${errorText(e)}`)); });
    return el;
}
