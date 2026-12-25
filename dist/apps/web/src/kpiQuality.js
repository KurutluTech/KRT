// KMI-080.V6-01/02/03 · KPI tanım sözlüğü (sürüm, sorumlu, kaynak türü, güven, tazelik), modül bazında veri kalitesi puanı ve "analiz / doğrulanmadı" etiketi.
// Tanım, puan ve yetki sunucuda; ekran yalnız gösterir. Kayıt yoksa puan ve tazelik uydurulmaz.
import { humanError } from './errorText.js';
import { ageText } from './pulseCases.js';
import { ROLE_TR } from '../../../packages/domain/src/notices.js';
import { h } from '../../../packages/ui/src/h.js';
/** Boş çağrı kutuyu temizler (ortak mount tek ve dolu öğe ister; r64'te Vazgeç bu yüzden hata veriyordu). */
const mount = (box, ...nodes) => box.replaceChildren(...nodes.filter(Boolean));
export const kqApi = (client, session) => { const rpc = (f, a = {}) => client.rpc(f, a, session); return {
    dictionary: () => rpc('kpi_dictionary'), quality: () => rpc('data_quality_overview'),
    setThreshold: (module, min, note) => rpc('data_quality_set_threshold', { p_module: module, p_min: min, p_note: note }),
    testCenter: () => rpc('test_record_center'), testMark: (kind, entity, reason) => rpc('test_record_mark', { p_kind: kind, p_entity: entity, p_reason: reason }), testUnmark: (markId, reason) => rpc('test_record_unmark', { p_id: markId, p_reason: reason }),
    define: (o) => rpc('kpi_define', { p_code: o.code ?? null, p_owner_role: o.ownerRole ?? null, p_note: o.note, p_title: o.title ?? null, p_unit: o.unit ?? null, p_formula: o.formula ?? null, p_source: o.source ?? null, p_source_kind: o.sourceKind ?? null,
        p_confidence: o.confidence ?? null, p_confidence_tr: o.confidenceTr ?? null, p_unknown: o.unknown ?? null, p_exclusion: o.exclusion ?? null, p_analysis: o.analysis ?? null }),
}; };
export const SOURCE_KIND_TR = { DECLARED: 'Beyan', TELEMETRY: 'Telemetri', ESTIMATE: 'Tahmin' };
export const TEST_KIND_TR = { CUSTOMER: 'Müşteri', SUPPLIER: 'Tedarikçi', PERSONNEL: 'Personel' };
export const CONFIDENCE_TR = { HIGH: 'yüksek', MEDIUM: 'orta', LOW: 'düşük' };
export const ANALYSIS_LABEL = 'analiz / doğrulanmadı';
/** K4: tanımı analiz işaretli ya da kaynağı Excel/CSV yazılmış değer canlı göstergeyle etiketsiz yan yana duramaz. */
export const isAnalysis = (def, source) => def?.analysis === true || /excel|\.xlsx?\b|\.csv\b/i.test(String(source ?? ''));
export const analysisTag = () => h('span', { class: 'kq-tag', 'data-testid': 'kq-analysis', style: 'display:inline-block;border:1px dashed #f59e0b;color:#fcd34d;border-radius:999px;padding:2px 8px;font-size:12px;font-weight:800' }, ANALYSIS_LABEL);
export const defLine = (d) => `Tanım v${d.version} · ${SOURCE_KIND_TR[d.sourceKind] ?? d.sourceKind} · güven ${CONFIDENCE_TR[d.confidence] ?? d.confidence} · sorumlu ${ROLE_TR[d.ownerRole] ?? d.ownerRole}`;
export const freshText = (d, now) => (d.lastDataAt ? `Son kayıt ${(() => { const a = ageText(d.lastDataAt, now); return a === 'az önce' ? a : `${a} önce`; })()}` : 'Hiç kayıt yok');
export const defOfKpi = (items, k) => (items ?? []).find((d) => (k.sourceKind === 'SYSTEM' ? d.systemMetric === k.systemMetric : d.origin === 'MANUAL' && d.titleTr === k.name && d.unit === k.unit)) ?? null;
export const scoreText = (s) => (s === null || s === undefined ? 'Puan yok' : `%${s}`);
export const KQ_CSS = `
.kq{background:#0b1426;border:1px solid #243452;border-radius:14px;padding:14px;margin:14px 0;color:#e2e8f0}.kq h2{font-size:18px;margin:0 0 4px;color:#fff}.kq .s{font-size:13px;color:#9fb0cf;margin:0 0 10px;line-height:1.45}
.kq .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:10px;align-items:start}.kq .c{border:1px solid #243452;border-radius:12px;padding:12px;background:#0f1b33}.kq .c.bad{border-color:#dc2626}
.kq .top{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.kq .top b{font-size:15px;color:#fff}.kq .sc{font-size:24px;font-weight:900;color:#fff;white-space:nowrap}.kq .sc.no{font-size:14px;color:#9fb0cf}
.kq .m{font-size:13px;color:#9fb0cf;margin-top:4px;line-height:1.45;overflow-wrap:anywhere}.kq .m.bad{color:#fca5a5;font-weight:700}
.kq summary{cursor:pointer;box-sizing:border-box;min-height:44px;padding:10px 0;font-size:14px;line-height:22px;color:#cbd5e1}.kq details{border-top:1px solid #1e2d4a;margin-top:8px}.kq .k summary b{color:#fff}
.kq li{font-size:13px;margin:6px 0;line-height:1.45;overflow-wrap:anywhere}.kq ul{margin:0;padding-left:18px}.kq li.ok{color:#9fb0cf}.kq .e{color:#9fb0cf}
.kq .kqr{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}.kq .p{border-radius:999px;background:#1e293b;color:#e2e8f0;padding:2px 9px;font-size:12px;font-weight:700}.kq .p.warn{background:#78350f;color:#fef3c7}
.kq dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 10px;margin:0 0 10px;font-size:13px}.kq dt{color:#9fb0cf}.kq dd{margin:0;overflow-wrap:anywhere}
.kq button,.kq a.b{min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;padding:0 14px;border-radius:10px;border:0;background:#1e293b;color:#fff;font-weight:800;font-size:14px;cursor:pointer;text-decoration:none}.kq button.go{background:#15803d}.kq button:disabled{opacity:.6}.kq .bt{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.kq form{display:grid;gap:8px;max-width:620px;margin:8px 0}.kq label{display:grid;gap:4px;font-size:13px;color:#9fb0cf}.kq label.ck{display:flex;align-items:center;min-height:44px;gap:10px}.kq label.ck input{width:22px;min-height:22px;height:22px}.kq input,.kq select,.kq textarea{min-height:44px;width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;padding:8px 10px;font-size:16px;font-family:inherit}
.kq .er{color:#fca5a5;font-weight:700;font-size:14px}`;
const id = (x, o = {}) => ({ 'data-testid': `kq-${x}`, ...o });
const say = (e) => humanError(e instanceof Error ? e.message : String(e), e?.code);
const opt = (o, v) => Object.entries(o).map(([k, t]) => h('option', { value: k, ...(k === v ? { selected: 'selected' } : {}) }, t));
/** Tek gönderim: kilit, hata metni formda kalır, başarıda ekran yenilenir. */
function formOf(build, send, done, okText, close) {
    const er = h('div', { class: 'er', role: 'alert', ...id('err') }), go = h('button', { type: 'submit', class: 'go', ...id('save') }, 'Kaydet'); let busy = false;
    return h('form', { onSubmit: async (e) => { e.preventDefault(); if (busy) return; er.textContent = ''; const bad = build.check(); if (bad) { er.textContent = bad; return; } busy = true; go.disabled = true;
        try { await send(); } catch (x) { er.textContent = say(x); busy = false; go.disabled = false; return; } await done(okText); } }, ...build.rows, er, h('div', { class: 'bt' }, go, h('button', { type: 'button', onClick: close }, 'Vazgeç')));
}
const noteBox = () => h('textarea', { rows: '2', maxlength: '500', ...id('note') });
const noteBad = (n) => (n.value.trim().length < 5 ? 'Nedenini kısaca yazın (en az 5 harf).' : null);
/** q: data_quality_overview · ctx: {api, done(message)} */
export function qualityPanel(q, ctx) {
    if (!q) return h('section', { class: 'kq', ...id('quality') }, h('h2', {}, 'Veri kalitesi'), h('p', { class: 's', ...id('quality-fail') }, 'Okunamadı; veri eksik mi bilinmiyor.'));
    if (!q.modules.length) return null;
    const card = (m) => {
        const slot = h('div', {}), low = m.below === true;
        const targetForm = () => { const n = h('input', { type: 'number', min: '1', max: '100', inputmode: 'numeric', value: m.threshold ?? '', ...id('target') }), note = noteBox();
            mount(slot, formOf({ rows: [h('label', {}, 'En az puan (1–100). Boş bırakılırsa hedef kalkar', n), h('label', {}, 'Neden', note)], check: () => (n.value !== '' && !(Number.isInteger(Number(n.value)) && Number(n.value) >= 1 && Number(n.value) <= 100) ? 'Hedef 1 ile 100 arasında tam sayı olmalı.' : noteBad(note)) },
                () => ctx.api.setThreshold(m.module, n.value === '' ? null : Number(n.value), note.value.trim()), ctx.done, 'Hedef kaydedildi.', () => mount(slot))); n.focus(); };
        const rule = (r) => h('li', { class: r.bad ? '' : 'ok', ...id('rule', { 'data-rule': r.rule }) }, r.checked ? `${r.title}: ${r.bad} / ${r.checked}` : `${r.title}: denetlenecek kayıt yok`, r.bad ? h('div', { class: 'e' }, r.samples.join(', ') + (r.bad > r.samples.length ? ` ve ${r.bad - r.samples.length} kayıt daha` : '')) : null,
            (r.hints ?? []).length ? h('div', { class: 'e', ...id('hint') }, 'Başka kayıtta yazan (doğrulayıp girin): ', r.hints.map((x) => `${x.label} → ${x.hint}`).join(' · ')) : null,
            r.testBad ? h('div', { class: 'e', ...id('test-samples') }, `Test kaydı, sayılmadı (${r.testBad}): ${(r.testSamples ?? []).join(', ')}`) : null);
        const part = (t, kind, x) => h('div', {}, h('div', { class: 'm' }, h('b', {}, t), ` ${x.checked ? `${scoreText(x.score)} sorunsuz` : '— denetlenecek kayıt yok'}`), h('ul', {}, ...m.rules.filter((r) => r.kind === kind).map(rule)));
        return h('article', { class: `c${low ? ' bad' : ''}`, ...id('module', { 'data-module': m.module }) }, h('div', { class: 'top' }, h('b', {}, m.title), h('span', { class: `sc${m.score === null ? ' no' : ''}`, ...id('score') }, scoreText(m.score))),
            h('div', { class: 'm' }, m.checked ? `${m.checked} denetimde ${m.bad} sorun` : 'Denetlenecek kayıt yok', m.testBad ? ` · ayrıca test kayıtlarında ${m.testBad}` : '', ` · sorumlu ${ROLE_TR[m.ownerRole] ?? m.ownerRole}`), h('div', { class: `m${low ? ' bad' : ''}`, ...id('threshold') }, m.threshold === null ? 'Hedef konmamış; görev üretmez' : `Hedef %${m.threshold}${low ? ' · altında, sorumlunun ana sayfasına görev düştü' : m.score === null ? '' : ' · tutuyor'}`),
            h('details', {}, h('summary', id('open'), m.bad ? 'Eksikleri göster' : 'Denetimleri göster'), part('Eksik bilgi:', 'MISSING', m.missing), part('Çelişki:', 'CONFLICT', m.conflict), h('div', { class: 'bt' }, h('a', { class: 'b', href: `#${m.route}` }, 'İlgili ekranı aç'), q.canSet ? h('button', { type: 'button', ...id('set-target'), onClick: targetForm }, m.threshold === null ? 'Hedef koy' : 'Hedefi değiştir') : null), slot));
    };
    return h('section', { class: 'kq', ...id('quality') }, h('h2', {}, 'Veri kalitesi'), h('p', { class: 's' }, 'Puan = sorunsuz denetim ÷ bütün denetimler. Eksik bilgiyi ve birbiriyle çelişen kayıtları sayar; kaydın doğru olup olmadığını ölçmez. Pilot ve test işaretli kayıtlar puana katılmaz, ayrı sayılır.'), h('div', { class: 'g' }, ...q.modules.map(card)), q.canSet ? testPanel(ctx) : null);
}
/** Test kaydı işareti: yalnız yetkili kişi, nedeniyle. Açılınca okunur; ada bakıp işaret önermez. */
function testPanel(ctx) {
    const box = h('div', {}); let asked = false;
    const load = async () => { mount(box, h('div', { class: 'm' }, 'Yükleniyor…')); let c; try { c = await ctx.api.testCenter(); } catch (e) { asked = false; mount(box, h('div', { class: 'er', role: 'alert', ...id('test-fail') }, say(e))); return; } show(c); };
    const show = (c) => {
        const slot = h('div', {}), kind = h('select', id('test-kind'), ...opt(TEST_KIND_TR, 'CUSTOMER')), rec = h('select', id('test-record')), note = noteBox();
        const fill = () => mount(rec, h('option', { value: '' }, 'Seçin'), ...c.records.filter((r) => r.kind === kind.value).map((r) => h('option', { value: r.id }, r.name))); kind.addEventListener('change', fill); fill();
        const add = () => mount(slot, formOf({ rows: [h('label', {}, 'Tür', kind), h('label', {}, 'Kayıt', rec), h('label', {}, 'Neden test kaydı', note)], check: () => (rec.value ? noteBad(note) : 'Kaydı seçin.') }, () => ctx.api.testMark(kind.value, rec.value, note.value.trim()), ctx.done, 'Test kaydı olarak işaretlendi.', () => mount(slot)));
        const row = (m) => { const s2 = h('div', {}), why = noteBox(); return h('li', id('test-mark'), h('b', {}, `${TEST_KIND_TR[m.kind]}: ${m.name}`), h('div', { class: 'e' }, `${m.reason}${m.by ? ` — ${m.by}` : ''}`), h('div', { class: 'bt' }, h('button', { type: 'button', ...id('test-unmark'), onClick: () => mount(s2, formOf({ rows: [h('label', {}, 'Neden kaldırılıyor', why)], check: () => noteBad(why) }, () => ctx.api.testUnmark(m.id, why.value.trim()), ctx.done, 'İşaret kaldırıldı.', () => mount(s2))) }, 'İşareti kaldır')), s2); };
        mount(box, c.marks.length ? h('ul', {}, ...c.marks.map(row)) : h('div', { class: 'm', ...id('test-none') }, 'İşaretli test kaydı yok.'), h('div', { class: 'bt' }, h('button', { type: 'button', ...id('test-add'), onClick: add }, 'Test kaydı işaretle')), slot);
    };
    return h('details', { ...id('test'), onToggle: (e) => { if (e.currentTarget.open && !asked) { asked = true; void load(); } } }, h('summary', id('test-open'), 'Test kayıtları'), h('p', { class: 's' }, 'İşaretlenen müşterinin siparişi ve iş emri, tedarikçinin satınalması ve lotu da test sayılır. Bu kayıtlar raporlara, komuta merkezine ve veri kalitesi puanına katılmaz; OEE ve makine yükü değişmez. Kayıt silinmez, çalışma ekranlarında görünmeye devam eder.'), box);
}
/** d: kpi_dictionary · ctx: {api, done(message), reportTitle(code)} */
export function dictionaryPanel(d, ctx) {
    const slot = h('div', {});
    const defineForm = (k, host) => {
        const sys = k?.origin === 'SYSTEM', inp = (n, v, t = 'input', o = {}) => h(t, { ...(t === 'textarea' ? { rows: '2', maxlength: '600' } : { type: 'text', maxlength: '120' }), ...o, ...id(`f-${n}`), value: v ?? '' });
        const roles = Object.fromEntries(Object.entries(ROLE_TR).filter(([r]) => r !== 'OPERATOR')), owner = h('select', id('f-owner'), ...opt(roles, k?.ownerRole ?? 'MANAGEMENT')), note = noteBox();
        const f = sys ? null : { title: inp('title', k?.titleTr, 'input', k ? { disabled: true } : {}), unit: inp('unit', k?.unit, 'input', k ? { disabled: true } : {}), formula: inp('formula', k?.formulaTr, 'textarea'), source: inp('source', k?.sourceTr), confidenceTr: inp('conf', k?.confidenceTr), unknown: inp('unknown', k?.unknownTr), exclusion: inp('excl', k?.exclusionTr) };
        const kind = h('select', id('f-kind'), ...opt(SOURCE_KIND_TR, k?.sourceKind ?? 'DECLARED')), conf = h('select', id('f-level'), ...opt(CONFIDENCE_TR, k?.confidence ?? 'LOW')), an = h('input', { type: 'checkbox', checked: k?.analysis === true, ...id('f-analysis') });
        const L = (t, x) => h('label', {}, t, x), names = { title: ['Gösterge adı', 2], unit: ['Birim', 1], formula: ['Formül', 5], source: ['Kaynak', 3], confidenceTr: ['Güven nedeni', 5], unknown: ['Veri yoksa kuralı', 5], exclusion: ['Pilot / test kuralı', 5] };
        const rows = [...(f ? [L('Gösterge adı', f.title), L('Birim (%, adet, gün…)', f.unit), L('Formül (nasıl hesaplanır)', f.formula), L('Kaynak (hangi kayıttan)', f.source), L('Kaynak türü', kind), L('Güven', conf), L('Güven neden bu düzeyde', f.confidenceTr), L('Veri yoksa ne yazılır', f.unknown), L('Pilot / test kayıtları nasıl dışlanır', f.exclusion), h('label', { class: 'ck' }, an, `Kaynak Excel ya da ayrı analiz: "${ANALYSIS_LABEL}" etiketi konsun`)] : []), L('Sorumlu ekip', owner), L('Neden', note)];
        const v = () => Object.fromEntries(Object.entries(f).map(([n, x]) => [n, x.value.trim()]));
        mount(host, formOf({ rows, check: () => (f ? Object.entries(names).map(([n, [t, min]]) => (f[n].value.trim().length < min ? `${t} yazılmalı.` : null)).find(Boolean) : null) ?? noteBad(note) },
            () => ctx.api.define({ code: k?.code, ownerRole: owner.value, note: note.value.trim(), ...(f ? { ...v(), sourceKind: kind.value, confidence: conf.value, analysis: an.checked } : {}) }), ctx.done, k ? 'Yeni sürüm kaydedildi.' : 'Gösterge tanımlandı.', () => mount(host)));
    };
    const item = (k) => { const box = h('div', {}), P = (t, c = '') => h('span', { class: `p ${c}` }, t);
        return h('details', { class: 'k', ...id('def', { 'data-code': k.code }) }, h('summary', {}, h('b', {}, `${k.titleTr} (${k.unit})`), h('div', { class: 'kqr' }, P(`v${k.version}`), P(SOURCE_KIND_TR[k.sourceKind]), P(`Güven ${CONFIDENCE_TR[k.confidence]}`, k.confidence === 'LOW' ? 'warn' : ''), P(`Sorumlu ${ROLE_TR[k.ownerRole] ?? k.ownerRole}`), P(freshText(k, d.now), k.lastDataAt ? '' : 'warn'), k.analysis ? analysisTag() : null)),
            h('dl', {}, ...[['Formül', k.formulaTr], ['Kaynak', k.reportCode ? `Rapor: ${ctx.reportTitle(k.reportCode)}` : k.origin === 'SYSTEM' ? 'Sunucu hesabı (ana sayfa ve Yönetim)' : k.sourceTr], ['Güven', k.confidenceTr], ['Veri yoksa', k.unknownTr], ['Pilot / test', k.exclusionTr], ['Son değişiklik', k.changedBy ? `${k.changedBy}: ${k.note}` : k.note]].flatMap(([t, x]) => [h('dt', {}, t), h('dd', {}, x ?? '—')])),
            d.canDefine ? h('div', { class: 'bt' }, h('button', { type: 'button', ...id('edit'), onClick: () => defineForm(k, box) }, k.origin === 'SYSTEM' ? 'Sorumluyu değiştir' : 'Tanımı değiştir')) : null, box); };
    return h('section', { class: 'kq', ...id('dictionary') }, h('h2', {}, 'Gösterge sözlüğü'), h('p', { class: 's' }, 'Her göstergenin formülü, kaynağı, sorumlusu ve sürümü. Tanımı olmayan gösterge yönetim panosuna eklenemez. Bu listedeki göstergeler kişi beyanı ya da sistem kaydıyla hesaplanır; tezgâhtan gelen veri (telemetri) yalnız "Beyan ile tezgâh verisi" bölümünde karşılaştırma için gösterilir.'), d.canDefine ? h('div', { class: 'bt' }, h('button', { type: 'button', ...id('new'), onClick: () => defineForm(null, slot) }, 'Yeni gösterge tanımla')) : null, slot, ...d.items.map(item));
}
