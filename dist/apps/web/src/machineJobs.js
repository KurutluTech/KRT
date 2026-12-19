// KMI r55 · MASTER 049 / 051: her tezgâhın sıradaki işleri. Aynı liste tezgâh sayfasında (tek tezgâh) ve Bakım ekranında (hepsi) kullanılır.
// Arıza kaydının ve rutin planın yerine geçmez; tezgâhın durumunu değiştirmez. Kim ekleyebilir: sunucu söyler (machines[].canEdit).
import { h } from '../../../packages/ui/src/h.js';
import { pill } from './ds.js';
import { errorText } from './errorText.js';
import { dateTr } from '../../../packages/domain/src/maintenancePlan.js';
import { stationHref } from '../../../packages/domain/src/stationLink.js';
export const PRIORITY = [['URGENT', 'Acil', 'bad'], ['IMPORTANT', 'Önemli', 'warn'], ['NORMAL', 'Normal', '']];
export const WAITING = [['NEXT_STOP', 'Sonraki duruşta'], ['TO_SCHEDULE', 'Zamanı planlanacak'], ['PART', 'Yedek parça bekliyor'], ['SERVICE', 'Servis bekliyor']];
export const JOB_CHIPS = ['Temizlik', 'Yağ değişimi', 'Kayış', 'Filtre', 'Sensör', 'Hava / yağ kaçağı', 'Eksen ayarı', 'Kapı / kilit', 'Fan', 'Aydınlatma'];
const PAGE = 10;
const WAIT_TR = Object.fromEntries(WAITING);
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const istHour = (now) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hourCycle: 'h23' }).format(now));
/** Hazır tarihler. Bugün: bir sonraki tam saat; diğer günler 08:00. */
export function quickDates(today, now = new Date()) {
    const wd = new Date(`${today}T00:00:00Z`).getUTCDay(), hh = istHour(now);
    return [...(hh < 23 ? [['Bugün', `${today}T${String(hh + 1).padStart(2, '0')}:00`]] : []), ['Yarın', `${addDays(today, 1)}T08:00`], ['Pazartesi', `${addDays(today, ((8 - wd) % 7) || 7)}T08:00`]];
}
export function whenText(r) {
    if (!r.plannedLocal) return null;
    const [d, t] = r.plannedLocal.split('T');
    return `${r.days === 0 ? 'Bugün' : r.days === 1 ? 'Yarın' : r.days === -1 ? 'Dün' : dateTr(d)} ${t}`;
}
export const FILTERS = [['', 'Hepsi', () => true], ['LATE', 'Geciken', (r) => r.overdue], ['URGENT', 'Acil', (r) => r.priority === 'URGENT'], ['IMPORTANT', 'Önemli', (r) => r.priority === 'IMPORTANT'], ...WAITING.map(([k, t]) => [k, t, (r) => r.waiting === k])];
/** Bakım özetindeki kutu: [sayı, açıklama, ton]. */
export function jobFacts(d) {
    const rows = d?.rows ?? [], late = rows.filter((r) => r.overdue).length, urgent = rows.filter((r) => r.priority === 'URGENT').length, today = rows.filter((r) => r.days === 0 && !r.overdue).length;
    if (!rows.length) return [0, 'sırada iş yok', ''];
    return [rows.length, [late ? `${late} gecikti` : null, urgent ? `${urgent} acil` : null, today ? `${today} bugün` : null].filter(Boolean).join(' · ') || 'sırada', late || urgent ? 'bad' : 'ok'];
}
const CSS = `.jb [hidden]{display:none!important}.jb .jr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;border-top:1px solid #1e293b;border-left:4px solid #475569;padding:5px 0 5px 10px}.jb .jr[data-p=URGENT]{border-left-color:#ef4444}.jb .jr[data-p=IMPORTANT]{border-left-color:#f59e0b}
.jb .jl{display:flex;gap:4px 8px;flex-wrap:wrap;align-items:center;min-width:0}.jb .jl b{overflow-wrap:anywhere}.jb .jn{font-size:12px;color:#94a3b8;overflow-wrap:anywhere}.jb .ja{display:flex;gap:6px}.jb .ja button{min-height:40px;padding:4px 10px}
.jb .jc{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.jb .jc button{background:#0f172a;border:1px solid #334155;color:#cbd5e1;min-height:40px;padding:4px 10px;font-size:13px}.jb .jc button[aria-pressed=true]{background:#1d4ed8;border-color:#3b82f6;color:#fff}
.jb .jf{display:grid;gap:8px;border:1px solid #334155;border-radius:12px;padding:10px;margin:6px 0}.jb .jf>input{width:100%}.jb .jh{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px}.jb .jk{font-size:12px;color:#94a3b8;min-width:52px}.jb .jf input[type=datetime-local]{min-height:40px;max-width:210px}
@media(max-width:760px){.jb .jh,.jb .jc[data-strip]{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.jb .jh>*,.jb .jc[data-strip]>*{flex:none}.jb .jr{grid-template-columns:minmax(0,1fr)}.jb .ja{justify-content:flex-end}}`;
const newRequest = () => `is-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
/** machineId verilirse tek tezgâhın listesi. onData her okumadan sonra çağrılır (sayı, düğme görünürlüğü). */
export function createJobList({ api, machineId = null, onData, now = () => new Date() }) {
    let data = null, filter = '', only = null, all = false, busy = false, editing = null, seq = 0;
    const btn = (id, cls, label, onClick, extra) => h('button', { type: 'button', class: cls, 'data-testid': id, onClick, ...extra }, label);
    const msg = h('div', { 'data-testid': 'job-msg', role: 'status', hidden: true }), head = h('div', {}), formHost = h('div', {}), list = h('div', { 'data-testid': 'job-list' }, h('div', { class: 'mut' }, 'Okunuyor…')), closed = h('details', { 'data-testid': 'job-closed', hidden: true });
    const el = h('div', { class: 'jb', 'data-testid': 'jobs' }, h('style', {}, CSS), msg, head, formHost, list, closed);
    const say = (kind, ...body) => { msg.className = `banner ${kind}`; msg.hidden = false; msg.replaceChildren(...body); };
    const canEdit = (id) => !!data?.machines.find((m) => m.id === id)?.canEdit;
    const editable = () => (data?.machines ?? []).filter((m) => m.canEdit);
    async function load() {
        const my = ++seq;
        try {
            const d = await api.jobs(machineId);
            if (my !== seq) return;
            data = d; draw(); onData?.(d);
        }
        catch (e) {
            if (my !== seq) return;
            if (data) say('error', errorText(e)); // eldeki liste ve açık form yerinde kalır
            else { list.replaceChildren(h('div', { class: 'banner error', 'data-testid': 'job-error' }, errorText(e)), btn('job-retry', 'ghost', 'Yeniden dene', () => void load())); onData?.(null); }
        }
    }
    /** Tek seferde tek işlem; hata olursa form ve yazılan yerinde kalır. */
    async function act(fn, after) {
        if (busy) return;
        busy = true;
        try { const r = await fn(); after(r); await load(); }
        catch (e) { say('error', errorText(e)); msg.scrollIntoView?.({ block: 'nearest' }); if (/JOB_CHANGED|JOB_NOT_FOUND/.test(e?.message ?? '')) await load(); }
        finally { busy = false; }
    }
    const close = (r, status) => act(() => api.jobClose(r.id, r.version, status, null), (version) => {
        if (editing === r.id) closeForm();
        say('info', `“${r.title}” ${status === 'DONE' ? 'yapıldı.' : 'listeden çıkarıldı.'} `, btn('job-undo', 'ghost', 'Geri al', () => act(() => api.jobClose(r.id, version, 'OPEN', null), () => say('info', `“${r.title}” listeye geri döndü.`))));
    });
    function closeForm() { editing = null; formHost.replaceChildren(); }
    /** r yoksa yeni iş. Yazmak yerine seçmek: hazır başlık, öncelik, bekleme nedeni ve tarih düğmeleri. */
    function openForm(r) {
        editing = r?.id ?? 'new';
        const request = r ? null : newRequest(), ms = editable();
        let target = r?.machineId ?? machineId ?? only ?? (ms.length === 1 ? ms[0].id : null), pri = r?.priority ?? 'NORMAL', wait = r?.waiting ?? null;
        const title = h('input', { type: 'text', maxlength: '160', 'data-testid': 'job-title', placeholder: 'Yapılacak iş', 'aria-label': 'Yapılacak iş', value: r?.title ?? '' });
        const note = h('input', { type: 'text', maxlength: '1000', 'data-testid': 'job-note', placeholder: 'Açıklama (isteğe bağlı)', 'aria-label': 'Açıklama', value: r?.note ?? '' });
        const at = h('input', { type: 'datetime-local', 'data-testid': 'job-at', 'aria-label': 'Tarih ve saat', value: r?.plannedLocal ?? '' });
        // Düğmeler bir kez çizilir, sonra yalnız seçili işareti değişir: saat yazarken odak kaybolmaz, dokunma boşa gitmez.
        const group = (id, label, items, isOn, pick, ...extra) => { const bs = items.map(([k, t]) => [k, btn(id, '', t, () => { pick(k); repaint(); }, { 'data-code': k })]); return { host: h('div', { class: 'jc', role: 'group', 'aria-label': label, ...(items.length > 5 ? { 'data-strip': '1' } : {}) }, h('span', { class: 'jk' }, label), ...bs.map(([, b]) => b), ...extra), paint: () => bs.forEach(([k, b]) => b.setAttribute('aria-pressed', String(isOn(k)))) }; };
        const gs = [
            r || machineId ? null : group('job-machine', 'Tezgâh', ms.map((m) => [m.id, m.code]), (k) => k === target, (k) => { target = k; }),
            r ? null : group('job-chip', 'Hazır', JOB_CHIPS.map((c) => [c, c]), (k) => title.value === k, (k) => { title.value = k; }),
            group('job-pri', 'Öncelik', PRIORITY, (k) => k === pri, (k) => { pri = k; }),
            group('job-wait', 'Durum', WAITING, (k) => k === wait, (k) => { wait = wait === k ? null : k; if (wait === 'TO_SCHEDULE') at.value = ''; }),
            group('job-day', 'Tarih', [...quickDates(data.today, now()), ['Tarihsiz', '']].map(([t, v]) => [v, t]), (k) => k === at.value, (k) => { at.value = k; if (k && wait === 'TO_SCHEDULE') wait = null; }, at),
        ].filter(Boolean);
        const repaint = () => gs.forEach((g) => g.paint());
        at.addEventListener('input', () => { if (at.value && wait === 'TO_SCHEDULE') wait = null; repaint(); });
        title.addEventListener('input', repaint);
        repaint();
        const save = () => {
            if (!target) return say('error', 'Önce tezgâhı seçin.');
            return act(() => api.jobSave(r?.id ?? null, target, r?.version ?? null, { title: title.value.trim(), note: note.value.trim() || null, priority: pri, waiting: wait, planned: at.value ? at.value.slice(0, 16) : null }, request), () => { closeForm(); say('info', r ? 'İş güncellendi.' : 'İş listeye eklendi.'); });
        };
        formHost.replaceChildren(h('div', { class: 'jf', 'data-testid': 'job-form' }, h('b', {}, r ? `${r.machineCode} · işi düzenle` : 'Yapılacak iş ekle'), ...(r ? [] : gs.slice(0, -3).map((g) => g.host)), title, ...gs.slice(-3).map((g) => g.host), note,
            h('div', { class: 'jc' }, h('button', { type: 'button', class: 'okb', 'data-testid': 'job-save', style: 'background:#15803d;color:#fff', onClick: save }, 'Kaydet'), btn('job-cancel', 'ghost', 'Vazgeç', closeForm), r ? btn('job-drop', 'ghost', 'Gerek kalmadı', () => close(r, 'CANCELLED')) : null)));
        msg.hidden = true;
        formHost.scrollIntoView?.({ block: 'nearest' });
    }
    function row(r) {
        const p = PRIORITY.find(([k]) => k === r.priority), w = whenText(r);
        return h('div', { class: 'jr', 'data-testid': 'job-row', 'data-job-id': r.id, 'data-p': r.priority },
            h('div', { class: 'jl' }, machineId ? null : h('a', { class: 'mt-l', href: stationHref(r.machineCode), 'data-testid': 'job-machine-link' }, r.machineCode), h('b', { 'data-testid': 'job-row-title' }, r.title), r.priority === 'NORMAL' ? null : pill(p[1], p[2]), r.waiting ? pill(WAIT_TR[r.waiting]) : null,
                w ? h('span', { 'data-testid': 'job-when' }, pill(r.overdue ? `Gecikti · ${w}` : w, r.overdue ? 'bad' : '')) : null, h('span', { class: 'jn' }, [r.note, r.moved ? `tarihi ${r.moved} kez değişti` : null].filter(Boolean).join(' · '))),
            canEdit(r.machineId) ? h('div', { class: 'ja' }, btn('job-done', 'okb', '✓ Yapıldı', () => close(r, 'DONE')), btn('job-edit', 'ghost', 'Düzenle', () => openForm(r))) : null);
    }
    function draw() {
        if (only && !data.machines.some((m) => m.id === only)) only = null;
        const base = data.rows.filter((r) => !only || r.machineId === only);
        if (filter && !base.some(FILTERS.find(([k]) => k === filter)[2])) filter = '';
        const rows = base.filter(FILTERS.find(([k]) => k === filter)[2]), m = data.machines.find((x) => x.id === (only ?? machineId));
        const press = (id, on, label, fn, code) => btn(id, '', label, () => { fn(); all = false; draw(); }, { 'data-code': code, 'aria-pressed': String(on) });
        const fs = FILTERS.map(([k, t, f]) => [k, t, base.filter(f).length]).filter(([k, , n]) => k === '' || n);
        head.replaceChildren(...[
            machineId ? null : h('div', { class: 'jc jh', role: 'group', 'aria-label': 'Tezgâh' }, press('job-of', !only, 'Tüm tezgâhlar', () => { only = null; }, ''), ...data.machines.map((x) => press('job-of', only === x.id, x.jobs ? `${x.code} · ${x.jobs}` : x.code, () => { only = only === x.id ? null : x.id; }, x.code))),
            h('div', { class: 'jc jh' }, editable().length ? btn('job-add', 'primary', '＋ Yapılacak iş', () => openForm(null), { style: 'background:#1d4ed8;color:#fff' }) : null, ...(fs.length > 2 || filter ? fs.map(([k, t, n]) => press('job-filter', filter === k, `${t} · ${n}`, () => { filter = k; }, k)) : [])),
            m && !machineId ? h('div', { class: 'jn', 'data-testid': 'job-context' }, [m.tickets ? `${m.tickets} açık arıza/bakım kaydı` : null, m.plans ? `${m.plans} rutin bakımın günü geldi` : null].filter(Boolean).join(' · '), ' ', h('a', { class: 'mt-l', href: stationHref(m.code) }, `${m.code} tezgâh sayfası`)) : null,
        ].filter(Boolean));
        const shown = all ? rows : rows.slice(0, PAGE);
        list.replaceChildren(...(shown.length ? shown.map(row) : [h('div', { class: 'empty', 'data-testid': 'job-empty' }, 'Sırada iş yok.')]), ...(rows.length > shown.length ? [btn('job-more', 'ghost', `Kalan ${rows.length - shown.length} işi göster`, () => { all = true; draw(); })] : []));
        const done = data.closed.filter((c) => !m || c.machineCode === m.code), open = closed.open;
        closed.hidden = !done.length;
        closed.replaceChildren(h('summary', { class: 'jn', style: 'cursor:pointer;min-height:32px;display:flex;align-items:center' }, `Son kapananlar · ${done.length}`), ...done.map((c) => h('div', { class: 'jn', 'data-testid': 'job-closed-row', style: 'padding:3px 0' }, `${machineId ? '' : `${c.machineCode} · `}${c.title} · ${c.status === 'DONE' ? 'yapıldı' : 'gerek kalmadı'} · ${new Date(c.closedAt).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${c.by ? ` · ${c.by}` : ''}`)));
        closed.open = open;
    }
    const ready = load();
    return { el, ready, reload: load, add: () => ready.then(() => { if (editable().length) openForm(null); }) };
}
