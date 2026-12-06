// KMI-017.01–017.07 — Termin riski görünümü: deliveryForecast.js motorunu gerçek sipariş kalemi verisine bağlar. SAF fonksiyon, I/O yok.
// İlke: eksik parametre için tahmin UYDURULMAZ; eksik veri adıyla ve çözüm yoluyla (hangi ekranda ne girilecek) gösterilir.
import { forecast, remainingMinutes, remainingObligation, daysBetween } from './deliveryForecast.js';
export const RISK_TR = { DONE: 'TESLİM TAMAM', NO_DUE: 'TERMİN YOK', UNKNOWN_INPUT: 'HESAPLANAMIYOR', LATE: 'GECİKME', TIGHT: 'SIKIŞIK', OK: 'UYGUN' };
export const MISSING_FIX = [
    [/günlük kapasite/, 'Planlama → işin plan dilimi bir vardiyaya atanmalı; günlük kapasite atanan vardiyanın dakikasından (Vardiya tanımları) okunur.'],
    [/^OP\d+/, 'Rota ekranı → ilgili operasyon: kurulum (dk) ve çevrim (sn) hedefi girilmeli; sonra rota iş emrine yeniden uygulanmalı.'],
    [/operasyon süreleri eksik/, 'İş emrine rota operasyonları uygulanmamış ya da süresiz; Rota ekranından operasyonlar ve süreleri tamamlanmalı.'],
    [/üretilecek adet/, 'Sipariş kaleminde üretilen adet okunamadı; iş emri ve üretim kaydı kontrol edilmeli.'],
    [/iş emri yok/, 'Sipariş Komuta Merkezi → kalem → "İş emri oluştur".'],
];
export const fixFor = (m) => (MISSING_FIX.find(([re]) => re.test(m)) ?? [null, 'Eksik veri kaynağı tanımlı değil; Claude geliştirme listesine alınmalı.'])[1];
const num = (x) => (x === null || x === undefined || x === '' ? null : Number.isFinite(Number(x)) ? Number(x) : null);
/** Gecikme nedenleri: yalnız kanonik kayıtlardan okunur (hazırlık engeli, açık hold/NCR, kalite red, HOLD iş emri, iş emri/operasyon yokluğu). */
export function delayCauses({ wos = [], ops = [], holds = [], ncrs = [], readiness, woNeed = 0, reasonText = (r) => r }) {
    const c = [];
    if (!wos.length) c.push({ key: 'NO_WO', text: Number(woNeed) > 0 ? `İş emri yok (gereken: ${woNeed})` : 'İş emri yok', fix: fixFor('iş emri yok') });
    for (const w of wos) {
        if (w.status === 'ON_HOLD') c.push({ key: 'WO_HOLD', text: `İş emri ${String(w.id).slice(0, 8)} HOLD`, fix: 'Hold kaldırma yetkili kişiye aittir (Kalite / İş emri ekranı).' });
        for (const r of readiness?.get?.(w.id) ?? []) if ((r.state === 'NOT_READY' || r.state === 'UNKNOWN') && r.reason) c.push({ key: 'PREP', text: `Hazırlık: ${reasonText(r.reason)}`, fix: 'İş emri hazırlık ekranındaki engel kartından ilgili ekrana gidilir.' });
    }
    const oh = holds.filter((x) => x.status === 'OPEN').length;
    if (oh) c.push({ key: 'HOLD', text: `${oh} açık kalite hold`, fix: 'Kalite → Hold kaydı karara bağlanmalı.' });
    const on = ncrs.filter((x) => x.status !== 'ACCEPTED' && x.status !== 'SCRAPPED').length;
    if (on) c.push({ key: 'NCR', text: `${on} açık uygunsuzluk (NCR)`, fix: 'Kalite → NCR karara bağlanmalı.' });
    const fail = ops.filter((o) => o.qcResult === 'FAIL' || o.fpRecheckRequired).length;
    if (fail) c.push({ key: 'QC', text: `${fail} operasyonda kalite red / FP yeniden kontrol`, fix: 'Kalite → ilk parça / kalite kararı verilmeli.' });
    if (wos.length && !ops.length) c.push({ key: 'NO_OPS', text: 'Rota operasyonları iş emrine uygulanmamış', fix: fixFor('operasyon süreleri eksik') });
    return c;
}
/** item: {qty, qtyShipped, qtyProduced, dueDate}; capacity: {dailyMinutes|null, source}; holidays: ISO[] (kaynak yoksa []). */
export function buildDeliveryRisk({ today, item = {}, wos = [], ops = [], holds = [], ncrs = [], readiness, capacity = {}, holidays = [], reasonText }) {
    const ob = remainingObligation({ qtyOrdered: num(item.qty), qtyShipped: num(item.qtyShipped), qtyProduced: num(item.qtyProduced) });
    const live = wos.filter((w) => w.status !== 'CANCELLED');
    const opRows = ops.filter((o) => live.some((w) => w.id === o.workOrderId)).map((o) => ({ opNo: o.opNo, status: o.status, setupMinutes: num(o.setupMinutesTarget ?? o.setupMinutes), cycleSeconds: num(o.cycleSecondsTarget ?? o.cycleSeconds) }));
    const m = ob.toProduce === 0 ? { minutes: 0, missing: [] } : remainingMinutes(opRows.length ? opRows : null, ob.toProduce);
    const missing = opRows.length || ob.toProduce === 0 ? m.missing : ['operasyon süreleri eksik'];
    const shipOnly = ob.remaining > 0 && ob.toProduce === 0; // üretim tamam, yalnız sevk kaldı: kapasite gerekmez
    let f = forecast({ today, dueDate: item.dueDate ?? null, remaining: ob.remaining, minutes: ob.toProduce === 0 ? 0 : (opRows.length ? m.minutes : null), missing, dailyCapacityMinutes: num(capacity.dailyMinutes), holidays });
    if (shipOnly) {
        const due = item.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate) ? item.dueDate : null;
        const slack = due ? daysBetween(today, due) : null;
        const st = !due ? 'NO_DUE' : slack < 0 ? 'LATE' : slack <= 2 ? 'TIGHT' : 'OK';
        f = { state: st, eta: today, slackDays: slack, missing: [], reason: `Üretim tamam; ${ob.inStock} adet sevk bekliyor${slack === null ? '' : st === 'LATE' ? ` · termin ${-slack} gün geçti` : ` · pay ${slack} gün`}` };
    }
    // Alt sınır: süresi GİRİLMİŞ operasyonların toplamı (eksik süreli operasyonlar eklenince yalnız artar). Tahmin değil; "en az" bilgisidir.
    let lowerBoundMinutes = null;
    if (ob.toProduce > 0 && f.missing.some((x) => /^OP\d+/.test(x))) {
        const known = opRows.filter((o) => !['DONE', 'COMPLETED', 'CANCELLED'].includes(o.status) && o.setupMinutes > 0 && o.cycleSeconds > 0);
        if (known.length) lowerBoundMinutes = Math.round(known.reduce((a, o) => a + o.setupMinutes + (o.cycleSeconds * ob.toProduce) / 60, 0) * 10) / 10;
    }
    let lbEta = null;
    if (lowerBoundMinutes && num(capacity.dailyMinutes) > 0) {
        const lb = forecast({ today, dueDate: item.dueDate ?? null, remaining: ob.remaining, minutes: lowerBoundMinutes, dailyCapacityMinutes: num(capacity.dailyMinutes), holidays });
        lbEta = lb.eta;
        if (lb.state === 'LATE' && f.state === 'UNKNOWN_INPUT') f = { ...f, state: 'LATE', slackDays: lb.slackDays, reason: `Süresi eksik operasyonlar HİÇ eklenmese bile en erken bitiş ${lb.eta}: termini ${-lb.slackDays} gün aşıyor` };
    }
    const causes = delayCauses({ wos: live, ops: opRows.length ? ops : [], holds, ncrs, readiness, woNeed: item.woNeed, reasonText });
    const notes = [];
    if (!holidays.length) notes.push('Resmî tatil takvimi KMI\'de tanımlı değil; ETA yalnız pazar günlerini atlar.');
    const inputs = { today, dueDate: item.dueDate ?? null, remaining: ob.remaining, minutes: ob.toProduce === 0 ? 0 : (opRows.length ? m.minutes : null), dailyMinutes: num(capacity.dailyMinutes), capacityShifts: capacity.shifts ?? [], holidays };
    return { ...f, inputs, label: RISK_TR[f.state], obligation: ob, minutes: m.minutes, lowerBoundMinutes, lowerBoundEta: lbEta, causes, fixes: f.missing.filter((x) => !(x === 'operasyon süreleri eksik' && f.missing.some((y) => /^OP\d+/.test(y)))).map((x) => ({ missing: x, fix: fixFor(x) })), notes };
}
/** Günlük kapasite: yalnız kalemin AÇIK plan dilimlerinde atanmış vardiyaların (shift_definitions.minutes) toplamı. Plan yoksa null (uydurma yok). */
export function capacityFromPlan(slices = [], shifts = []) {
    const codes = [...new Set(slices.filter((s) => ['PLANNED', 'STARTED'].includes(s.status) && s.shiftCode).map((s) => s.shiftCode))];
    if (!codes.length) return { dailyMinutes: null, source: 'plan yok', shifts: [] };
    const known = codes.map((c) => shifts.find((x) => x.code === c)).filter((x) => x && Number(x.minutes) > 0);
    if (known.length !== codes.length) return { dailyMinutes: null, source: 'vardiya tanımı okunamadı', shifts: codes };
    return { dailyMinutes: known.reduce((a, x) => a + Number(x.minutes), 0), source: 'production_plan_slices + shift_definitions', shifts: codes };
}

