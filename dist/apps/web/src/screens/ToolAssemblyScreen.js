// KMI-022/024/025 — Holder · Takım Montajı · Preset. Karar ve yetki sunucudadır; ekran RPC çağırır ve sunucu hata metnini gösterir.
// Fiziksel hazır beyanı ancak preset ölçüsü kayıtlı ve toleranstaysa mümkündür; CAM takım ihtiyacı bu ekranda "hazır" sayılmaz.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { HOLDER_TYPE_TR, ASM_STATE_TR, PREP_STATE_TR, LEVEL_TR, LIFE_TR, levelText, normWarnDays, presetVerdict, prepQueue, toolLife, parsePresetCsv, labelModel } from '../../../../packages/domain/src/toolPrep.js';
import { errorText } from '../errorText.js';
import { toolroomKpi } from '../../../../packages/domain/src/toolroomKpi.js';
import { presetCapability } from '../../../../packages/domain/src/presetCapability.js';
import { lifeTrendSummary } from '../../../../packages/domain/src/toolLifeTrend.js';
import qrcode from '../vendor/qrcode-generator.js';
const qrSvg = (text) => { const s = h('span', { 'data-testid': 'ta-qr', title: text, style: 'display:inline-block;width:96px;height:96px' }); try { const q = qrcode(0, 'M'); q.addData(text); q.make(); s.innerHTML = q.createSvgTag({ cellSize: 3, margin: 2, scalable: true }); } catch { s.textContent = '(QR yok)'; } return s; };
const COMPAT_TR = { HOLDER_STATUS: 'Holder durumu', TOOL_LIFE: 'Takım ömrü', PRESET: 'Preset ölçüsü', SPINDLE_TAPER: 'Mil konisi', HOLDER_RPM: 'Holder devir sınırı', CAM_NEED: 'CAM takım listesi' };
const RES_CLASS = { OK: 'chip', FAIL: 'chip bad', UNKNOWN: 'chip warn' };
const printLabel = (m) => {
    if (!m || typeof document === 'undefined') return;
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let svg = ''; try { const q = qrcode(0, 'M'); q.addData(m.qr); q.make(); svg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch { svg = esc(m.qr); }
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.write(`<!doctype html><meta charset="utf-8"><title>${esc(m.title)}</title><style>body{font:12px sans-serif;margin:6mm;width:60mm}svg{width:24mm;height:24mm;float:right}h1{font-size:14px;margin:0 0 4px}div{margin:2px 0}</style><h1>${esc(m.title)}</h1>${svg}${m.lines.map((l) => `<div>${esc(l)}</div>`).join('')}`);
    f.contentDocument.close(); f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 2000);
};
const EVENT_TR = { ASSEMBLED: 'Monte edildi', PRESET: 'Preset ölçüsü', READY: 'Fiziksel hazır', DISASSEMBLED: 'Söküldü' };
export async function renderToolAssemblyScreen(container, api, today = new Date().toISOString().slice(0, 10)) {
    mount(container, h('div', { class: 'card' }, 'Yükleniyor…'));
    const unreadable = [];
    const get = async (name, fn) => { try { return await fn(); } catch { unreadable.push(name); return []; } };
    const [holders, asms, presets, tools, ops, qrows, people, machines, spindles] = await Promise.all([get('tool_holders', api.holders), get('tool_assemblies', api.assemblies), get('tool_presets', api.presets), get('tools', api.tools), get('work_order_operations', api.ops), get('tool_prep_queue', () => api.queue?.() ?? []), api.people ? api.people().catch(() => []) : [], get('machines', () => api.machines?.() ?? []), get('machine_spindle_specs', () => api.spindleSpecs?.() ?? [])]);
    const toolBy = new Map(tools.map((t) => [t.id, t])), holderBy = new Map(holders.map((x) => [x.id, x]));
    const lastPreset = new Map(); for (const p of presets) if (!lastPreset.has(p.assemblyId)) lastPreset.set(p.assemblyId, p);
    const usedHolder = new Set(asms.map((a) => a.holderId)), usedTool = new Set(asms.map((a) => a.toolId));
    const redraw = () => renderToolAssemblyScreen(container, api, today);
    const warn = api.prepWarnDays ? await api.prepWarnDays() : { days: 2, source: 'DEFAULT' };
    const warnDays = normWarnDays(warn.days);
    const queue = prepQueue(qrows, today, warnDays);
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
        const pass = h('div', { 'data-testid': 'ta-pass-body' });
        const det = h('details', { 'data-testid': 'ta-pass', style: 'margin-top:4px' }, h('summary', { style: 'cursor:pointer' }, 'Pasaport · QR · uyumluluk · geçmiş'), pass);
        let loadedP = false;
        det.addEventListener('toggle', async () => {
            if (!det.open || loadedP || !api.passport) return; loadedP = true; pass.replaceChildren(h('div', { class: 'mut' }, 'Yükleniyor…'));
            try {
                const P = await api.passport(a.assemblyCode);
                if (!P) { pass.replaceChildren(h('div', { class: 'banner warn' }, 'Pasaport okunamadı.')); return; }
                const c = Array.isArray(P.compat) ? P.compat : [], hist = Array.isArray(P.history) ? P.history : [];
                let cap = null; try { cap = presetCapability(await api.presetStats?.(a.id), a, today); } catch { cap = null; }
                pass.replaceChildren(
                    h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start' }, qrSvg(P.qr), h('div', { class: 'mut' }, `Kod ${P.qr}`, h('br'), `Takım ${P.tool?.code ?? '?'} · ${P.tool?.toolType ?? '?'} · konum ${P.tool?.location ?? '—'}`, h('br'), `Holder ${P.holder?.code ?? '?'} · ${P.holder?.taper ?? '?'} · gauge ${P.holder?.gaugeLengthMm ?? '—'} mm`, h('br'), `Son ölçü ${P.preset ? `${P.preset.lengthMm} mm · runout ${P.preset.runoutUm ?? '—'} µm` : 'yok'}`)),
                    h('b', {}, 'Uyumluluk (veri yoksa BİLİNMİYOR; yalnız UYUMSUZ hazır yapmayı engeller)'),
                    ...(c.length ? c.map((x) => h('div', { class: 'mut', 'data-testid': 'ta-compat', 'data-result': x.result }, h('span', { class: RES_CLASS[x.result] ?? 'chip' }, x.result === 'OK' ? 'UYGUN' : x.result === 'FAIL' ? 'UYUMSUZ' : 'BİLİNMİYOR'), ` ${COMPAT_TR[x.checkCode] ?? x.checkCode}: ${x.detail}`)) : [h('div', { class: 'mut' }, 'Uyumluluk satırı yok.')]),
                    h('b', {}, 'Ölçüm geçerliliği ve yeterlilik'), cap ? h('div', { class: 'mut', 'data-testid': 'ta-cap' }, `${cap.level} · ${cap.note}` + (cap.ageDays != null ? ` · son ölçüm ${cap.ageDays} gün önce` : '')) : h('div', { class: 'mut' }, 'Okunamadı'),
                    h('b', {}, 'Ölçüm geçmişi'), ...((Array.isArray(P.presets) && P.presets.length) ? P.presets.map((x) => h('div', { class: 'mut', 'data-testid': 'ta-preset-hist' }, `${String(x.measuredAt).slice(0, 16).replace('T', ' ')} · ${x.lengthMm} mm · Ø ${x.diameterMm ?? '—'} · runout ${x.runoutUm ?? '—'} µm · ${x.instrument} (${x.source === 'NIKKEN_IMPORT' ? 'içe alma' : 'elle'}) · ${x.withinTolerance === true ? 'toleransta' : x.withinTolerance === false ? 'TOLERANS DIŞI' : 'tolerans tanımsız'}`)) : [h('div', { class: 'mut' }, 'Ölçüm kaydı yok.')]),
                    h('button', { type: 'button', class: 'ghost', 'data-testid': 'ta-label', onClick: () => printLabel(labelModel(P)) }, 'Etiketi yazdır'),
                    h('b', {}, 'Geçmiş'), ...(hist.length ? hist.map((x) => h('div', { class: 'mut', 'data-testid': 'ta-hist' }, `${String(x.at).slice(0, 16).replace('T', ' ')} · ${EVENT_TR[x.event] ?? x.event}`)) : [h('div', { class: 'mut' }, 'Geçmiş kaydı yok (r28 öncesi montajlar).')]));
            } catch (e) { pass.replaceChildren(h('div', { class: 'banner bad' }, errorText(e))); }
        });
        return h('div', { class: 'card', 'data-testid': 'ta-card', 'data-state': a.status, style: 'margin:6px 0;padding:8px' },
            h('b', {}, `${a.assemblyCode} · ${tl?.code ?? '?'} (${tl?.toolType ?? '?'}) + ${hd?.code ?? '?'}`), ' ', h('span', { class: a.status === 'READY' ? 'chip' : 'chip warn' }, ASM_STATE_TR[a.status] ?? a.status),
            h('div', { class: 'mut' }, `Nominal ${a.nominalLengthMm ?? '—'} ± ${a.lengthToleranceMm ?? '—'} mm · çıkıntı ${a.stickOutMm ?? '—'} mm · son ölçü ${pr ? `${pr.lengthMm} mm (${pr.instrument}, ${String(pr.measuredAt).slice(0, 16).replace('T', ' ')})` : 'yok'} · ${v.text}${a.workOrderId ? ` · rezerve İE ${String(a.workOrderId).slice(0, 8)} OP${a.opNo}` : ''}`),
            h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, len, dia, run0, ins, h('button', { type: 'button', 'data-testid': 'ta-preset', onClick: run(() => api.recordPreset({ assembly: a.id, length: num(len), diameter: num(dia), runout: num(run0), instrument: ins.value })) }, 'Preset ölçüsünü kaydet')),
            h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, opSel, h('button', { type: 'button', 'data-testid': 'ta-ready', onClick: run(() => { const [wo, op] = opSel.value ? opSel.value.split(':') : [null, null]; return api.markReady(a.id, wo, op ? Number(op) : null); }) }, 'Fiziksel olarak hazır'), why, h('button', { type: 'button', class: 'ghost', onClick: run(() => api.disassemble(a.id, why.value)) }, 'Söküldü')), det);
    };

    // r28 · mil bilgisi (uyumluluk kontrolü için) — tezgâh başına bir kez girilir
    const spBy = new Map(spindles.map((x) => [x.machineId, x]));
    const spM = h('select', { 'data-testid': 'ta-sp-machine' }, h('option', { value: '' }, 'Tezgâh'), ...machines.map((m) => h('option', { value: m.id }, `${m.code}${m.name ? ' · ' + m.name : ''}`))), spT = inp('Mil konisi (BT40, HSK-A63)', 'ta-sp-taper'), spR = inp('Maks devir', 'ta-sp-rpm', { type: 'number' });
    // r28 · takım ömrü işlemleri
    const lfT = h('select', { 'data-testid': 'ta-lf-tool' }, h('option', { value: '' }, 'Takım'), ...tools.map((t) => h('option', { value: t.id }, `${t.code} · ${t.toolType}`))), lfM = inp('Dakika', 'ta-lf-min', { type: 'number', step: '0.1' }), lfN = inp('Not / gerekçe', 'ta-lf-note');
    const rid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`);

    // r28 · 026 ölçüm içe alma (CSV). Aynı dosya ikinci kez işlenmez (batch = dosya özeti). Cihaz çıktı biçimi gerçek cihazla DOĞRULANMADI.
    const impFile = h('input', { type: 'file', accept: '.csv,.txt', 'data-testid': 'ta-imp-file' }), impIns = inp('Cihaz (örn. Nikken)', 'ta-imp-ins'), impOut = h('div', { 'data-testid': 'ta-imp-out', class: 'mut' });
    const doImport = run(async () => {
        const f = impFile.files?.[0]; if (!f) throw new Error('Önce bir CSV dosyası seçin.');
        const text = await f.text(); const parsed = parsePresetCsv(text);
        let batch = null; try { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); batch = 'f-' + [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join(''); } catch { batch = 'f-' + Date.now() + Math.random().toString(16).slice(2, 8); }
        if (!parsed.rows.length) { impOut.replaceChildren(...parsed.errors.map((e) => h('div', { class: 'banner bad' }, `Satır ${e.line}: ${e.text}`))); return; }
        const res = await api.presetImport(batch, impIns.value, parsed.rows);
        impOut.replaceChildren(h('div', { 'data-testid': 'ta-imp-sum' }, res?.duplicate ? `Bu dosya daha önce işlendi (kabul ${res.accepted} · red ${res.rejected}); tekrar işlenmedi.` : `Kabul ${res?.accepted ?? 0} · sunucu reddi ${res?.rejected ?? 0} · dosyada okunamayan ${parsed.errors.length}`),
            ...parsed.errors.map((e) => h('div', { class: 'banner warn' }, `Satır ${e.line}: ${e.text}`)), ...((res?.rejectedRows ?? []).map((x) => h('div', { class: 'banner warn' }, `Satır ${x.row} (${x.assembly}): ${x.reason}`))));
    });
    const teleOut = h('div', { 'data-testid': 'ta-tele-out' }); const trendOut = h('div', { 'data-testid': 'ta-trend-out' });
    const lifeRows = tools.map((t) => ({ t, l: toolLife(t) })).filter((x) => x.l.state === 'EXPIRED' || x.l.state === 'SOON').sort((a, b) => b.l.pct - a.l.pct);
    const qCard = (x) => {
        const who = h('select', { 'data-testid': 'ta-q-who' }, h('option', { value: '' }, 'CAM rolü (kişi seçilmedi)'), ...people.map((p) => h('option', { value: p.userId }, p.name))), due = inp('', 'ta-q-due', { type: 'date' });
        return h('div', { class: 'card', 'data-testid': 'ta-q-row', 'data-level': x.level, style: 'margin:6px 0;padding:8px' }, h('span', { class: x.level === 'HAZIR' ? 'chip' : x.level === 'NORMAL' ? 'chip warn' : 'chip bad' }, levelText(x.level, warnDays)), ` İş emri ${String(x.woId).slice(0, 8)} · OP${x.opNo} · plan ${x.plannedDate ?? '—'}${x.waitDays ? ` · ${x.waitDays} gün gecikti` : ''}`,
            ...x.items.map((i) => h('div', { class: 'mut' }, `${i.toolType}: ihtiyaç ${i.required} · hazır ${i.ready} · montajlı hazır-değil ${i.pending} · eksik ${i.missing} (${PREP_STATE_TR[i.state] ?? i.state})`)),
            ...x.exceptions.map((t) => h('div', { class: 'mut' }, `⚠ ${t}`)),
            x.level !== 'HAZIR' && x.programId && api.assignTask ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, who, due, h('button', { type: 'button', 'data-testid': 'ta-q-task', onClick: run(() => api.assignTask({ programId: x.programId, woId: x.woId, assignee: who.value, due: due.value ? `${due.value}T17:00:00+03:00` : null, note: `Takım hazırlığı: ${x.items.filter((i) => i.missing).map((i) => `${i.toolType} ×${i.missing}`).join(', ')}`, requestId: `toolq-${x.woId}-${x.opNo}-${Date.now()}` })) }, 'Takım hazırlık görevi aç')) : null);
    };
    mount(container, h('div', { class: 'card', 'data-testid': 'ta-root' }, h('h1', {}, 'Holder, Takım Montajı ve Preset'),
        ...(unreadable.length ? [h('div', { class: 'banner warn' }, `Okunamayan kaynak: ${[...new Set(unreadable)].join(', ')} — bu bölümler eksik olabilir (yetki ya da sunucu güncellemesi bekleniyor).`)] : []), msg,
        h('h2', {}, 'Takımhane hazırlık kuyruğu (CAM ihtiyacı ↔ fiziksel hazır)'),
        (() => {
            const inpd = h('input', { type: 'number', min: '0', max: '30', step: '1', value: String(warnDays), 'data-testid': 'ta-warn-days', style: 'width:70px' });
            return h('div', { class: 'mut', 'data-testid': 'ta-warn', style: 'margin:4px 0' }, `Uyarı eşiği: plan tarihine ${warnDays} gün (${warn.source === 'PARAMETER' ? 'yönetici ayarı' : 'varsayılan 2'}). Yalnız görsel uyarıdır; üretimi engellemez; plan tarihi olmayan operasyonda gecikme hesaplanmaz. Değiştir: `, inpd, ' gün ', api.setPrepWarnDays ? h('button', { type: 'button', 'data-testid': 'ta-warn-save', onClick: run(() => api.setPrepWarnDays(inpd.value)) }, 'Eşiği Kaydet') : null, ' (yalnız yetkili yönetici)');
        })(),
        (() => { const k = toolroomKpi(queue, tools, toolLife); return h('div', { class: 'mut', 'data-testid': 'ta-kpi', style: 'margin:4px 0' }, `PANO · hazır oranı: ${k.readyShare == null ? 'veri yok' : '%' + k.readyShare} · açık operasyon ${k.open} (kritik ${k.byLevel.KRITIK}, yüksek ${k.byLevel.YUKSEK}, plan tarihi yok ${k.noPlanDate}) · eksik takım ${k.missingTotal} · preset dışı ${k.presetOut} · en eski gecikme ${k.oldestWaitDays == null ? '—' : k.oldestWaitDays + ' gün'} · ömrü dolan ${k.toolsExpired}, yaklaşan ${k.toolsSoon}, ömrü tanımsız ${k.toolsUndefined}`); })(),
 h('div', { class: 'mut', 'data-testid': 'ta-q-count' }, `Açık operasyon: ${queue.length} · hazır: ${queue.filter((x) => x.level === 'HAZIR').length} · plan tarihi geçmiş: ${queue.filter((x) => x.level === 'KRITIK').length}`), ...(queue.length ? queue.slice(0, 60).map(qCard) : [h('div', { class: 'mut' }, 'CAM takım ihtiyacı kayıtlı açık operasyon yok (okunamadıysa yukarıdaki uyarıya bakın).')]),
        h('h2', {}, 'Takım ömrü ve değişim uyarısı'), h('div', { class: 'mut', 'data-testid': 'ta-life-count' }, `Ömrü dolan: ${lifeRows.filter((x) => x.l.state === 'EXPIRED').length} · değişimi yakın: ${lifeRows.filter((x) => x.l.state === 'SOON').length} · ömrü tanımsız: ${tools.filter((t) => toolLife(t).state === 'UNDEFINED').length}`),
        ...lifeRows.slice(0, 40).map((x) => h('div', { class: 'mut', 'data-testid': 'ta-life-row', 'data-state': x.l.state }, `${x.t.code} · ${x.t.toolType} · %${x.l.pct} · ${LIFE_TR[x.l.state]} · konum ${x.t.location ?? '—'}`)),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin:4px 0' }, lfT, lfM, lfN,
            h('button', { type: 'button', 'data-testid': 'ta-lf-rated', onClick: run(() => api.lifeSetRated({ tool: lfT.value, minutes: num(lfM), note: lfN.value })) }, 'Nominal ömrü ayarla'),
            h('button', { type: 'button', 'data-testid': 'ta-lf-usage', onClick: run(() => api.lifeAddUsage({ tool: lfT.value, minutes: num(lfM), note: lfN.value, requestId: rid() })) }, 'Kullanım dakikası ekle'),
            h('button', { type: 'button', class: 'ghost', 'data-testid': 'ta-lf-reset', onClick: run(() => api.lifeReset({ tool: lfT.value, reason: lfN.value })) }, 'Yeni kesici / sıfırla')),
        h('div', { 'data-testid': 'ta-trend' }, h('button', { type: 'button', class: 'ghost', 'data-testid': 'ta-trend-go', onClick: async () => { trendOut.replaceChildren(h('div', { class: 'mut' }, 'Okunuyor…')); try {
            const tl = tools.find((t) => t.id === lfT.value); const [rows, mv] = await Promise.all([api.lifeTrend?.(lfT.value) ?? [], api.movements?.(lfT.value) ?? []]); const sm = lifeTrendSummary(rows, tl);
            trendOut.replaceChildren(h('div', { 'data-testid': 'ta-trend-sum' }, `Son ${sm.weeks} haftada kayıtlı kullanım ${sm.totalMinutes} dk · sıfırlama ${sm.resets}` + (sm.avgWeekly != null ? ` · haftalık ort. ${sm.avgWeekly} dk` : '') + (sm.weeksLeft != null ? ` · tahmini kalan ${sm.weeksLeft} hafta` : '')), h('div', { class: 'mut' }, sm.note),
                ...rows.map((r) => h('div', { class: 'mut', 'data-testid': 'ta-trend-row' }, `${String(r.weekStart).slice(0, 10)} · ${r.usageMinutes} dk · ${r.resets} sıfırlama`)),
                h('b', {}, 'Hareket geçmişi'), ...(mv.length ? mv.map((m) => h('div', { class: 'mut', 'data-testid': 'ta-mv-row' }, `${String(m.movedAt).slice(0, 16).replace('T', ' ')} · ${m.fromLocation ?? '—'} → ${m.toLocation ?? '—'}${m.machineCode ? ' · ' + m.machineCode : ''}${m.reason ? ' · ' + m.reason : ''}`)) : [h('div', { class: 'mut', 'data-testid': 'ta-mv-none' }, 'Kayıtlı hareket yok')]));
          } catch (e) { trendOut.replaceChildren(h('div', { class: 'banner warn' }, errorText(e))); } } }, 'Seçili takım: ömür trendi ve hareket geçmişi'), trendOut),
        h('div', { 'data-testid': 'ta-tele' }, h('div', { class: 'mut' }, 'Telemetri önerisi: CNC verisinde takım numarası ve kesme süresi YOKTUR; yalnız HAZIR montajın operasyon programıyla eşleşen tamamlanmış çevrimlerin toplamı “ÜST SINIR” olarak gösterilir. Kendiliğinden yazılmaz; onaylarsanız sunucu aynı hesabı yeniden yapıp ekler.'),
            h('button', { type: 'button', class: 'ghost', 'data-testid': 'ta-tele-go', onClick: async () => { teleOut.replaceChildren(h('div', { class: 'mut' }, 'Okunuyor…')); try { const rows = (await api.telemetrySuggest?.(lfT.value)) ?? []; teleOut.replaceChildren(...(rows.length ? rows.map((x) => h('div', { class: 'card', 'data-testid': 'ta-tele-row', style: 'margin:4px 0;padding:6px' }, `${x.assemblyCode} · ${x.machineCode} · ${x.program} · ${x.cycles} çevrim · ÜST SINIR ${x.upperBoundMinutes} dk`, h('div', { class: 'mut' }, x.basis), h('button', { type: 'button', 'data-testid': 'ta-tele-apply', onClick: run(() => api.telemetryApply(x.assemblyId, x.lastEventId)) }, 'Onaylıyorum, kullanıma ekle'))) : [h('div', { class: 'mut', 'data-testid': 'ta-tele-none' }, 'Bu takım için telemetri dayanağı yok (HAZIR montaj + CAM programı + bağlı CNC cihazı + eşleşen çevrim gerekir). Kullanım dakikasını elle ekleyebilirsiniz.')])); } catch (e) { teleOut.replaceChildren(h('div', { class: 'banner warn' }, errorText(e))); } } }, 'Seçili takım için telemetri önerisini göster'), teleOut),
        h('h2', {}, 'Tezgâh mil bilgisi (uyumluluk kontrolü için)'), h('div', { class: 'mut' }, 'Kayıtlı değilse holder–tezgâh uyumu “BİLİNMİYOR” görünür ve hazır yapmayı engellemez.'),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, spM, spT, spR, h('button', { type: 'button', 'data-testid': 'ta-sp-set', onClick: run(() => api.spindleSet({ machine: spM.value, taper: spT.value, maxRpm: num(spR) })) }, 'Mil bilgisini kaydet')),
        ...machines.filter((m) => spBy.has(m.id)).map((m) => h('div', { class: 'mut', 'data-testid': 'ta-sp-row' }, `${m.code}: ${spBy.get(m.id).taper}${spBy.get(m.id).maxRpm ? ' · maks ' + spBy.get(m.id).maxRpm + ' dev/dk' : ''}`)),
        h('h2', {}, 'Ölçüm içe alma (Nikken / presetter CSV)'), h('div', { class: 'mut' }, 'Sütunlar: Montaj kodu, Boy (mm); isteğe bağlı Çap, Runout (µm), Zaman. Geçersiz satırlar gerekçesiyle reddedilir; gerçek cihaz çıktı biçimi henüz cihazla doğrulanmadı.'),
        h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, impFile, impIns, h('button', { type: 'button', 'data-testid': 'ta-imp-go', onClick: doImport }, 'İçe aktar')), impOut,
        h('h2', {}, 'Holder envanteri'), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, hCode, hType, hTaper, hBore, hGauge, hRpm, hLoc, h('button', { type: 'button', 'data-testid': 'ta-h-create', onClick: run(() => api.createHolder({ code: hCode.value, type: hType.value, taper: hTaper.value, bore: num(hBore), gauge: num(hGauge), maxRpm: num(hRpm), location: hLoc.value })) }, 'Holder ekle')),
        ...(holders.length ? holders.map((x) => h('div', { class: 'mut', 'data-testid': 'ta-holder' }, `${x.code} · ${HOLDER_TYPE_TR[x.holderType] ?? x.holderType} · ${x.taper} · ${x.status}${usedHolder.has(x.id) ? ' · monte' : ''}`)) : [h('div', { class: 'mut' }, 'Kayıtlı holder yok.')]),
        h('h2', {}, 'Takım montajı'), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, aCode, aTool, aHold, aOut, aNom, aTol, h('button', { type: 'button', 'data-testid': 'ta-a-create', onClick: run(() => api.createAssembly({ code: aCode.value, tool: aTool.value, holder: aHold.value, stickOut: num(aOut), nominal: num(aNom), tol: num(aTol) })) }, 'Montajı kaydet')),
        ...(asms.length ? asms.map(card) : [h('div', { class: 'mut' }, 'Aktif montaj yok.')]),
        h('div', { class: 'mut', style: 'margin-top:8px' }, 'Preset ölçüsü kayıtlı ve toleransta değilse takım “hazır” yapılamaz. Bu ekran CAM takım ihtiyacını hazır saymaz; ihtiyaç ile fiziksel hazırlık CAM Kokpiti’nde ayrı gösterilir. Üretim başlatma kapıları değiştirilmedi.')));
}
