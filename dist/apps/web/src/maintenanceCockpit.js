// KMI r53 · MASTER 047 Bakım özeti: arıza, açık iş, gecikme ve stok riski üstte tek sırada; her kutu kendi bölümünü açar (sayfa uzamaz).
// Sayılar bölümlerin kendi okumasından gelir: ikinci sorgu yok. Okunamayan sayı "?" görünür, sıfır yazılmaz.
import { h } from '../../../packages/ui/src/h.js';
import { coolantNotes } from './routineCare.js';
import { jobFacts } from './machineJobs.js';
import { groupFacts } from './groupFaults.js';
export const TAB_KEYS = ['makineler', 'gruptan', 'isler', 'kayitlar', 'plan', 'bor', 'depo', 'rapor'];
const EXTRA = ['ariza', 'disarida']; // kutusu olmayan bölüm: menüden ve üstteki düğmeden açılır
const TITLE = { makineler: 'Tezgâhlar', gruptan: 'Gruptan gelen', isler: 'Yapılacak işler', kayitlar: 'Bakım kayıtları', plan: 'Planlı bakım', bor: 'Bor yağı', depo: 'Bakım deposu', rapor: 'Raporlar' };
const RANK = { DOWN: 0, MAINTENANCE: 1, HOLD: 2 };
/** Sorunlu tezgâh üstte; kalanlar koda göre. */
export const machineOrder = (ms) => [...ms].sort((a, b) => (RANK[a.status] ?? 3) - (RANK[b.status] ?? 3) || a.code.localeCompare(b.code, 'tr', { numeric: true }));
export function elapsedText(fromIso, now = Date.now()) {
    const m = Math.max(0, Math.floor((now - Date.parse(fromIso)) / 60000));
    return m < 60 ? `${m} dk` : m < 2880 ? `${Math.floor(m / 60)} saat` : `${Math.floor(m / 1440)} gün`;
}
/** Kutu metinleri: [sayı, açıklama, ton]. */
export function machineFacts(machines) {
    const off = machines.filter((m) => m.status !== 'UP'), down = off.filter((m) => m.status === 'DOWN').length;
    return [off.length, off.length ? `duran · ${machines.length} tezgâh` : `duran yok · ${machines.length} tezgâh`, down ? 'bad' : off.length ? 'warn' : 'ok'];
}
export function ticketFacts(tickets, now = Date.now()) {
    const open = tickets.filter((t) => t.status !== 'CLOSED' && t.status !== 'RETURNED_TO_SERVICE');
    if (!open.length) return [0, 'açık iş yok', 'ok'];
    const crit = open.filter((t) => t.severity === 'CRITICAL' || t.severity === 'HIGH').length, test = open.filter((t) => t.status === 'TEST_PENDING').length;
    const old = open.reduce((a, t) => (t.createdAt < a ? t.createdAt : a), open[0].createdAt);
    return [open.length, ['açık', crit ? `${crit} önemli` : null, test ? `${test} test bekliyor` : null, `en eski ${elapsedText(old, now)}`].filter(Boolean).join(' · '), crit ? 'bad' : 'warn'];
}
export function planFacts(plans) {
    const act = plans.filter((p) => p.active), late = act.filter((p) => p.state === 'OVERDUE').length, soon = act.filter((p) => p.state === 'DUE_SOON').length;
    return !act.length ? [0, 'plan tanımlı değil', ''] : late ? [late, `gecikti${soon ? ` · ${soon} yaklaşıyor` : ''}`, 'bad'] : soon ? [soon, 'yaklaşıyor', 'warn'] : [0, `geciken yok · ${act.length} plan`, 'ok'];
}
export function coolantFacts(rows) {
    const bad = rows.filter((r) => coolantNotes(r).some(([, t]) => t !== 'ok')).length;
    return !rows.length ? [0, 'ölçüm yok', ''] : bad ? [bad, 'tezgâhta uyarı', 'warn'] : [0, 'uyarı yok', 'ok'];
}
export const spareFacts = (r) => (r.criticalMissing?.length ? [r.criticalMissing.length, 'kritik yedek yok', 'bad'] : r.lowTotal ? [r.lowTotal, 'parça azaldı', 'warn'] : !r.total && !r.rows?.length ? [0, 'azalan parça yok', ''] : [0, 'azalan parça yok', 'ok']);
const keyFromHash = () => { const k = new URLSearchParams((window.location.hash ?? '').split('?')[1] ?? '').get('b'); return TAB_KEYS.includes(k) || EXTRA.includes(k) ? k : 'makineler'; };
export function createMaintenanceTabs({ deps, machines, tickets, panels, onTab }) {
    const chips = {}, bodies = {};
    const set = (k, f) => { const c = chips[k]; if (!c) return; if (f === undefined) { if (!c.el.hidden) { c.el.hidden = true; bar.style.setProperty('--mk-n', String(keys.length - 1)); } return; } c.num.textContent = f === null ? '?' : String(f[0]); c.sub.textContent = f === null ? 'okunamadı' : f[1]; c.el.dataset.tone = f === null ? '' : f[2]; };
    /** Aynı API; yalnız cevabı görünce kutunun sayısını da tazeler. */
    const spy = (api, method, k, facts) => !api?.[method] ? api : Object.assign(Object.create(api), { [method]: async (...a) => { try { const v = await api[method](...a); set(k, facts(v)); return v; } catch (e) { set(k, null); throw e; } } });
    const api = spy(spy(deps.api, 'calendar', 'plan', (c) => planFacts(c?.plans ?? [])), 'coolantStatus', 'bor', (c) => coolantFacts(c?.rows ?? []));
    const spares = spy(deps.spares, 'spares', 'depo', spareFacts);
    const jobs = spy(deps.jobs, 'jobs', 'isler', jobFacts);
    const group = spy(deps.group, 'overview', 'gruptan', groupFacts);
    const keys = TAB_KEYS.filter((k) => panels[k]), bodyKeys = [...keys, ...EXTRA.filter((k) => panels[k])];
    const show = (k, write) => {
        for (const x of bodyKeys) { bodies[x].hidden = x !== k; chips[x]?.el.setAttribute('aria-selected', String(x === k)); }
        if (write) { window.history.replaceState(null, '', k === 'makineler' ? '#/bakim' : `#/bakim?b=${k}`); onTab?.(k); window.dispatchEvent(new window.Event('kmi:view')); }
    };
    const bar = h('div', { class: 'mk', style: `--mk-n:${keys.length}`, role: 'tablist', 'aria-label': 'Bakım bölümleri', 'data-testid': 'maintenance-tabs' });
    for (const k of keys) {
        const num = h('b', { 'data-testid': 'mk-num' }, k === 'rapor' ? '' : '…'), sub = h('small', { 'data-testid': 'mk-sub' }, k === 'rapor' ? 'hafta · ay · arşiv' : 'okunuyor');
        const el = h('button', { type: 'button', role: 'tab', class: 'mk-c', 'data-testid': `mk-${k}`, onClick: () => show(k, true) }, h('span', {}, TITLE[k]), num, sub);
        chips[k] = { el, num, sub };
        bar.append(el);
    }
    set('makineler', machineFacts(machines));
    set('kayitlar', ticketFacts(tickets));
    for (const k of bodyKeys) bodies[k] = h('div', { role: 'tabpanel', 'data-testid': `mk-body-${k}` }, panels[k](api, spares, jobs, group));
    const first = keyFromHash();
    show(bodyKeys.includes(first) ? first : 'makineler', false);
    return h('div', {}, bar, ...bodyKeys.map((k) => bodies[k]));
}
export const MACHINE_TABLE_CSS = `.kd [hidden]{display:none!important}.kd .mt-h{margin-bottom:6px}.kd .mt-h h1{margin:0}
.kd .mk{display:grid;grid-template-columns:repeat(var(--mk-n,7),minmax(0,1fr));gap:8px;margin:8px 0}
.kd button.mk-c{display:grid;grid-template-columns:1fr auto;gap:0 6px;text-align:left;justify-content:stretch;align-items:center;padding:7px 10px;background:#0f172a;border:1px solid #334155;border-left:4px solid #475569;color:#e2e8f0;min-height:54px;align-content:center}
.kd .mk-c span{font-size:13px;min-width:0;overflow-wrap:anywhere}.kd .mk-c b{font-size:20px;line-height:1.1}.kd .mk-c small{grid-column:1/-1;font-weight:500;color:#94a3b8;font-size:11.5px}
.kd .mk-c[data-tone=bad]{border-left-color:#ef4444}.kd .mk-c[data-tone=bad] b{color:#fca5a5}.kd .mk-c[data-tone=warn]{border-left-color:#f59e0b}.kd .mk-c[data-tone=warn] b{color:#fcd34d}.kd .mk-c[data-tone=ok]{border-left-color:#22c55e}
.kd button.mk-c[aria-selected=true]{background:#1e3a8a;border-top-color:#60a5fa;border-right-color:#60a5fa;border-bottom-color:#60a5fa}.kd .mk-c[aria-selected=true] small{color:#dbeafe}
.kd .mt-p{padding:6px 10px}
.kd .mrow{display:grid;grid-template-columns:minmax(170px,1.6fr) minmax(130px,1fr) minmax(90px,1fr) 100px 130px auto 124px;gap:0 12px;align-items:center;border-top:1px solid #1e293b;border-left:4px solid #16a34a;padding:2px 0 2px 10px;font-size:13px}
.kd .mrow:first-child{border-top:0}.kd .mrow.down{border-left-color:#dc2626}.kd .mrow.maint{border-left-color:#3b82f6}.kd .mrow.hold{border-left-color:#d97706}.kd .mrow>div{min-width:0}
.kd .mt-c{display:flex;gap:8px;align-items:baseline}.kd .mt-n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.kd .mt-s{display:flex;gap:4px;flex-wrap:wrap}.kd .mt-hot{color:#fca5a5;font-weight:700}
.kd .mt-k{display:flex;gap:12px;white-space:nowrap}.kd a.mt-l{color:#67e8f9;font-weight:700;text-decoration:none;display:inline-flex;align-items:center;min-height:30px}
.kd .mt-a button{width:100%;min-height:30px;padding:2px 8px}.kd .mt-f{display:none;grid-column:1/-1;gap:8px;flex-wrap:wrap;align-items:center;padding:8px 0}.kd .mrow.open{background:#0b1220}.kd .mrow.open .mt-f{display:flex}.kd .mt-f input{flex:1 1 240px}
.kd details.more>summary{cursor:pointer;list-style:none;min-height:36px;display:inline-flex;align-items:center;padding:0 12px;border-radius:10px;background:#1e293b;color:#e2e8f0;font-size:13px;font-weight:700}.kd details.more>summary::-webkit-details-marker{display:none}.kd .acts-more{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
@media(max-width:1100px){.kd .mrow{grid-template-columns:minmax(120px,1.4fr) minmax(120px,1fr) 100px auto 124px}.kd .mrow:not(.open) .mt-x:not(.mt-k){display:none}.kd .mt-a button,.kd a.mt-l{min-height:40px}}
.kd .mt-w{white-space:pre}.kd a.mt-j{font-size:11px;font-weight:800;color:#dbeafe;background:#1e3a8a;border-radius:99px;padding:3px 8px;text-decoration:none;white-space:nowrap;margin-left:4px}.kd a.mt-j[data-tone=bad]{background:#7f1d1d;color:#fecaca}
.kd .af{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:8px}.kd .af a{display:grid;align-content:center;min-height:60px;padding:6px 8px;border-radius:10px;border:1px solid #334155;border-left:4px solid #16a34a;background:#0f172a;color:#fff;text-decoration:none;font-weight:800;overflow-wrap:anywhere;min-width:0}.kd .af a[data-off=true]{border-left-color:#dc2626}.kd .af small{font-weight:500;font-size:11px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:760px){.kd .head.mt-h .btn.mt-lb{display:none}.kd .mk{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.kd button.mk-c{padding:5px 7px;min-height:56px;align-content:center}.kd button.mk-c{grid-template-columns:auto minmax(0,1fr)}.kd .mk-c span{font-size:12px;grid-column:1/-1;overflow-wrap:normal}.kd .mk-c b{font-size:18px}.kd .mk-c small{grid-column:auto}.kd .mk-c b:empty{display:none}.kd .mk-c b:empty+small{grid-column:1/-1}.kd .mk-c small{font-size:11px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.kd .mt{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.kd .mt-p{padding:6px}.kd .mt .empty{grid-column:1/-1}
.kd .mrow,.kd .mrow:first-child{grid-template-columns:minmax(0,1fr) auto;gap:0 6px;border-top:1px solid #1e293b;border-right:1px solid #1e293b;border-bottom:1px solid #1e293b;border-radius:8px;padding:3px 4px 3px 7px;min-height:48px}
.kd .mrow>div{grid-column:1/-1}.kd .mrow>.mt-c{grid-column:1;display:block;line-height:1.2}.kd .mt-c b{overflow-wrap:anywhere}.kd .mt-n{display:block;font-size:11px}.kd .mrow>.mt-a{grid-column:2;grid-row:1}
.kd .mrow:not(.open) .mt-up,.kd .mrow:not(.open) .mt-x,.kd .mrow:not(.open) .mt-o:not(:has(.mt-hot)),.kd .mrow:not(.open) .mt-w{display:none}.kd .mrow.open{grid-column:1/-1}.kd .mt-a button{min-height:40px;font-size:13px;padding:2px 10px;max-width:84px}.kd .mrow.open .mt-a button{max-width:none}.kd .mt-f{padding:4px 0}}`;
