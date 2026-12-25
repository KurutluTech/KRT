// KMI r83 · "Kapat-aç yapıldı" kararı: tek soru "Tezgâh düzeldi mi?". Saat tezgâh verisinden önerilir, yoksa kullanıcı seçer; aynı alarm mı sorusunu sistem kendi cevaplamaz.
import { h } from '../../../packages/ui/src/h.js';
import { formatStamp, wallParts, parseIstanbulLocal } from '../../../packages/domain/src/temporal.js';
import { SEV_TR } from './maintenanceText.js';
const pad = (n) => String(n).padStart(2, '0'), at = (iso) => formatStamp(iso, false);
/** UTC → kutunun beklediği İstanbul saati (dakika). */
export const toLocalInput = (iso) => { const p = wallParts(iso); return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`; };
export const minutesTr = (m) => (m < 1 ? '1 dakikadan kısa' : m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ''}`);
/** Saat önerisinin açıklaması. Öneri yoksa nedeni yazılır; saat uydurulmaz. */
export function cncText(c) {
    if (c?.state === 'FOUND') return `Saat tezgâh verisinden önerildi.${c.gapMinutes > 15 ? ` Bu saatten önce ${c.gapMinutes} dk veri gelmemiş; tezgâh daha erken çalışmış olabilir, kontrol edin.` : ' Yanlışsa düzeltin.'}`;
    if (c?.state === 'RUNNING_AT_MESSAGE') return 'Tezgâh verisi mesaj geldiğinde tezgâhı çalışıyor gösteriyor; saat önerilemedi. Saati siz seçin.';
    if (c?.state === 'NOT_RUNNING_YET') return 'Tezgâh verisinde mesajdan sonra çalışma görünmüyor. Çalıştığı saati siz seçin.';
    return 'Bu tezgâhtan o saat için veri yok. Çalıştığı saati siz seçin.';
}
/** Karar verilmiş taslağın kapat-aç satırları. */
export function powerLines(p) {
    if (!p) return [];
    if (p.result === 'NOT_FIXED') return [`Kapat-aç denendi, düzelmedi · duruş başlangıcı ${at(p.stoppedAt)}`, p.canUndo ? null : 'Yanlış basıldıysa yönetim tezgâhta “Bu duruş yanlış girildi” ile düzeltir; sonra karar buradan geri alınır.'].filter(Boolean);
    return [`${p.alarmCode ? `Alarm ${p.alarmCode} · ` : ''}Duruş ${at(p.stoppedAt)} – ${at(p.runningAt)} · ${minutesTr(p.minutes)} · ${p.basis === 'CNC' ? 'saat tezgâh verisinden' : 'saati kullanıcı seçti'}`, p.repeatAt ? `7 gün içinde tekrar: önceki kapat-aç ${at(p.repeatAt)}. Bakım işi açık iş olarak yazıldı.` : null].filter(Boolean);
}
export function powerResult(r) {
    const c = r.machineCode;
    if (r.result === 'NOT_FIXED') return `${c}: kapat-aç denendi, düzelmedi. Arıza kaydı açıldı; tezgâh ARIZA durumunda, duruş ${at(r.stoppedAt)} saatinden sayılıyor.`;
    if (r.repeat) return `${c}: aynı alarm 7 gün içinde yeniden kapat-aç istedi. ${r.ticketOpened ? 'Bakım işi açıldı' : 'Zaten açık olan bakım işine eklendi'}; tezgâh çalışıyor, iş için duruş yazılmadı. Kapat-aç duruşu ${minutesTr(r.minutes)}.`;
    return `${c}: kapat-aç ile düzeldi, duruş ${minutesTr(r.minutes)}. Arıza kaydı açılmadı.`;
}
/** info(): sunucudaki olgular; submit(x): kararı gönderir, sunucu "aynı alarm mı" diye sorarsa ask(adaylar) çağrılır. */
export function createPowerForm({ machine, info, submit, say, errorText }) {
    const el = h('div', { 'data-testid': 'gf-power-form', style: 'display:grid;gap:8px;min-width:0' }), body = h('div', { style: 'display:grid;gap:8px;min-width:0' });
    const stopped = !['UP', 'HOLD'].includes(machine.status);
    let fixed = null, f = null;
    const mk = (v, testid, text) => h('button', { type: 'button', role: 'radio', 'data-testid': testid, onClick: () => { fixed = v; paint(); draw(); } }, text);
    const yes = mk(true, 'gf-power-yes', 'Düzeldi'), no = mk(false, 'gf-power-no', 'Düzelmedi');
    const paint = () => { for (const [b, v, c] of [[yes, true, '#15803d'], [no, false, '#b91c1c']]) { const on = fixed === v; b.setAttribute('aria-checked', String(on)); b.style.cssText = `flex:1 1 130px;min-height:44px;padding:6px 10px;border-radius:10px;font-weight:700;font-size:15px;cursor:pointer;color:#fff;border:2px solid ${on ? c : '#475569'};background:${on ? c : '#0f172a'}`; } };
    const note = (testid, text, cls = 'mut') => h('div', { class: cls, 'data-testid': testid }, text);
    const code = h('input', { type: 'text', maxlength: '60', autocomplete: 'off', 'data-testid': 'gf-power-code', placeholder: 'Ekrandaki alarm kodu', 'aria-label': 'Alarm kodu' });
    const noCode = h('input', { type: 'checkbox', 'data-testid': 'gf-power-nocode', style: 'width:22px;height:22px;min-height:22px;flex:none' });
    code.addEventListener('input', () => { if (code.value.trim()) noCode.checked = false; });
    noCode.addEventListener('change', () => { if (noCode.checked) code.value = ''; });
    const time = h('input', { type: 'datetime-local', 'data-testid': 'gf-power-time', 'aria-label': 'Tezgâhın yeniden çalıştığı saat' }), length = note('gf-power-length', '');
    const sev = h('select', { 'data-testid': 'gf-power-sev', 'aria-label': 'Önem' }, ...Object.entries(SEV_TR).map(([k, [t]]) => h('option', k === 'MEDIUM' ? { value: k, selected: 'selected' } : { value: k }, `Önem: ${t}`)));
    const drawLength = () => { const v = parseIstanbulLocal(time.value), m = v === null ? null : Math.round((Date.parse(v) - Date.parse(f.sentAt)) / 60000); length.textContent = m === null ? '' : m < 0 ? 'Bu saat grup mesajından önce.' : `Duruş ${minutesTr(m)} olarak yazılır.`; };
    time.addEventListener('input', drawLength); time.addEventListener('change', drawLength);
    function send(x = {}) {
        const run = fixed ? parseIstanbulLocal(time.value) : null, alarm = f.alarmCode ? null : code.value.trim() || null;
        if (!f.alarmCode && !alarm && !noCode.checked) return say('error', 'Alarm kodunu yazın ya da “Kod yok ya da okunmuyor”u işaretleyin.');
        if (fixed && !run) return say('error', 'Tezgâhın yeniden çalıştığı saati seçin.');
        submit({ fixed, machine: machine.id, runningAt: run, alarm, noCode: !f.alarmCode && !alarm, severity: sev.value, ...x }, ask);
    }
    const save = (cls, text) => h('button', { type: 'button', class: cls, 'data-testid': 'gf-power-ok', onClick: () => send() }, text);
    function ask(list) {
        const q = h('div', { 'data-testid': 'gf-power-same', role: 'group', 'aria-label': 'Aynı alarm mı?', style: 'display:grid;gap:8px;border:1px solid #b45309;border-radius:10px;padding:10px 12px;min-width:0' }, h('b', { style: 'color:#fde68a' }, 'Bu tezgâhta son 7 günde kapat-aç yapılmış. Aynı alarm mı?'), note('gf-power-same-why', 'Alarm kodu eksik olduğu için sistem karar veremiyor.'),
            ...list.map((c) => h('button', { type: 'button', class: 'ghost gf-tk', 'data-testid': 'gf-power-same-yes', style: 'min-height:44px;overflow-wrap:anywhere', onClick: () => send({ sameAs: c.id }) }, `Evet, aynı: ${[at(c.stoppedAt), c.alarmCode ? `Alarm ${c.alarmCode}` : 'kod yazılmamış', c.text].filter(Boolean).join(' · ')}`)),
            h('button', { type: 'button', class: 'ghost', 'data-testid': 'gf-power-same-no', style: 'min-height:44px', onClick: () => send({ notSame: true }) }, 'Hayır, farklı alarm'));
        body.querySelector('[data-testid="gf-power-same"]')?.remove(); body.append(q); q.scrollIntoView?.({ block: 'nearest' });
    }
    function draw() {
        if (fixed === null || !f) { body.replaceChildren(); return; }
        if (!fixed && stopped) { body.replaceChildren(note('gf-stopped', `${machine.code} zaten duruyor; ikinci kayıt açılmaz. “Var olan kayda ekle”yi kullanın.`, 'gf-w')); return; }
        const early = f.earlierWaiting ? note('gf-power-earlier', `Bu tezgâhtan ${at(f.earlierWaiting)} saatinde gelmiş, bekleyen başka mesaj var. Duruş o mesajla başladıysa kararı o mesajda verin.`, 'gf-w') : null;
        const alarm = f.alarmCode ? [] : [note('gf-power-ask-code', 'Alarm kodu mesajdan okunamadı.', 'gf-w'), code, h('label', { style: 'display:flex;gap:10px;align-items:center;min-height:44px' }, noCode, 'Kod yok ya da okunmuyor')];
        body.replaceChildren(...[early, ...alarm, ...(fixed
                ? [h('label', { style: 'display:grid;gap:4px;min-width:0' }, h('span', {}, 'Tezgâh yeniden ne zaman çalıştı?'), time), note('gf-power-cnc', cncText(f.cnc)), length, note('gf-power-plan', `Duruş grup mesajından (${at(f.sentAt)}) sayılır. Arıza kaydı açılmaz; aynı alarm 7 gün içinde ikinci kez olduysa bakım işi açılır.`), save('okb', 'Kaydet')]
                : [sev, note('gf-power-plan', `${machine.code} ARIZA durumuna geçer, üzerindeki iş beklemeye alınır. Duruş ${at(f.downFrom)} saatinden sayılır${f.downFromMoved ? '; mesaj daha eski ama KMI tezgâhı o saate kadar çalışır ya da başka durumda yazmış' : ''}. “Kapat-aç denendi” notu ve fotoğraflar kayda eklenir.`), save('danger', `${machine.code} için arıza kaydı aç`)])].filter(Boolean));
        if (fixed) drawLength();
    }
    paint();
    const wait = note('gf-power-wait', 'Okunuyor…');
    el.append(h('b', { style: 'font-size:15px' }, 'Tezgâh düzeldi mi?'), h('div', { role: 'radiogroup', 'aria-label': 'Tezgâh düzeldi mi?', style: 'display:flex;gap:8px;flex-wrap:wrap' }, yes, no), wait, body);
    void info().then((r) => { f = r; wait.remove(); time.min = toLocalInput(f.sentAt); time.max = toLocalInput(f.now); if (f.cnc?.runningAt) time.value = toLocalInput(f.cnc.runningAt); draw(); }, (e) => { wait.className = 'banner error'; wait.textContent = `Okunamadı: ${errorText(e)}`; });
    return el;
}
