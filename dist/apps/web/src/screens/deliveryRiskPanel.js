// KMI-017.04 — Termin riski paneli (sipariş kalemi). Yalnız OKUR; hesap deliveryRisk.js / deliveryForecast.js'te. Eksik veri uydurulmaz: adıyla ve çözüm yoluyla gösterilir.
import { h } from '../../../../packages/ui/src/h.js';
import { buildDeliveryRisk, capacityFromPlan, scenarios, advisor } from '../../../../packages/domain/src/deliveryRisk.js';
import { reasonText } from '../../../../packages/domain/src/orderToShip.js';
import { errorText } from '../errorText.js';
const CHIP = { DONE: 'chip', OK: 'chip', TIGHT: 'chip warn', LATE: 'chip bad', UNKNOWN_INPUT: 'chip warn', NO_DUE: 'chip warn' };
const todayIso = () => new Date().toISOString().slice(0, 10);
const n = (x) => (x === null || x === undefined ? '—' : String(Math.round(Number(x) * 10) / 10));
export function drawDeliveryRisk(item, api, today = todayIso()) {
    const body = h('div', { 'data-testid': 'dr-body' });
    let loaded = false;
    const load = async () => {
        body.replaceChildren(h('div', { class: 'mut' }, 'Yükleniyor…'));
        try {
            const wos = item.workOrders ?? [];
            const readiness = new Map(), unreadable = [];
            for (const w of wos) { try { const r = await api.readiness?.(w.id); readiness.set(w.id, Array.isArray(r) ? r : (r?.rows ?? [])); } catch { unreadable.push('readiness'); } }
            const f = (await api.chainFacts?.(wos.map((w) => w.id))) ?? { unreadable: ['work_order_operations'] };
            const cf = (await api.capacityFacts?.(wos.map((w) => w.id))) ?? { slices: [], shifts: [], unreadable: ['shift_definitions'] };
            const capacity = capacityFromPlan(cf.slices, cf.shifts);
            const r = buildDeliveryRisk({ today, item, wos, ops: f.ops ?? [], holds: f.holds ?? [], ncrs: f.ncrs ?? [], readiness, capacity, holidays: [], reasonText });
            const blind = [...unreadable, ...(f.unreadable ?? []), ...(cf.unreadable ?? [])];
            if (blind.length) r.notes.push(`Okunamayan kaynak: ${[...new Set(blind)].join(', ')} — sonuç eksik veriyle verildi.`);
            const ob = r.obligation;
            const sc = scenarios(r, cf.shifts), adv = advisor(r, sc);
            body.replaceChildren(...[
                h('div', { class: r.state === 'LATE' ? 'banner bad' : r.state === 'OK' || r.state === 'DONE' ? 'banner' : 'banner warn', style: 'margin:6px 0', 'data-testid': 'dr-summary', 'data-state': r.state }, h('span', { class: CHIP[r.state] }, r.label), ' ', r.reason),
                h('div', { class: 'mut', 'data-testid': 'dr-facts' }, `Termin: ${item.dueDate ?? '—'} · kalan sevk yükümlülüğü: ${n(ob.remaining)} · üretilecek: ${n(ob.toProduce)} · stokta bekleyen: ${n(ob.inStock)} · kalan süre: ${r.minutes === null ? '—' : n(r.minutes) + ' dk'} · günlük kapasite: ${capacity.dailyMinutes ? capacity.dailyMinutes + ' dk (' + capacity.shifts.join('+') + ')' : '—'} · ETA: ${r.eta ?? '—'} · pay: ${r.slackDays === null ? '—' : r.slackDays + ' gün'}`),
                r.lowerBoundMinutes ? h('div', { class: 'mut', 'data-testid': 'dr-lower' }, `Kayıtlı süreli operasyonlar için EN AZ ${n(r.lowerBoundMinutes)} dk (${n(r.lowerBoundMinutes / 60)} saat) iş var${r.lowerBoundEta ? '; en erken bitiş ' + r.lowerBoundEta : ''}. Süresi eksik operasyonlar eklenince bu süre yalnız artar.`) : null,
                r.fixes.length ? h('div', { 'data-testid': 'dr-missing', style: 'margin-top:6px' }, h('b', {}, 'Eksik veri ve çözüm yolu'), ...r.fixes.map((x) => h('div', { class: 'mut' }, `• ${x.missing} → ${x.fix}`))) : null,
                r.causes.length ? h('div', { 'data-testid': 'dr-causes', style: 'margin-top:6px' }, h('b', {}, 'Gecikme / risk nedenleri'), ...r.causes.map((x) => h('div', { class: 'mut', 'data-cause': x.key }, `• ${x.text} → ${x.fix}`))) : null,
                h('div', { 'data-testid': 'dr-scenarios', style: 'margin-top:6px' }, h('b', {}, 'Senaryolar'), sc.reason ? h('div', { class: 'mut' }, sc.reason) : null, ...sc.list.map((x) => h('div', { class: 'mut', 'data-scenario': x.label }, `• ${x.label}: ${x.eta ? `ETA ${x.eta} · pay ${x.slackDays === null ? '—' : x.slackDays + ' gün'} · ${x.state}` : ''} ${x.note ?? ''}`))),
                adv.length ? h('div', { 'data-testid': 'dr-advisor', style: 'margin-top:6px' }, h('b', {}, 'Gecikme danışmanı (kural tabanlı, kaynak kanıtlı; kendiliğinden uygulanmaz)'), ...adv.map((a) => h('div', { class: 'mut' }, `• ${a.text} [kanıt: ${a.evidence}]${a.needsManager ? ' — yönetici kararı gerekir' : ''}`))) : null,
                r.state === 'LATE' && r.eta ? h('div', { class: 'mut', 'data-testid': 'dr-dynamic', style: 'margin-top:6px' }, `Dinamik termin önerisi: ${r.eta} (kayıtlı süre ve plan ile hesaplanan ETA; uygulamak için aşağıdaki kalem formundan gerekçeyle termin değiştirilir).`) : null,
                ['LATE', 'TIGHT', 'UNKNOWN_INPUT'].includes(r.state) && wos.length ? h('div', { 'data-testid': 'dr-actions', style: 'margin-top:6px' }, ...wos.map((w) => h('a', { href: `#/gorevler?kaynak=WORK_ORDER&id=${w.id}`, class: 'woc-link', style: 'margin-right:12px' }, `İş emri ${String(w.id).slice(0, 8)} için görev ata →`))) : null,
                ...r.notes.map((t) => h('div', { class: 'mut', style: 'margin-top:4px' }, t)),
                h('div', { class: 'mut', style: 'margin-top:6px' }, 'Bu panel yalnız okur. Süre veya kapasite eksikse ETA üretilmez; sayılar tahmin değil, kayıtlı operasyon süreleri × kalan adet ve planlı vardiya dakikalarıdır.')].filter(Boolean));
        }
        catch (e) { body.replaceChildren(h('div', { class: 'banner bad' }, errorText(e))); }
    };
    const det = h('details', { 'data-testid': 'dr-panel', style: 'margin-top:8px' }, h('summary', { style: 'cursor:pointer;font-weight:700' }, 'Termin riski ve gecikme nedenleri'), body);
    det.addEventListener('toggle', () => { if (det.open && !loaded) { loaded = true; void load(); } });
    return det;
}
/** 017.01 — Komuta Merkezi: tüm açık kalemler için termin riski listesi (isteğe bağlı yüklenir; yalnız okur). */
import { scanRisks } from '../../../../packages/domain/src/deliveryRisk.js';
export function drawRiskScan(api, openOrder, today = todayIso()) {
    const body = h('div', { 'data-testid': 'rs-body' });
    let loaded = false;
    const load = async () => {
        body.replaceChildren(h('div', { class: 'mut' }, 'Taranıyor…'));
        try {
            const f = await api.riskScanFacts();
            const list = scanRisks({ today, orders: f.orders, items: f.items, wos: f.wos, ops: f.ops, slices: f.slices, shifts: f.shifts, holds: f.holds, ncrs: f.ncrs });
            const cnt = (st) => list.filter((x) => x.state === st).length;
            const show = list.filter((x) => ['LATE', 'TIGHT', 'UNKNOWN_INPUT', 'NO_DUE'].includes(x.state));
            body.replaceChildren(...[
                h('div', { class: 'mut', 'data-testid': 'rs-counts' }, `Açık kalem: ${list.length} · gecikme: ${cnt('LATE')} · sıkışık: ${cnt('TIGHT')} · hesaplanamıyor (eksik veri): ${cnt('UNKNOWN_INPUT')} · termin yok: ${cnt('NO_DUE')} · uygun: ${cnt('OK')}`),
                ...(f.unreadable?.length ? [h('div', { class: 'banner warn' }, `Okunamayan kaynak: ${f.unreadable.join(', ')} — sonuçlar eksik veriyle verildi.`)] : []),
                ...show.slice(0, 60).map((x) => h('div', { class: 'card', 'data-testid': 'rs-row', 'data-state': x.state, style: 'margin:6px 0;padding:8px' }, h('span', { class: CHIP[x.state] }, x.label), ` ${x.customerPo ?? 'PO yok'} · termin ${x.dueDate ?? '—'} · ${x.reason}`, x.missing.length ? h('div', { class: 'mut' }, `Eksik: ${x.missing.join('; ')}`) : null, x.causes.length ? h('div', { class: 'mut' }, `Neden: ${x.causes.join('; ')}`) : null, h('button', { type: 'button', class: 'ghost', onClick: () => openOrder(x.orderId) }, 'Siparişi aç'))),
                show.length > 60 ? h('div', { class: 'mut' }, `İlk 60 kalem gösterildi (${show.length}).`) : null,
                h('div', { class: 'mut' }, 'Tarama hazırlık RPC’sini çağırmaz; ayrıntı ve senaryolar kalem içindeki “Termin riski” panelindedir.')].filter(Boolean));
        }
        catch (e) { body.replaceChildren(h('div', { class: 'banner bad' }, errorText(e))); }
    };
    const det = h('details', { 'data-testid': 'rs-panel', class: 'card', style: 'margin-top:8px' }, h('summary', { style: 'cursor:pointer;font-weight:700' }, 'Termin riski taraması (açık kalemler)'), body);
    det.addEventListener('toggle', () => { if (det.open && !loaded) { loaded = true; void load(); } });
    return det;
}
