// KMI r81 · Tezgâh çalışırken arıza: "durdu mu, çalışıyor mu" seçimi, servise dönüşte eksik olanın anlatımı ve yanlış girilen duruşun düzeltilmesi.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { KIND_TR, WAITING_TR } from './maintenanceText.js';
/** Tezgâh çalışırken bekleyen iş: duruş değildir, yetkili test istemez. */
export const isRunning = (t) => !!t.reportedRunning && !t.stoppedAt && t.status !== 'CLOSED';
export const CHOICE_NEEDED = 'Önce seçin: tezgâh durdu mu, çalışmaya devam ediyor mu?';
export const runningSentence = (code) => `${code} çalışmaya devam ediyor olarak kaydedildi: duruş yazılmadı, iş emri beklemeye alınmadı. Onarım açık iş olarak bekliyor.`;
export function waitingSelect(value, testid = 'run-waiting') {
    return h('select', { 'data-testid': testid, 'aria-label': 'Ne bekleniyor' }, h('option', { value: '' }, 'Ne bekleniyor? (isteğe bağlı)'), ...Object.entries(WAITING_TR).map(([k, t]) => h('option', k === value ? { value: k, selected: 'selected' } : { value: k }, t)));
}
/** Varsayılan seçili değildir: yanlış duruş, seçim sorulmadan ARIZA yazıldığı için oluşuyordu. value(): null | { running, waiting }. */
export function createStopChoice({ onChange } = {}) {
    let v = null;
    const wait = waitingSelect(null, 'stop-waiting'), note = h('div', { 'data-testid': 'stop-choice-note', style: 'font-size:12px;color:#94a3b8' });
    wait.style.cssText = 'width:100%;min-height:44px;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:10px;padding:0 10px;font-size:16px';
    const mk = (running, text) => h('button', { type: 'button', role: 'radio', 'aria-checked': 'false', 'data-testid': running ? 'stop-choice-running' : 'stop-choice-stopped', onClick: () => { v = running; draw(); onChange?.(running); } }, text);
    const a = mk(false, 'Tezgâh durdu'), b = mk(true, 'Tezgâh çalışıyor');
    const paint = (el, on, color) => { el.setAttribute('aria-checked', String(on)); el.style.cssText = `flex:1 1 130px;min-height:44px;padding:6px 10px;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer;color:#fff;border:2px solid ${on ? color : '#475569'};background:${on ? color : '#0f172a'}`; };
    function draw() {
        paint(a, v === false, '#b91c1c'); paint(b, v === true, '#15803d');
        wait.hidden = v !== true; wait.style.display = v === true ? '' : 'none';
        note.style.color = '#94a3b8'; note.textContent = v === null ? '' : v ? 'Duruş yazılmaz, iş emri beklemeye alınmaz. Kayıt açık iş olarak bekler.' : 'Tezgâh ARIZA durumuna geçer, üzerindeki iş beklemeye alınır. Yetkili test geçmeden üretime dönmez.';
    }
    draw();
    const el = h('div', { 'data-testid': 'stop-choice', style: 'display:grid;gap:6px;flex:1 1 100%;min-width:0' }, h('div', { style: 'font-weight:700;font-size:13px;color:#e2e8f0' }, 'Tezgâh şu an ne durumda?'), h('div', { role: 'radiogroup', 'aria-label': 'Tezgâh şu an ne durumda?', style: 'display:flex;gap:8px;flex-wrap:wrap' }, a, b), wait, note);
    const value = () => (v === null ? null : { running: v, waiting: v ? wait.value || null : null });
    /** Seçim yoksa yerinde uyarır (sayfa yeniden çizilmez, yazılan kaybolmaz) ve null döner. */
    const need = () => { if (v === null) { note.textContent = CHOICE_NEEDED; note.style.color = '#fca5a5'; note.setAttribute('role', 'alert'); a.focus(); } return value(); };
    return { el, value, need };
}
/** Servise dönüşü engelleyen kayıtlar ve her birinde sıradaki adım. */
export const blockersOf = (tickets, machineId) => tickets.filter((t) => t.machineId === machineId && !isRunning(t) && !['RETURNED_TO_SERVICE', 'CLOSED'].includes(t.status));
export const nextStepTr = (t) => (t.status === 'OPEN' ? 'onarım henüz başlatılmamış. Kayıtta “Bakıma Başla”ya basın.' : t.status === 'IN_PROGRESS' ? 'onarım sürüyor. Bitince “Onarım Bitti → Yetkili Test”e basın.' : 'yetkili test bekliyor. Test notunu yazıp “Test GEÇTİ”ye basın.');
export function createReturnHelp({ tickets, onOpen }) {
    if (!tickets.length) return null;
    return h('div', { 'data-testid': 'return-help', style: 'flex:1 1 100%;display:grid;gap:6px;border:1px solid #b45309;border-radius:10px;padding:10px 12px;font-size:13px;min-width:0' },
        h('b', { style: 'color:#fde68a' }, tickets.length > 1 ? `Servise dönmek için şu ${tickets.length} kayıt tamamlanmalı:` : 'Servise dönmek için şu kayıt tamamlanmalı:'),
        ...tickets.map((t) => h('div', { 'data-testid': 'return-help-row', style: 'display:grid;gap:4px;overflow-wrap:anywhere' }, h('span', {}, h('b', {}, `${KIND_TR[t.kind] ?? t.kind} · ${formatStamp(t.createdAt)}`), ` · ${t.reason}: ${nextStepTr(t)}`),
            h('button', { type: 'button', class: 'ghost', 'data-testid': 'return-help-open', 'data-ticket-id': t.id, style: 'justify-self:start', onClick: () => onOpen(t.id) }, 'Bu kayda git'))));
}
const RETURN_CODES = /TICKET_NOT_TESTED|AUTHORIZED_TEST_NOT_PASSED|NO_MAINTENANCE_TICKET/;
export const isReturnBlocked = (e) => RETURN_CODES.test(String(e?.message ?? e));
/** "Bu duruş yanlış girildi": olgular sunucudan gelir; silme yok, neden zorunlu. Yalnız yönetim kaydedebilir. */
export function createStopFix({ api, machineId, onDone }) {
    const box = h('div', { style: 'display:grid;gap:8px;padding-top:8px;min-width:0' }, 'Okunuyor…');
    const el = h('details', { 'data-testid': 'stop-fix', style: 'flex:1 1 100%;min-width:0' }, h('summary', { style: 'cursor:pointer;min-height:44px;display:flex;align-items:center;color:#67e8f9;font-weight:700;font-size:13px' }, 'Bu duruş yanlış girildi, tezgâh çalışıyordu'), box);
    const say = (testid, text, cls = 'mut') => h('div', { class: cls, 'data-testid': testid }, text);
    async function load() {
        let f;
        try { f = await api.stopFixInfo(machineId); }
        catch (e) { box.replaceChildren(say('stop-fix-error', errorText(e), 'banner error')); return; }
        if (!f.allowed) { box.replaceChildren(say('stop-fix-denied', 'Yanlış duruşu yalnız yönetim düzeltebilir. Yöneticinize tezgâhın çalıştığını bildirin.')); return; }
        if (!f.stopped) { box.replaceChildren(say('stop-fix-none', 'Tezgâh şu an duruşta görünmüyor. Sayfayı yenileyin.')); return; }
        if (f.blocker) { box.replaceChildren(say('stop-fix-blocked', errorText(new Error(f.blocker)))); return; }
        draw(f);
    }
    function draw(f) {
        const cnc = f.cnc, idle = !!cnc && Number(cnc.activeMinutes) === 0;
        const first = f.tickets.find((t) => t.kind === 'FAULT') ?? f.tickets[0];
        const keep = h('select', { 'data-testid': 'stop-fix-keep', 'aria-label': 'Açık iş olarak kalacak kayıt', style: 'width:100%' }, ...f.tickets.map((t) => h('option', t.id === first?.id ? { value: t.id, selected: 'selected' } : { value: t.id }, `${KIND_TR[t.kind] ?? t.kind} · ${formatStamp(t.createdAt)} · ${t.reason}`)), h('option', { value: '' }, 'Hiçbiri: yapılacak iş yok'));
        const wait = waitingSelect('', 'stop-fix-waiting'), why = h('input', { type: 'text', maxlength: '300', 'data-testid': 'stop-fix-reason', placeholder: 'Neden yanlış? (en az 10 karakter)', 'aria-label': 'Düzeltme nedeni', style: 'width:100%' });
        const ack = h('input', { type: 'checkbox', 'data-testid': 'stop-fix-ack', style: 'width:22px;min-height:22px' }), plan = h('div', { class: 'mut', 'data-testid': 'stop-fix-plan' }), err = h('div', { role: 'alert', 'data-testid': 'stop-fix-msg', hidden: true });
        const drawPlan = () => { const n = f.tickets.length - (keep.value ? 1 : 0); wait.hidden = !keep.value; wait.style.display = keep.value ? '' : 'none';
            plan.textContent = [`Tezgâh yeniden ${f.restored === 'HOLD' ? 'beklemede' : 'üretimde'} görünür, bu duruş raporlardan çıkar.`, keep.value ? 'Seçilen kayıt açık iş olarak kalır; onarım ya da test yapılmış sayılmaz.' : null, n > 0 ? `${n} kayıt “yanlış kayıt” diye kapatılır, silinmez.` : null].filter(Boolean).join(' '); };
        keep.addEventListener('change', drawPlan); drawPlan();
        const fail = (t) => { err.hidden = false; err.className = 'banner error'; err.textContent = t; };
        const save = h('button', { type: 'button', class: 'primary', 'data-testid': 'stop-fix-save', onClick: async () => {
                if (save.disabled) return;
                if (why.value.trim().length < 10) return fail('Neden yanlış olduğunu en az 10 karakterle yazın.');
                if (idle && !ack.checked) return fail('Tezgâhın kendi verisi bu sürede çalışma göstermiyor. Eminseniz kutuyu işaretleyin.');
                save.disabled = true;
                try { onDone(await api.stopFix(machineId, { keep: keep.value || null, waiting: keep.value ? wait.value || null : null, reason: why.value.trim(), lastEvent: f.lastEvent, cncAck: ack.checked })); }
                catch (e) { save.disabled = false; fail(errorText(e)); }
            } }, 'Duruşu düzelt');
        box.replaceChildren(say('stop-fix-facts', `${formatStamp(f.fromAt)} tarihinden beri duruşta görünüyor (${f.elapsedMinutes} dk). Toplam duruşa bu nedenle eklenen: ${f.downMinutes} dk.`),
            say('stop-fix-cnc', !cnc ? 'Tezgâhtan bu süre için veri gelmemiş; çalıştığını siz doğruluyorsunuz.' : idle ? 'Tezgâhın kendi verisi bu sürede çalışma göstermiyor.' : `Tezgâhın kendi verisi bu sürede ${cnc.activeMinutes} dk çalıştığını gösteriyor.`, idle ? 'banner error' : 'mut'),
            ...(f.held?.length ? [say('stop-fix-held', `Bu duruşla beklemeye alınan iş emirleri kendiliğinden başlamaz, ayrıca devam ettirin: ${f.held.map((w) => w.no).join(', ')}`, 'banner error')] : []),
            ...(f.tickets.length ? [h('label', { class: 'mut', style: 'display:grid;gap:4px;min-width:0' }, 'Hangi kayıt açık iş olarak kalsın?', keep), wait] : []), why, ...(idle ? [h('label', { style: 'display:flex;gap:8px;align-items:center' }, ack, 'Tezgâhın çalıştığını biliyorum, yine de düzelt')] : []), plan, err, save);
    }
    el.addEventListener('toggle', () => { if (el.open && !el.dataset.read) { el.dataset.read = '1'; void load(); } });
    return el;
}
export const stopFixDone = (code, r) => [`${code}: yanlış duruş düzeltildi, ${r.minutes} dk toplam duruştan çıkarıldı.`, r.kept ? 'Onarım açık iş olarak bekliyor.' : null, r.voided ? `${r.voided} kayıt “yanlış kayıt” olarak kapatıldı.` : null, r.held?.length ? `Beklemedeki iş emirlerini ayrıca devam ettirin: ${r.held.map((w) => w.no).join(', ')}` : null].filter(Boolean).join(' ');
