// KMI r52 · Bakım raporları: geçen hafta ve geçen ay. Raporu sunucu üretir ve değiştirilemez kayıt olarak saklar (Raporlar ekranıyla aynı arşiv). Para hesabı yoktur.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { pill } from './ds.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { dateTr } from '../../../packages/domain/src/maintenancePlan.js';
import { camelKey, reportToCsv } from '../../../packages/domain/src/reports.js';
import { stationHref } from '../../../packages/domain/src/stationLink.js';
export const REPORT_CODES = { MAINTENANCE_WEEKLY: 'Haftalık', MAINTENANCE_MONTHLY: 'Aylık' };
const n = (v) => String(Number(v)).replace('.', ',');
const iso = (d) => d.toISOString().slice(0, 10);
/** Raporun kapsadığı dönem, üretildiği güne göre (sunucudaki kuralla aynı): son tamamlanmış hafta ya da ay. */
export function periodOf(code, generatedAt) {
    const t = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date(generatedAt))}T00:00:00Z`), y = t.getUTCFullYear(), m = t.getUTCMonth(), d = t.getUTCDate();
    if (code === 'MAINTENANCE_MONTHLY')
        return [iso(new Date(Date.UTC(y, m - 1, 1))), iso(new Date(Date.UTC(y, m, 0)))];
    const mon = d - ((t.getUTCDay() + 6) % 7);
    return [iso(new Date(Date.UTC(y, m, mon - 7))), iso(new Date(Date.UTC(y, m, mon - 1)))];
}
/** Sıfır ya da boş değer karta yazılmaz; makine adı ayrı gösterilir. */
export function reportFacts(columns, row) {
    return columns.filter((c) => c.key !== 'machine').map((c) => [c.label, row[camelKey(c.key)], c.key]).filter(([, v]) => Array.isArray(v) ? v.length : v !== null && v !== undefined && Number(v) !== 0).map(([l, v, k]) => [l, Array.isArray(v) ? v.join(', ') : n(v), k]);
}
const BAD = new Set(['critical', 'repeat_alarms', 'coolant_out', 'plans_late', 'plans_overdue_now', 'temporary_fixes', 'open_now']);
export function createMaintenanceReports({ api }) {
    const msg = h('div', { 'aria-live': 'polite' }), view = h('div', { 'data-testid': 'mr-view' }), list = h('div', { 'data-testid': 'mr-list' }, 'Okunuyor…');
    const type = h('select', { 'data-testid': 'mr-type', 'aria-label': 'Rapor türü', onChange: () => draw() }, h('option', { value: '' }, 'Hepsi'), ...Object.entries(REPORT_CODES).map(([k, t]) => h('option', { value: k }, t)));
    const from = h('input', { type: 'date', 'data-testid': 'mr-from', 'aria-label': 'Bu tarihten sonraki dönemler', onChange: () => draw() });
    let runs = [];
    const name = (r) => { const [a, b] = periodOf(r.reportCode, r.generatedAt); return `${REPORT_CODES[r.reportCode]} · ${dateTr(a)} – ${dateTr(b)}`; };
    const fail = (e) => { msg.className = 'banner error'; msg.textContent = errorText(e); };
    const act = (b, fn) => async () => {
        b.disabled = true;
        msg.className = '';
        msg.textContent = '';
        try {
            await fn();
        }
        catch (e) {
            fail(e);
        }
        b.disabled = false;
    };
    const button = (testid, cls, label, fn) => { const b = h('button', { type: 'button', class: cls, 'data-testid': testid }, label); b.addEventListener('click', act(b, fn)); return b; };
    async function load() {
        try {
            runs = await api.maintenanceRuns();
            draw();
        }
        catch (e) {
            list.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
        }
    }
    function draw() {
        const rows = runs.filter((r) => (!type.value || r.reportCode === type.value) && (!from.value || periodOf(r.reportCode, r.generatedAt)[1] >= from.value));
        list.replaceChildren(...(rows.length ? rows.map((r) => h('div', { 'data-testid': 'mr-run', style: 'border-top:1px solid #1e293b;padding:8px 0;display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, h('b', {}, name(r)), h('span', { class: 'mut' }, `${formatStamp(r.generatedAt)} · ${r.trigger === 'SCHEDULED' ? 'otomatik' : 'elle'}`), button('mr-open', 'ghost', 'Aç', async () => show(await api.run(r.id))))) : [h('div', { class: 'mut', 'data-testid': 'mr-none' }, runs.length ? 'Bu süzgece uyan rapor yok.' : 'Arşivde bakım raporu yok.')]));
    }
    function show(r) {
        const s = r.payload.summary ?? {}, c = r.payload.columns;
        const csv = h('a', { href: '#', 'data-testid': 'mr-csv', download: `${r.reportCode}-${s.from}.csv`, onClick: (e) => { e.currentTarget.href = URL.createObjectURL(new Blob([reportToCsv(c, r.payload.rows)], { type: 'text/csv;charset=utf-8' })); } }, 'Excel için indir (CSV)');
        view.replaceChildren(h('div', { 'data-testid': 'mr-report', style: 'border:1px solid #334155;border-radius:12px;padding:12px;margin:10px 0;display:grid;gap:8px' }, h('b', { style: 'font-size:16px;color:#fff' }, `${REPORT_CODES[r.reportCode] ?? r.reportCode} bakım raporu · ${dateTr(s.from)} – ${dateTr(s.to)}`),
            h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, pill(`${n(s.faults ?? 0)} arıza`), pill(`${n(s.faultHours ?? 0)} saat arıza duruşu`), pill(`${n(s.plansDone ?? 0)} rutin bakım yapıldı`), s.powerCycles ? pill(`${n(s.powerCycles)} kapat-aç · ${n(s.powerCycleMinutes ?? 0)} dk`) : null, s.openNow ? pill(`${n(s.openNow)} açık kayıt`, 'warn') : null, s.plansOverdueNow ? pill(`${n(s.plansOverdueNow)} geciken bakım`, 'bad') : null, s.lowSparesNow ? pill(`${n(s.lowSparesNow)} parça asgari altında`, 'warn') : null),
            r.payload.rows.length ? null : h('div', { class: 'mut' }, 'Bu dönemde bakım kaydı yok.'),
            ...r.payload.rows.map((x) => h('div', { 'data-testid': 'mr-machine', style: 'border-top:1px solid #1e293b;padding-top:8px;display:grid;gap:6px' }, h('a', { href: stationHref(x.machine), style: 'color:#67e8f9;font-weight:700' }, `Tezgâh ${x.machine}`), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, ...reportFacts(c, x).map(([l, v, k]) => pill(`${l}: ${v}`, BAD.has(k) ? 'warn' : ''))))),
            h('div', { class: 'mut' }, `Üretim: ${formatStamp(r.generatedAt)}. Açık kayıt, geciken bakım ve asgari altı sayıları bu andaki durumdur. ${r.payload.scope?.note ?? ''}`), h('div', { style: 'display:flex;gap:12px;align-items:center' }, csv, h('button', { type: 'button', class: 'ghost', onClick: () => view.replaceChildren() }, 'Kapat'))));
        view.scrollIntoView?.({ block: 'nearest' });
    }
    const make = (testid, code, label) => button(testid, 'primary', label, async () => { show(await api.generate(code, {})); await load(); });
    const box = h('div', {}, h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, make('mr-week', 'MAINTENANCE_WEEKLY', 'Geçen haftanın raporu'), make('mr-month', 'MAINTENANCE_MONTHLY', 'Geçen ayın raporu')), msg, view, h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0' }, h('b', {}, 'Arşiv'), type, h('label', { class: 'mut' }, 'Şu tarihten sonra: ', from)), list);
    const el = h('details', { class: 'panel', 'data-testid': 'mr' }, h('summary', { style: 'cursor:pointer;min-height:36px;font-weight:700;font-size:16px' }, 'Bakım raporları ve arşiv'), box);
    let done = false;
    el.addEventListener('toggle', () => { if (el.open && !done) {
        done = true;
        void load();
    } });
    return el;
}