/** 017.03 Senaryolar: yalnız süre VE kapasite biliniyorsa hesaplanır (aksi halde boş + gerekçe). Her senaryo aynı forecast() motorudur. */
export function scenarios(risk, shifts = []) {
    const i = risk.inputs ?? {};
    if (!(i.minutes >= 0) || i.minutes === null || !(i.dailyMinutes > 0)) return { list: [], reason: 'Senaryo için kalan süre ve günlük kapasite bilinmeli (eksik veri çözülmeden senaryo üretilmez).' };
    const run = (label, dailyMinutes, note) => { const f = forecast({ today: i.today, dueDate: i.dueDate, remaining: i.remaining, minutes: i.minutes, dailyCapacityMinutes: dailyMinutes, holidays: i.holidays }); return { label, dailyMinutes, state: f.state, eta: f.eta, slackDays: f.slackDays, note }; };
    const out = [run('Mevcut plan', i.dailyMinutes, 'Planlı vardiyalarla')];
    const spare = shifts.filter((x) => !i.capacityShifts.includes(x.code) && /^Team?K/i.test(x.code ?? '') && Number(x.minutes) > 0).sort((a, b) => b.minutes - a.minutes)[0];
    if (spare) out.push(run(`${spare.code} vardiyasını da ekle`, i.dailyMinutes + Number(spare.minutes), 'Ek vardiya yönetici/planlama kararı ister; makine ve operatör uygunluğu ayrıca doğrulanmalı'));
    if (risk.obligation?.inStock > 0) out.push({ label: 'Stoktaki adetle kısmi sevk', dailyMinutes: null, state: 'INFO', eta: null, slackDays: null, note: `${risk.obligation.inStock} adet üretilmiş ve sevk edilmemiş; kalan ${risk.obligation.toProduce} adet için ETA yukarıdadır. Kısmi sevk müşteri onayı ve sevk/ticari kapı gerektirir.` });
    return { list: out, reason: null };
}
/** 017.06 Gecikme danışmanı: kural tabanlı, her öneri KAYNAK KANITLI; hiçbir şey kendiliğinden uygulanmaz (yönetici/yetkili kararı mevcut ekranlardan). */
export function advisor(risk, scen) {
    const adv = [];
    for (const c of risk.causes) adv.push({ text: c.fix, evidence: `neden: ${c.text}`, needsManager: false });
    for (const x of risk.fixes) adv.push({ text: x.fix, evidence: `eksik veri: ${x.missing}`, needsManager: false });
    if (risk.state === 'LATE' && risk.eta) adv.push({ text: `Müşteriye gerçekçi termin ${risk.eta} olarak bildirilebilir; termin değişikliği Sipariş Komuta Merkezi kalem formundan gerekçeyle yapılır.`, evidence: `ETA ${risk.eta} > termin ${risk.inputs.dueDate} (${-risk.slackDays} gün)`, needsManager: true });
    const best = (scen?.list ?? []).filter((x) => x.eta && x.state !== 'LATE' && x.label !== 'Mevcut plan')[0];
    if (risk.state === 'LATE' && best) adv.push({ text: `${best.label}: ETA ${best.eta}, pay ${best.slackDays} gün`, evidence: 'senaryo (aynı hesap motoru)', needsManager: true });
    if (risk.state === 'TIGHT') adv.push({ text: 'Pay 2 günün altında: hazırlık engelleri ve plan dilimi öncelikli izlenmeli.', evidence: `pay ${risk.slackDays} gün`, needsManager: false });
    return adv;
}
/** 017.01 Termin riski taraması: açık sipariş kalemlerinin tümü için aynı motor. Hazırlık RPC'si taramada çağrılmaz (ayrıntı kalem panelinde). */
const ORDER_OPEN = ['CONFIRMED', 'IN_PRODUCTION', 'PARTIALLY_SHIPPED'];
const RANK = { LATE: 0, TIGHT: 1, UNKNOWN_INPUT: 2, NO_DUE: 3, OK: 4, DONE: 5 };
export function scanRisks({ today, orders = [], items = [], wos = [], ops = [], slices = [], shifts = [], holds = [], ncrs = [] }) {
    const od = new Map(orders.map((o) => [o.id, o]));
    const res = [];
    for (const it of items) {
        const o = od.get(it.orderId);
        if (!o || !ORDER_OPEN.includes(o.status)) continue;
        const w = wos.filter((x) => x.orderItemId === it.id);
        const ids = new Set(w.map((x) => x.id));
        const sl = slices.filter((x) => ids.has(x.workOrderId));
        const r = buildDeliveryRisk({ today, item: { ...it, woNeed: w.length ? 0 : (Number(it.qty) - Number(it.qtyProduced ?? 0)) }, wos: w, ops: ops.filter((x) => ids.has(x.workOrderId)), holds: holds.filter((x) => ids.has(x.workOrderId)), ncrs: ncrs.filter((x) => ids.has(x.workOrderId)), capacity: capacityFromPlan(sl, shifts) });
        res.push({ itemId: it.id, orderId: it.orderId, customerPo: o.customerPo ?? null, productId: it.productId ?? null, dueDate: it.dueDate ?? null, state: r.state, label: r.label, reason: r.reason, eta: r.eta, slackDays: r.slackDays, missing: r.missing, causes: r.causes.map((c) => c.text) });
    }
    return res.sort((a, b) => RANK[a.state] - RANK[b.state] || String(a.dueDate ?? '9999').localeCompare(String(b.dueDate ?? '9999')));
}
