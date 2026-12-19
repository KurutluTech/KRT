// MASTER 051 — Bakım ekranındaki "Planlı bakım takvimi" ve "Arıza ve onarım süreleri" panelleri. Ekranın kalanından bağımsız yüklenir: hata olursa yalnız bu panel hata gösterir.
import { h } from '../../../../packages/ui/src/h.js';
import { errorText } from '../errorText.js';
import { createPhotoPicker, createPlanHistory, instructionBox } from '../routineCare.js';
import { PLAN_STATE_TR, parsePlanForm, dueText, planAlert, metricText, dateTr } from '../../../../packages/domain/src/maintenancePlan.js';

export function createMaintenancePlanPanel({ api, machines }) {
    const root = h('div', { 'data-testid': 'maintenance-plans' });
    let cal = null, rel = null, days = 365, open = null, showPassive = false, msg = null, busy = false;
    const btn = (id, label, onClick, cls = 'ghost') => h('button', { type: 'button', class: cls, 'data-testid': id, onClick }, label);
    const fld = (label, el) => h('label', { style: 'display:grid;gap:3px;font-size:12px' }, label, el);
    const show = (o) => { open = o; msg = null; draw(); };
    const ROW = 'display:flex;gap:10px;flex-wrap:wrap;align-items:end';

    async function run(fn, okText) {
        if (busy) return;
        busy = true;
        try { await fn(); open = null; msg = { kind: 'info', text: okText }; await load(); }
        catch (e) {
            msg = { kind: 'error', text: errorText(e) };                 // form yeniden çizilmez: yazılanlar kaybolmaz
            const box = root.querySelector('[data-testid="plan-msg"]'); box.className = 'banner error'; box.textContent = msg.text; box.style.display = '';
        }
        finally { busy = false; }
    }
    async function load() {
        const [c, r] = await Promise.allSettled([api.calendar(), api.reliability(days)]);
        cal = c.status === 'fulfilled' ? c.value : { error: errorText(c.reason) };
        rel = r.status === 'fulfilled' ? r.value : { error: errorText(r.reason) };
        draw();
    }
    function planForm(p) {
        const m = h('select', { 'data-testid': 'plan-machine' }, ...machines.map((x) => h('option', { value: x.id, ...(p?.machineId === x.id ? { selected: true } : {}) }, `${x.code} · ${x.name}`)));
        m.disabled = !!p;
        const t = h('input', { value: p?.title ?? '', maxlength: '120', placeholder: 'ör. Yağ değişimi', 'data-testid': 'plan-title' });
        const i = h('input', { type: 'number', min: '1', max: '1825', value: String(p?.intervalDays ?? 90), 'data-testid': 'plan-interval' });
        const n = h('input', { type: 'date', value: p?.nextDue ?? cal.today, 'data-testid': 'plan-next' });
        const w = h('input', { type: 'number', min: '0', max: '90', value: String(p?.warnDays ?? 7), 'data-testid': 'plan-warn' });
        const ph = h('input', { type: 'checkbox', checked: p?.requiresPhoto ?? true, style: 'width:22px;min-height:22px', 'data-testid': 'plan-photo' });
        const ins = h('textarea', { rows: '3', maxlength: '2000', placeholder: 'Adım adım yapılacaklar (isteğe bağlı)', style: 'width:100%;padding:10px', 'data-testid': 'plan-instruction' });
        ins.value = p?.instruction ?? '';
        const save = (active) => run(async () => {
            const v = parsePlanForm({ title: t.value, intervalDays: i.value, warnDays: w.value, nextDue: n.value });
            await api.planSave({ id: p?.id ?? null, machineId: p?.machineId ?? m.value, ...v, active, requiresPhoto: ph.checked, instruction: ins.value.trim() || null });
        }, active ? 'Bakım planı kaydedildi.' : 'Bakım planı kapatıldı; geçmişi durur.');
        return h('div', { class: 'item', 'data-testid': 'plan-form', style: ROW }, fld('Makine', m), fld('Yapılacak bakım', t), fld('Kaç günde bir', i), fld('Sonraki tarih', n), fld('Kaç gün önce uyarsın', w), h('label', { style: 'display:flex;gap:6px;align-items:center;min-height:44px' }, ph, 'Fotoğrafla kapatılsın'), h('div', { style: 'flex-basis:100%' }, fld('Yapılacaklar', ins)),
            btn('plan-save', 'Kaydet', () => void save(true), 'primary'), p?.active ? btn('plan-close', 'Planı kapat', () => void save(false), 'danger') : null, btn('plan-cancel', 'Vazgeç', () => show(null)));
    }
    function doneForm(p) {
        const d = h('input', { type: 'date', value: cal.today, max: cal.today, 'data-testid': 'plan-done-on' });
        const n = h('input', { maxlength: '300', placeholder: 'Ne yapıldı? (zorunlu)', style: 'min-width:240px', 'data-testid': 'plan-done-note' });
        const pics = createPhotoPicker({ required: !!p.requiresPhoto });
        return h('div', { class: 'item', 'data-testid': 'plan-done-form', style: ROW }, instructionBox(p.instruction), fld('Yapıldığı gün', d), fld('Not', n), pics.el,
            btn('plan-done-save', 'Yapıldı olarak kaydet', () => void run(async () => api.planDone(p.id, d.value, n.value.trim(), ...pics.args()), 'Bakım yapıldı olarak kaydedildi; sonraki tarih hesaplandı.'), 'okb'), btn('plan-cancel', 'Vazgeç', () => show(null)));
    }
    function row(p) {
        const s = PLAN_STATE_TR[p.state] ?? [p.state, ''];
        return h('div', {},
            h('div', { class: 'item', 'data-testid': 'plan-row', 'data-state': p.state, style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' },
                h('b', {}, p.machineCode), h('span', { class: 'grow' }, p.title), h('span', { class: `pill ${s[1]}`, 'data-testid': 'plan-state' }, s[0]),
                h('span', { 'data-testid': 'plan-due' }, p.state === 'PASSIVE' ? dueText(p) : `${dateTr(p.nextDue)} · ${dueText(p)}`),
                h('span', { class: 'mut', style: 'font-size:12px' }, `${p.intervalDays} günde bir · son: ${dateTr(p.lastDone)}`),
                cal.canEdit && p.active ? btn('plan-done', 'Yapıldı', () => show({ kind: 'done', id: p.id }), 'okb') : null,
                cal.canEdit ? btn('plan-edit', 'Düzenle', () => show({ kind: 'edit', id: p.id })) : null, p.lastDone && api.planHistory ? createPlanHistory({ api, planId: p.id }) : null),
            open?.id === p.id ? (open.kind === 'done' ? doneForm(p) : planForm(p)) : null);
    }
    function planBody() {
        if (!cal) return h('div', { class: 'empty' }, 'Yükleniyor…');
        if (cal.error) return h('div', { class: 'banner error', 'data-testid': 'plan-error' }, cal.error);
        const plans = cal.plans ?? [], act = plans.filter((p) => p.active), off = plans.length - act.length, al = planAlert(plans);
        return h('div', {},
            al ? h('div', { class: `banner ${al.tone === 'bad' ? 'error' : 'info'}`, 'data-testid': 'plan-alert' }, al.text) : null,
            ...(showPassive ? plans : act).map(row),
            act.length ? null : h('div', { class: 'empty', 'data-testid': 'plan-empty' }, 'Tanımlı planlı bakım yok.'),
            h('div', { style: 'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap' },
                cal.canEdit && machines.length ? btn('plan-new', '＋ Planlı bakım ekle', () => show({ kind: 'new' }), 'primary') : null,
                off ? btn('plan-passive', showPassive ? 'Kapalı planları gizle' : `Kapalı planlar (${off})`, () => { showPassive = !showPassive; draw(); }) : null),
            open?.kind === 'new' ? planForm(null) : null);
    }
    function relRow(m) {
        return h('div', { class: 'item', 'data-testid': 'rel-row', style: 'display:flex;gap:14px;flex-wrap:wrap' }, h('b', {}, m.machineCode), h('span', {}, `Arıza: ${m.faults}${m.openNow ? ` (${m.openNow} açık)` : ''}`),
            h('span', { 'data-testid': 'rel-mttr' }, `Ortalama onarım (MTTR): ${metricText(m.mttrHours, m.verified, rel.minEvents)}`),
            h('span', { 'data-testid': 'rel-mtbf' }, `Arızalar arası (MTBF): ${metricText(m.mtbfHours, m.gaps, rel.minEvents)}`),
            m.repeats30d ? h('span', { class: 'pill warn', 'data-testid': 'rel-repeat' }, `30 gün içinde tekrar: ${m.repeats30d}`) : null);
    }
    function relBody() {
        if (!rel) return h('div', { class: 'empty' }, 'Yükleniyor…');
        if (rel.error) return h('div', { class: 'banner error', 'data-testid': 'rel-error' }, rel.error);
        if (!rel.machines?.length) return h('div', { class: 'empty', 'data-testid': 'rel-empty' }, 'Bu dönemde kayıtlı arıza yok; ortalama hesaplanamaz.');
        return h('div', {}, ...rel.machines.map(relRow));
    }
    function draw() {
        root.replaceChildren(
            h('div', { class: 'panel', 'data-testid': 'plan-panel' }, h('h2', {}, 'Planlı bakım takvimi'),
                h('div', { class: `banner ${msg?.kind ?? 'info'}`, 'data-testid': 'plan-msg', role: 'status', style: msg ? '' : 'display:none' }, msg?.text ?? ''), planBody()),
            h('div', { class: 'panel', 'data-testid': 'reliability-panel' }, h('h2', {}, 'Arıza ve onarım süreleri'),
                h('div', { style: 'display:flex;gap:6px;margin-bottom:8px' }, ...[[90, '90 gün'], [365, '1 yıl'], [1095, '3 yıl']].map(([d, l]) => btn(`rel-${d}`, l, () => { days = d; void load(); }, d === days ? 'primary' : 'ghost'))),
                relBody(),
                h('div', { class: 'mut', style: 'font-size:12px;margin-top:8px' }, 'Yalnız yetkili testi geçmiş ve servise dönmüş arızalar sayılır. Süreler takvim saatidir, makinenin çalışma saati değildir.')));
    }
    draw();
    void load();
    return root;
}
