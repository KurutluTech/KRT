// KMI r52 · Tezgâhın bütün olayları tek çizelgede (arıza, bakım, bor yağı, parça, fotoğraf, durum). Yalnız var olan kayıtları dizer; yeni kayıt tutmaz.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { dateTr } from '../../../packages/domain/src/maintenancePlan.js';
import { KIND_TR, MACHINE_TR, SEV_TR } from './maintenanceText.js';
import { passportHref } from './passport/registry.js';
export const TIMELINE_GROUPS = [[null, 'Hepsi'], ['FAULT', 'Arıza'], ['PLAN', 'Rutin bakım'], ['COOLANT', 'Bor yağı'], ['PART', 'Parça'], ['PHOTO', 'Fotoğraf'], ['STATE', 'Durum']];
const TONE = { FAULT: '#f87171', PLAN: '#4ade80', COOLANT: '#38bdf8', PART: '#fbbf24', PHOTO: '#c084fc', STATE: '#94a3b8' };
const PHASE_TR = { BEFORE: 'önce', DURING: 'sırasında', AFTER: 'sonra' };
const n = (v) => String(Number(v)).replace('.', ',');
/** Olayın tek satırlık başlığı. Bilinmeyen kod gizlenmez, olduğu gibi yazılır. */
export function eventTitle(e) {
    const x = e.x ?? {}, part = () => `${n(x.qty)} ${x.unit} ${x.name}${x.partNo ? ` (${x.partNo})` : ''}`;
    switch (e.code) {
        case 'OPENED': return `${KIND_TR[x.kind] ?? x.kind} kaydı açıldı · önem: ${(SEV_TR[x.severity] ?? [x.severity])[0]}`;
        case 'TEST_PASS': return 'Test geçti';
        case 'TEST_FAIL': return 'Test kaldı';
        case 'RETURNED': return 'Üretime döndü';
        case 'NOTE': return `Çözüm notu${x.alarm ? ` · Alarm ${x.alarm}` : ''}${x.fixKind === 'TEMPORARY' ? ' · geçici çözüm' : x.fixKind === 'PERMANENT' ? ' · kalıcı çözüm' : ''}`;
        case 'PLAN_DONE': return `${x.title} yapıldı (${dateTr(x.doneOn)}${x.late ? ', gecikmeli' : ''})`;
        case 'COOLANT': return `Bor yağı: Brix ${n(x.brix)}${x.ph != null ? ` · pH ${n(x.ph)}` : ''}${x.refill != null ? ` · +${n(x.refill)} L` : ''}`;
        case 'PART_OUT': return `Parça kullanıldı: ${part()}`;
        case 'PART_VOID': return `Parça kaydı geri alındı: ${part()}`;
        case 'PART_IN': return `Parça depoya girdi: ${part()}`;
        case 'PHOTO': return `Fotoğraf eklendi (${PHASE_TR[x.phase] ?? x.phase})`;
        case 'STATE': return `Durum: ${(MACHINE_TR[x.from] ?? [x.from])[0]} → ${(MACHINE_TR[x.to] ?? [x.to])[0]}${x.void ? ' · yanlış girildi, sayılmıyor' : ''}`;
        case 'VOIDED': return 'Yanlış kayıt olarak kapatıldı';
        case 'STOP_FIXED': return `Yanlış girilen duruş düzeltildi · ${n(x.minutes)} dk çıkarıldı`;
        case 'POWER_CYCLE': return `Kapat-aç ile düzeldi${x.alarm ? ` · Alarm ${x.alarm}` : ''} · ${Number(x.minutes) < 1 ? '1 dakikadan kısa' : `${n(x.minutes)} dk`} duruş${x.repeat ? ' · 7 gün içinde tekrar' : ''}`;
        case 'POWER_CYCLE_FAILED': return `Kapat-aç denendi, düzelmedi${x.alarm ? ` · Alarm ${x.alarm}` : ''}`;
        default: return e.code;
    }
}
export function createMachineTimeline({ api, machineId }) {
    let group = null, next = null, seq = 0, day = '';
    const chips = h('div', { role: 'group', 'aria-label': 'Olay türü', style: 'display:flex;flex-wrap:wrap;gap:6px' }), out = h('div', { 'data-testid': 'tl-list', 'aria-live': 'polite' }), more = h('button', { type: 'button', class: 'ghost', hidden: 'hidden', style: 'display:none', 'data-testid': 'tl-more', onClick: () => void load(false) }, 'Daha eski olaylar');
    const drawChips = () => chips.replaceChildren(...TIMELINE_GROUPS.map(([k, t]) => h('button', { type: 'button', class: group === k ? 'primary' : 'ghost', 'data-testid': 'tl-group', 'data-code': k ?? 'ALL', 'aria-pressed': String(group === k), onClick: () => { group = k; drawChips(); void load(true); } }, t)));
    function row(e) {
        const stamp = formatStamp(e.at), d = stamp.slice(0, 10), head = d !== day ? h('div', { style: 'font-weight:700;color:#fff;padding-top:10px' }, d) : null;
        day = d;
        return [head, h('div', { 'data-testid': 'tl-row', 'data-code': e.code, style: `border-left:3px solid ${TONE[e.group] ?? '#94a3b8'};padding:4px 0 4px 10px;margin:6px 0;display:grid;gap:2px;font-size:14px;overflow-wrap:anywhere` }, h('div', {}, h('b', {}, eventTitle(e))), e.code !== 'STATE' && e.text ? h('div', { style: 'color:#cbd5e1' }, e.text) : null,
                h('div', { class: 'mut' }, [stamp.slice(10).replace(/^[\s·]+/, ''), e.by].filter(Boolean).join(' · '), e.ticketId ? ' · ' : '', e.ticketId ? h('a', { href: passportHref('MAINTENANCE_TICKET', e.ticketId) }, 'Kayıt →') : null))].filter(Boolean);
    }
    async function load(reset) {
        const my = ++seq;
        more.disabled = true;
        try {
            const r = await api.machineTimeline(machineId, group, reset ? null : next);
            if (my !== seq)
                return;
            if (reset) {
                day = '';
                out.replaceChildren();
            }
            out.append(...r.rows.flatMap(row));
            if (!out.childElementCount)
                out.append(h('div', { class: 'mut', 'data-testid': 'tl-none' }, 'Bu türde kayıt yok.'));
            next = r.next;
            more.hidden = !next;
            more.style.display = next ? '' : 'none'; // düğme stili [hidden] kuralını ezer
        }
        catch (e) {
            if (my === seq)
                (reset ? out.replaceChildren.bind(out) : out.append.bind(out))(h('div', { class: 'banner error' }, errorText(e)));
        }
        more.disabled = false;
    }
    drawChips();
    void load(true);
    return { el: h('div', { 'data-testid': 'tl', style: 'display:grid;gap:8px' }, chips, out, more), load };
}
