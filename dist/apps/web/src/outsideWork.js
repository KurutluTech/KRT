// KMI r66 · MASTER 049: dışarıdaki bakım işleri = çağrılan dış servis + onarıma gönderilen parça. Aynı liste arıza kaydında (tek kayıt) ve Bakım ekranında (hepsi) kullanılır.
// Tutar yazılmaz; depodaki adedi ve tezgâhın durumunu değiştirmez. Kim yazabilir: sunucu söyler (canManage).
import { h } from '../../../packages/ui/src/h.js';
import { pill } from './ds.js';
import { errorText } from './errorText.js';
import { dateTr } from '../../../packages/domain/src/maintenancePlan.js';
import { stationHref } from '../../../packages/domain/src/stationLink.js';
import { passportHref } from './passport/registry.js';
export const OUTSIDE = {
    SERVICE: { add: 'Dış servis çağır', name: 'Dış servis', subject: 'Servis ne için geliyor?', firm: 'Servis firması', start: 'Çağrıldığı gün', due: 'Beklenen gün', done: 'Servis bitti', doneMsg: 'Dış servis işi bitti olarak kaydedildi.', away: 'gün önce çağrıldı' },
    REPAIR: { add: 'Parçayı onarıma gönder', name: 'Onarımda', subject: 'Gönderilen parça', firm: 'Onarımı yapan firma', start: 'Gönderildiği gün', due: 'Beklenen dönüş', done: 'Parça döndü', doneMsg: 'Parça döndü olarak kaydedildi.', away: 'gündür dışarıda' },
};
/** Tek satır özet: "2 dış iş · 1 gecikti". Kayıt yoksa boş. */
export function outsideSummary(d) {
    const n = d?.rows?.length ?? 0, late = (d?.rows ?? []).filter((r) => r.overdue).length;
    return n ? `${n} dış servis / onarım${late ? ` · ${late} gecikti` : ''}` : '';
}
export const dayText = (r) => (r.days <= 0 ? 'bugün' : `${r.days} ${OUTSIDE[r.kind].away}`);
const CSS = `.ow [hidden]{display:none!important}.ow .or{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;border-top:1px solid #1e293b;border-left:4px solid #475569;padding:6px 0 6px 10px}.ow .or[data-late=true]{border-left-color:#ef4444}
.ow .ol{display:flex;gap:4px 8px;flex-wrap:wrap;align-items:center;min-width:0}.ow .ol b{overflow-wrap:anywhere}.ow .on{font-size:12px;color:#94a3b8;overflow-wrap:anywhere}.ow .oa{display:flex;gap:6px;flex-wrap:wrap}.ow .oa button{min-height:44px;padding:4px 12px}
.ow .of{display:grid;gap:8px;border:1px solid #334155;border-radius:12px;padding:10px;margin:6px 0}.ow .of label{display:grid;gap:3px;font-size:12px;color:#94a3b8;min-width:0}.ow .of input,.ow .of select{min-height:44px;width:100%;min-width:0;box-sizing:border-box}.ow .o2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@media(max-width:760px){.ow .or{grid-template-columns:minmax(0,1fr)}.ow .oa button{flex:1}}`;
const newRequest = () => `dis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
let listNo = 0;
/** ticketId verilirse o arızanın kayıtları; verilmezse hepsi (machines = [{id, code}] tezgâh seçimi için). */
export function createOutsideWork({ api, ticketId = null, machines = [] }) {
    let data = null, busy = false, seq = 0, editing = null;
    const listId = `ow-firms-${++listNo}`;
    const btn = (id, cls, label, onClick, extra) => h('button', { type: 'button', class: cls, 'data-testid': id, onClick, ...extra }, label);
    const msg = h('div', { 'data-testid': 'ow-msg', role: 'status', hidden: true }), head = h('div', { class: 'oa' }), formHost = h('div', {}), list = h('div', { 'data-testid': 'ow-list' }, h('div', { class: 'mut' }, 'Okunuyor…')), closed = h('details', { 'data-testid': 'ow-closed', hidden: true });
    const el = h('div', { class: 'ow', 'data-testid': 'ow' }, h('style', {}, CSS), msg, head, formHost, list, closed);
    const say = (kind, ...body) => { msg.className = `banner ${kind}`; msg.hidden = false; msg.replaceChildren(...body); };
    async function load() {
        const my = ++seq;
        try {
            const d = await api.outside(ticketId);
            if (my !== seq) return;
            data = d; draw();
        }
        catch (e) {
            if (my !== seq) return;
            if (data) say('error', errorText(e)); // eldeki liste ve açık form yerinde kalır
            else list.replaceChildren(h('div', { class: 'banner error', 'data-testid': 'ow-error' }, errorText(e)), btn('ow-retry', 'ghost', 'Yeniden dene', () => void load()));
        }
    }
    /** Tek seferde tek işlem; hata olursa form ve yazılan yerinde kalır. */
    async function act(fn, after) {
        if (busy) return;
        busy = true;
        try { const r = await fn(); after(r); await load(); }
        catch (e) { say('error', errorText(e)); msg.scrollIntoView?.({ block: 'nearest' }); if (/OUTSIDE_CHANGED|OUTSIDE_NOT_FOUND/.test(e?.message ?? '')) await load(); }
        finally { busy = false; }
    }
    function closeForm() { editing = null; formHost.replaceChildren(); }
    const open = (...body) => { msg.hidden = true; formHost.replaceChildren(h('div', { class: 'of', 'data-testid': 'ow-form' }, ...body)); formHost.scrollIntoView?.({ block: 'nearest' }); };
    function openForm(kind, r) {
        const K = OUTSIDE[kind], request = r ? null : newRequest();
        editing = r?.id ?? 'new';
        const inp = (id, label, value, extra) => { const i = h('input', { type: 'text', 'data-testid': id, value: value ?? '', ...extra }); return [i, h('label', {}, label, i)]; };
        const [subject, subjectL] = inp('ow-subject', K.subject, r?.subject, { maxlength: '160' }), [firm, firmL] = inp('ow-firm', K.firm, r?.firm, { maxlength: '120', list: listId, autocomplete: 'off' });
        const [start, startL] = inp('ow-start', K.start, r?.startedOn ?? data.today, { type: 'date', max: data.today }), [due, dueL] = inp('ow-due', `${K.due} (isteğe bağlı)`, r?.expectedOn, { type: 'date' }), [note, noteL] = inp('ow-note', 'Not (isteğe bağlı)', r?.note, { maxlength: '1000', placeholder: 'ör. telefon, kargo no' });
        const machine = !ticketId && !r ? h('select', { 'data-testid': 'ow-machine' }, h('option', { value: '' }, kind === 'SERVICE' ? 'Tezgâh seçin' : 'Tezgâha bağlı değil'), ...machines.map((m) => h('option', { value: m.id }, m.code))) : null;
        open(h('b', {}, r ? `${K.name} · düzenle` : K.add), machine ? h('label', {}, 'Tezgâh', machine) : null, subjectL, firmL, h('datalist', { id: listId }, ...(data.firms ?? []).map((f) => h('option', { value: f }))), h('div', { class: 'o2' }, startL, dueL), noteL,
            h('div', { class: 'oa' }, btn('ow-save', 'okb', 'Kaydet', () => {
                if (machine && kind === 'SERVICE' && !machine.value) return say('error', 'Önce tezgâhı seçin.');
                return act(() => api.outsideSave(r?.id ?? null, r?.version ?? null, { kind, ticket: ticketId, machine: machine?.value || null, subject: subject.value.trim(), firm: firm.value.trim(), note: note.value.trim() || null, started_on: start.value || null, expected_on: due.value || null }, request), () => { closeForm(); say('info', r ? 'Kayıt güncellendi.' : kind === 'SERVICE' ? 'Dış servis çağrısı kaydedildi. Firmaya KMI haber vermez; sizin aramanız gerekir.' : 'Parça onarıma gönderildi olarak kaydedildi.'); });
            }), btn('ow-cancel', 'ghost', 'Vazgeç', closeForm), r ? btn('ow-drop', 'ghost', 'Bu kaydı iptal et', () => finish(r, 'CANCELLED', null)) : null));
        subject.focus?.({ preventScroll: true });
    }
    const finish = (r, status, result) => act(() => api.outsideClose(r.id, r.version, status, result), (version) => {
        closeForm();
        say('info', status === 'DONE' ? `${OUTSIDE[r.kind].doneMsg} ` : 'Kayıt iptal edildi. ', btn('ow-undo', 'ghost', 'Geri al', () => act(() => api.outsideClose(r.id, version, 'OPEN', null), () => say('info', 'Kayıt yeniden açıldı.'))));
    });
    function openDone(r) {
        editing = r.id;
        const result = h('input', { type: 'text', maxlength: '1000', 'data-testid': 'ow-result', placeholder: r.kind === 'SERVICE' ? 'ör. mil rulmanı değişti' : 'ör. sarım yenilendi' });
        open(h('b', {}, `${OUTSIDE[r.kind].done}: ${r.subject}`), h('label', {}, 'Ne yapıldı? (isteğe bağlı)', result), h('div', { class: 'oa' }, btn('ow-finish', 'okb', 'Kaydet', () => finish(r, 'DONE', result.value.trim() || null)), btn('ow-cancel', 'ghost', 'Vazgeç', closeForm)));
        result.focus?.({ preventScroll: true });
    }
    const meta = (r) => [r.firm, dayText(r), r.note].filter(Boolean).join(' · ');
    function row(r) {
        return h('div', { class: 'or', 'data-testid': 'ow-row', 'data-id': r.id, 'data-kind': r.kind, 'data-late': String(!!r.overdue) },
            h('div', { class: 'ol' }, ticketId || !r.machineCode ? null : h('a', { href: stationHref(r.machineCode), style: 'color:#67e8f9;font-weight:700' }, r.machineCode), h('b', {}, r.subject), pill(OUTSIDE[r.kind].name, r.kind === 'SERVICE' ? 'info' : 'warn'),
                r.expectedOn ? h('span', { 'data-testid': 'ow-due-text' }, pill(`${r.overdue ? 'Gecikti · ' : ''}${OUTSIDE[r.kind].due.toLocaleLowerCase('tr')} ${dateTr(r.expectedOn)}`, r.overdue ? 'bad' : '')) : null,
                !ticketId && r.ticketId ? h('a', { href: passportHref('MAINTENANCE_TICKET', r.ticketId), style: 'color:#67e8f9;font-size:12px' }, `Arıza ${r.ticketNo}`) : null, h('span', { class: 'on' }, meta(r))),
            data.canManage ? h('div', { class: 'oa' }, btn('ow-done', 'okb', OUTSIDE[r.kind].done, () => openDone(r)), btn('ow-edit', 'ghost', 'Düzenle', () => openForm(r.kind, r))) : null);
    }
    function draw() {
        if (editing && editing !== 'new' && !data.rows.some((r) => r.id === editing)) closeForm();
        head.replaceChildren(...(data.canManage ? [btn('ow-add-service', 'primary', OUTSIDE.SERVICE.add, () => openForm('SERVICE')), btn('ow-add-repair', 'primary', OUTSIDE.REPAIR.add, () => openForm('REPAIR'))] : []));
        list.replaceChildren(...(data.rows.length ? data.rows.map(row) : [h('div', { class: 'mut', 'data-testid': 'ow-empty', style: 'padding:6px 0' }, ticketId ? 'Bu kayıt için dış servis ya da onarım yok.' : 'Dışarıda iş ya da parça yok.')]));
        const was = closed.open;
        closed.hidden = !data.closed.length;
        closed.replaceChildren(h('summary', { class: 'on', style: 'cursor:pointer;min-height:36px;display:flex;align-items:center' }, `Son kapananlar · ${data.closed.length}`), ...data.closed.map((r) => h('div', { class: 'on', 'data-testid': 'ow-closed-row', style: 'padding:3px 0' }, [ticketId ? null : r.machineCode, r.subject, r.firm, r.status === 'DONE' ? (r.kind === 'SERVICE' ? 'bitti' : 'döndü') : 'iptal', r.result].filter(Boolean).join(' · '))));
        closed.open = was;
    }
    const ready = load();
    return { el, ready, reload: load };
}
