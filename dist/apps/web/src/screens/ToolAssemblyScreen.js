// KMI-022/024/025 — Holder · Takım Montajı · Preset. Karar ve yetki sunucudadır; ekran RPC çağırır ve sunucu hata metnini gösterir.
// Fiziksel hazır beyanı ancak preset ölçüsü kayıtlı ve toleranstaysa mümkündür; CAM takım ihtiyacı bu ekranda "hazır" sayılmaz.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { HOLDER_TYPE_TR, ASM_STATE_TR, PREP_STATE_TR, LEVEL_TR, LIFE_TR, presetVerdict, prepQueue, toolLife } from '../../../../packages/domain/src/toolPrep.js';
import { errorText } from '../errorText.js';
export async function renderToolAssemblyScreen(container, api, today = new Date().toISOString().slice(0, 10)) {
    mount(container, h('div', { class: 'card' }, 'Yükleniyor…'));
    const unreadable = [];
    const get = async (name, fn) => { try { return await fn(); } catch { unreadable.push(name); return []; } };
    const [holders, asms, presets, tools, ops, qrows, people] = await Promise.all([get('tool_holders', api.holders), get('tool_assemblies', api.assemblies), get('tool_presets', api.presets), get('tools', api.tools), get('work_order_operations', api.ops), get('tool_prep_queue', () => api.queue?.() ?? []), api.people ? api.people().catch(() => []) : []]);
    const toolBy = new Map(tools.map((t) => [t.id, t])), holderBy = new Map(holders.map((x) => [x.id, x]));
    const lastPreset = new Map(); for (const p of presets) if (!lastPreset.has(p.assemblyId)) lastPreset.set(p.assemblyId, p);
    const usedHolder = new Set(asms.map((a) => a.holderId)), usedTool = new Set(asms.map((a) => a.toolId));
    const redraw = () => renderToolAssemblyScreen(container, api, today);
    const queue = prepQueue(qrows, today);
    const msg = h('div', { class: 'mut', 'data-testid': 'ta-msg' });
    const run = (fn) => async () => { try { msg.className = 'mut'; msg.textContent = 'Kaydediliyor…'; await fn(); await redraw(); } catch (e) { msg.className = 'banner bad'; msg.textContent = errorText(e); } };
    const inp = (ph, tid, extra = {}) => h('input', { placeholder: ph, 'data-testid': tid, ...extra });
    const num = (el) => (el.value === '' ? null : Number(el.value));
    // Holder
    const hCode = inp('Kod (HLD-01)', 'ta-h-code'), hTaper = inp('Konik (BT40, HSK-A63)', 'ta-h-taper'), hBore = inp('Delik Ø mm', 'ta-h-bore', { type: 'number', step: '0.01' }), hGauge = inp('Gauge boy mm', 'ta-h-gauge', { type: 'number', step: '0.01' }), hRpm = inp('Maks devir', 'ta-h-rpm', { type: 'number' }), hLoc = inp('Konum', 'ta-h-loc');
    const hType = h('select', { 'data-testid': 'ta-h-type' }, ...Object.entries(HOLDER_TYPE_TR).map(([k, v]) => h('option', { value: k }, v)));
    // Montaj
    const aCode = inp('Montaj kodu (ASM-01)', 'ta-a-code');
    const aTool = h('select', { 'data-testid': 'ta-a-tool' }, h('option', { value: '' }, 'Takım (mevcut envanter)'), ...tools.filter((t) => !usedTool.has(t.id)).map((t) => h('option', { value: t.id }, `${t.code} · ${t.toolType}`)));
    const aHold = h('select', { 'data-testid': 'ta-a-holder' }, h('option', { value: '' }, 'Holder'), ...holders.filter((x) => x.status === 'AVAILABLE' && !usedHolder.has(x.id)).map((x) => h('option', { value: x.id }, `${x.code} · ${x.taper}`)));
    const aOut = inp('Çıkıntı mm', 'ta-a-out', { type: 'number', step: '0.01' }), aNom = inp('Nominal boy mm', 'ta-a-nom', { type: 'number', step: '0.001' }), aTol = inp('Tolerans ± mm', 'ta-a-tol', { type: 'number', step: '0.001' });
    const card = (a) => {
        const tl = toolBy.get(a.toolId), hd = holderBy.get(a.holderId), pr = lastPreset.get(a.id), v = presetVerdict(a, pr);
        const len = inp('Ölçülen boy mm', 'ta-p-len', { type: 'number', step: '0.001' }), dia = inp('Ø mm', 'ta-p-dia', { type: 'number', step: '0.001' }), run0 = inp('Runout µm', 'ta-p-run', { type: 'number', step: '0.1' }), ins = inp('Cihaz (örn. Nikken)', 'ta-p-ins'), why = inp('Söküm gerekçesi', 'ta-why');
        const opSel = h('select', { 'data-testid': 'ta-ready-op' }, h('option', { value: '' }, 'İş emri / operasyon (isteğe bağlı)'), ...ops.map((o) => h('option', { value: `${o.workOrderId}:${o.opNo}` }, `İE ${String(o.workOrderId).slice(0, 8)} · OP${o.opNo}`)));
        return h('div', { class: 'card', 'data-testid': 'ta-card', 'data-state': a.status, style: 'margin:6px 0;padding:8px' },
            h('b', {}, `${a.assemblyCode} · ${tl?.code ?? '?'} (${tl?.toolType ?? '?'}) + ${hd?.code ?? '?'}`), ' ', h('span', { class: a.status === 'READY' ? 'chip' : 'chip warn' }, ASM_STATE_TR[a.status] ?? a.status),
            h('div', { class: 'mut' }, `Nominal ${a.nominalLengthMm ?? '—'} ± ${a.lengthToleranceMm ?? '—'} mm · çıkıntı ${a.stickOutMm ?? '—'} mm · son ölçü ${pr ? `${pr.lengthMm} mm (${pr.instrument}, ${String(pr.measuredAt).slice(0, 16).replace('T', ' ')})` : 'yok'} · ${v.text}${a.workOrderId ? ` · rezerve İE ${String(a.workOrderId).slice(0, 8)} OP${a.opNo}` : ''}`),
            h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, len, dia, run0, ins, h('button', { type: 'button', 'data-testid': 'ta-preset', onClick: run(() => api.recordPreset({ assembly: a.id, length: num(len), diameter: num(dia), runout: num(run0), instrument: ins.value })) }, 'Preset ölçüsünü kaydet')),
            h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, opSel, h('button', { type: 'button', 'data-testid': 'ta-ready', onClick: run(() => { const [wo, op] = opSel.value ? opSel.value.split(':') : [null, null]; return api.markReady(a.id, wo, op ? Number(op) : null); }) }, 'Fiziksel olarak hazır'), why, h('button', { type: 'button', class: 'ghost', onClick: run(() => api.disassemble(a.id, why.value)) }, 'Söküldü')));
    };
    const lifeRows = tools.map((t) => ({ t, l: toolLife(t) })).filter((x) => x.l.state === 'EXPIRED' || x.l.state === 'SOON').sort((a, b) => b.l.pct - a.l.pct);
    const qCard = (x) => {
        const who = h('select', { 'data-testid': 'ta-q-who' }, h('option', { value: '' }, 'CAM rolü (kişi seçilmedi)'), ...people.map((p) => h('option', { value: p.userId }, p.name))), due = inp('', 'ta-q-due', { type: 'date' });
        return h('div', { class: 'card', 'data-testid': 'ta-q-row', 'data-level': x.level, style: 'margin:6px 0;padding:8px' }, h('span', { class: x.level === 'HAZIR' ? 'chip' : x.level === 'NORMAL' ? 'chip warn' : 'chip bad' }, LEVEL_TR[x.level]), ` İş emri ${String(x.woId).slice(0, 8)} · OP${x.opNo} · plan ${x.plannedDate ?? '—'}${x.waitDays ? ` · ${x.waitDays} gün gecikti` : ''}`,
            ...x.items.map((i) => h('div', { class: 'mut' }, `${i.toolType}: ihtiyaç ${i.required} · hazır ${i.ready} · montajlı hazır-değil ${i.pending} · eksik ${i.missing} (${PREP_STATE_TR[i.state] ?? i.state})`)),
            ...x.exceptions.map((t) => h('div', { class: 'mut' }, `⚠ ${t}`)),
            x.level !== 'HAZIR' && x.programId && api.assignTask ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, who, due, h('button', { type: 'button', 'data-testid': 'ta-q-task', onClick: run(() => api.assignTask({ programId: x.programId, woId: x.woId, assignee: who.value, due: due.value ? `${due.value}T17:00:00+03:00` : null, note: `Takım hazırlığı: ${x.items.filter((i) => i.missing).map((i) => `${i.toolType} ×${i.missing}`).join(', ')}`, requestId: `toolq-${x.woId}-${x.opNo}-${Date.now()}` })) }, 'Takım hazırlık görevi aç')) : null);
    };
    mount(container, h('div', { class: 'card', 'data-testid': 'ta-root' }, h('h1', {}, 'Holder, Takım Montajı ve Preset'),
        ...(unreadable.length ? [h('div', { class: 'banner warn' }, `Okunamayan kaynak: ${[...new Set(unreadable)].join(', ')} — bu bölümler eksik olabilir (yetki ya da sunucu güncellemesi bekleniyor).`)] : []), msg,
        h('h2', {}, 'Takımhane hazırlık kuyruğu (CAM ihtiyacı ↔ fiziksel hazır)'), h('div', { class: 'mut', 'data-testid': 'ta-q-count' }, `Açık operasyon: ${queue.length} · hazır: ${queue.filter((x) => x.level === 'HAZIR').length} · plan tarihi geçmiş: ${queue.filter((x) => x.level === 'KRITIK').length}`), ...(queue.length ? queue.slice(0, 60).map(qCard) : [h('div', { class: 'mut' }, 'CAM takım ihtiyacı kayıtlı açık operasyon yok (okunamadıysa yukarıdaki uyarıya bakın).')]),
        h('h2', {}, 'Takım ömrü ve değişim uyarısı'), h('div', { class: 'mut', 'data-testid': 'ta-life-count' }, `Ömrü dolan: ${lifeRows.filter((x) => x.l.state === 'EXPIRED').length} · değişimi yakın: ${lifeRows.filter((x) => x.l.state === 'SOON').length} · ömrü tanımsız: ${tools.filter((t) => toolLife(t).state === 'UNDEFINED').length}`),
        ...lifeRows.slice(0, 40).map((x) => h('div', { class: 'mut', 'data-testid': 'ta-life-row', 'data-state': x.l.state }, `${x.t.code} · ${x.t.toolType} · %${x.l.pct} · ${LIFE_TR[x.l.state]} · konum ${x.t.location ?? '—'}`)),
        h('h2', {}, 'Holder envanteri'), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, hCode, hType, hTaper, hBore, hGauge, hRpm, hLoc, h('button', { type: 'button', 'data-testid': 'ta-h-create', onClick: run(() => api.createHolder({ code: hCode.value, type: hType.value, taper: hTaper.value, bore: num(hBore), gauge: num(hGauge), maxRpm: num(hRpm), location: hLoc.value })) }, 'Holder ekle')),
        ...(holders.length ? holders.map((x) => h('div', { class: 'mut', 'data-testid': 'ta-holder' }, `${x.code} · ${HOLDER_TYPE_TR[x.holderType] ?? x.holderType} · ${x.taper} · ${x.status}${usedHolder.has(x.id) ? ' · monte' : ''}`)) : [h('div', { class: 'mut' }, 'Kayıtlı holder yok.')]),
        h('h2', {}, 'Takım montajı'), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, aCode, aTool, aHold, aOut, aNom, aTol, h('button', { type: 'button', 'data-testid': 'ta-a-create', onClick: run(() => api.createAssembly({ code: aCode.value, tool: aTool.value, holder: aHold.value, stickOut: num(aOut), nominal: num(aNom), tol: num(aTol) })) }, 'Montajı kaydet')),
        ...(asms.length ? asms.map(card) : [h('div', { class: 'mut' }, 'Aktif montaj yok.')]),
        h('div', { class: 'mut', style: 'margin-top:8px' }, 'Preset ölçüsü kayıtlı ve toleransta değilse takım “hazır” yapılamaz. Bu ekran CAM takım ihtiyacını hazır saymaz; ihtiyaç ile fiziksel hazırlık CAM Kokpiti’nde ayrı gösterilir. Üretim başlatma kapıları değiştirilmedi.')));
}
