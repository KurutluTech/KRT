// KMI-017.04 — Termin riski paneli (sipariş kalemi). Yalnız OKUR; hesap deliveryRisk.js / deliveryForecast.js'te. Eksik veri uydurulmaz: adıyla ve çözüm yoluyla gösterilir.
import { h } from '../../../../packages/ui/src/h.js';
import { buildDeliveryRisk, capacityFromPlan, scenarios, advisor } from '../../../../packages/domain/src/deliveryRisk.js';
import { reasonText } from '../../../../packages/domain/src/orderToShip.js';
import { alertPayload, advicePayload, notifiable, ADVICE_STATE_TR } from '../../../../packages/domain/src/riskSync.js';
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
            // r27 017.05: risk değişimini kayda al (aynı risk tekrar bildirim/görev açmaz); yetkisiz kullanıcıda sessizce atlanır.
            let syncNote = null;
            if (api.riskSync && item.orderId && item.id) {
                try { const a = await api.riskSync(alertPayload({ orderId: item.orderId, itemId: item.id, state: r.state, causes: r.causes.map((c) => c.text), dueDate: item.dueDate, eta: r.eta, slackDays: r.slackDays, missing: (r.missing ?? []).map((m) => (typeof m === 'string' ? m : m.missing ?? String(m))) })); syncNote = notifiable(r.state) ? `Risk kaydı: ${a?.seenCount > 1 ? 'mevcut bildirim güncellendi' : 'bildirim açıldı'}${a?.taskId ? ' · yönetim görevi bağlı' : ''}.` : null; }
                catch (e) { syncNote = /FORBIDDEN|42501/.test(String(e?.message ?? e)) ? null : `Risk kaydı yazılamadı: ${errorText(e)}`; }
            }
            let advList = [];
            try { advList = (await api.adviceList?.(item.id)) ?? []; } catch { advList = []; }
            const advBox = h('div', { 'data-testid': 'dr-advice-records', style: 'margin-top:6px' });
            const drawAdvice = () => {
                const payload = advicePayload(item, r, sc, adv);
                const note = h('input', { placeholder: 'Karar notu (en az 3 karakter)', 'data-testid': 'dr-advice-note' });
                const act = (fn) => async () => { try { await fn(); await load(); } catch (e) { advBox.prepend(h('div', { class: 'banner bad' }, errorText(e))); } };
                advBox.replaceChildren(h('b', {}, 'Danışman kayıtları ve yönetici kararı'),
                    payload && api.adviceRecord ? h('div', {}, h('button', { type: 'button', class: 'ghost', 'data-testid': 'dr-advice-save', onClick: act(() => api.adviceRecord(payload)) }, 'Bu öneriyi kayda al'), h('span', { class: 'mut' }, payload.dataComplete ? ' (veri tam)' : ` (eksik veri: ETA kaydedilmez — ${payload.missing.join('; ')})`)) : null,
                    ...(advList.length ? advList.map((x) => h('div', { class: 'mut', 'data-testid': 'dr-advice-row', 'data-state': x.state }, `• ${String(x.createdAt).slice(0, 10)} · ${ADVICE_STATE_TR[x.state] ?? x.state} · ${x.proposedEta ? 'önerilen ETA ' + x.proposedEta : 'ETA yok'} · ${x.adviceText}${x.decisionNote ? ' — karar: ' + x.decisionNote : ''} `, x.state === 'PROPOSED' && api.adviceDecide ? [note, ...[['APPROVED', 'Onayla'], ['REJECTED', 'Reddet'], ['DEFERRED', 'Ertele']].map(([d, t]) => h('button', { type: 'button', class: 'ghost', onClick: act(() => api.adviceDecide(x.id, d, note.value)) }, t))] : null)) : [h('div', { class: 'mut' }, 'Kayıtlı öneri yok.')]),
                    h('div', { class: 'mut' }, 'Onay yalnız karar kaydıdır: termin, kapasite ve operasyon süreleri kendiliğinden DEĞİŞMEZ.'));
            };
            drawAdvice();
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
                syncNote ? h('div', { class: 'mut', 'data-testid': 'dr-sync' }, syncNote) : null,
                api.adviceList ? advBox : null,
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
            // r27 017.05: açık risk kayıtlarını eşitle (tekrarlayan bildirim/mükerrer görev sunucuda engellenir). Yetkisiz kullanıcıda atlanır.
            let syncText = null;
            if (api.riskSync) {
                let made = 0, kept = 0, fail = null;
                for (const x of list.filter((r) => notifiable(r.state)).slice(0, 60)) {
                    try { const a = await api.riskSync(alertPayload(x)); if (a?.seenCount > 1) kept++; else made++; }
                    catch (e) { if (!/FORBIDDEN|42501/.test(String(e?.message ?? e))) fail = errorText(e); break; }
                }
                try { const act = await api.activeAlerts?.(); const open = new Set(list.filter((r) => notifiable(r.state)).map((r) => r.itemId)); for (const al of act ?? []) if (!open.has(al.orderItemId)) { const row = list.find((r) => r.itemId === al.orderItemId); if (row) await api.riskSync(alertPayload(row)); } } catch { /* yetki yok veya okunamadı */ }
                syncText = fail ? `Risk kaydı hatası: ${fail}` : made + kept ? `Risk kayıtları: ${made} yeni/değişen, ${kept} değişmeden (tekrar bildirim açılmadı).` : null;
            }
            const cnt = (st) => list.filter((x) => x.state === st).length;
            const show = list.filter((x) => ['LATE', 'TIGHT', 'UNKNOWN_INPUT', 'NO_DUE'].includes(x.state));
            body.replaceChildren(...[
                syncText ? h('div', { class: 'mut', 'data-testid': 'rs-sync' }, syncText) : null,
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
