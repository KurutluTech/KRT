// KMI-077.V6-02 (K3) · Kişi beyanı ile tezgâh verisinin karşılaştırması. Ölçüm, eşik, durum ve yetki sunucuda; ekran yalnız gösterir.
// Hesaplarda beyan esastır. "Tezgâh çalışıyor" talaş kaldırıyor demek değildir; çevrim sayısı parça sayısı değildir.
import { humanError } from './errorText.js';
import { ageText } from './pulseCases.js';
import { h } from '../../../packages/ui/src/h.js';
const mount = (box, ...nodes) => box.replaceChildren(...nodes.filter(Boolean));
export const scApi = (client, session) => { const rpc = (f, a = {}) => client.rpc(f, a, session); return {
    overview: (days = 30) => rpc('source_compare_overview', { p_days: days }),
    setThreshold: (field, pct, note) => rpc('source_compare_set_threshold', { p_field: field, p_pct: pct, p_note: note }),
    setParts: (op, parts, note) => rpc('source_cycle_parts_set', { p_routing_operation: op, p_parts: parts, p_note: note }),
    decide: (id, field, decision, note, seen) => rpc('source_compare_decide', { p_compare: id, p_field: field, p_decision: decision, p_note: note, p_seen: seen ?? null }),
}; };
export const FIELD_TR = { TIME: 'Süre', QTY: 'Adet' };
export const ISSUE_TR = { WINDOW_TOO_LONG: 'İş 62 günden uzun açık kalmış', SHARED_MACHINE: 'Aynı tezgâhta aynı anda başka iş de açıkmış; tezgâh verisi hangi işe ait bilinmiyor', NO_DECLARED_TIME: 'İş, üretim vardiyası dışında ya da tezgâh duruşta iken açık görünüyor',
    LOW_COVERAGE: 'Sürenin beşte birinden fazlasında tezgâh verisi yok', COUNTER_BROKEN: 'Tezgâhın çevrim sayacı sıfırlanmış ya da atlamış', PROGRAM_UNKNOWN: 'Birden çok program çalışmış; hangisi bu işin, eşlenmemiş', PARTS_UNKNOWN: 'Bir çevrimde kaç parça çıktığı girilmemiş' };
export const DECISION_TR = { DECLARED_OK: 'Beyan doğru', MACHINE_OK: 'Tezgâh verisi doğru', UNRESOLVED: 'Nedeni bulunamadı' };
export const minutesText = (s) => { if (s === null || s === undefined) return '—'; const m = Math.round(Number(s) / 60); return m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ''}`; };
export const valueText = (field, v) => (v === null || v === undefined ? '—' : field === 'TIME' ? minutesText(v) : `${Number(v).toLocaleString('tr-TR')} adet`);
const pct = (v) => `%${Number(v).toLocaleString('tr-TR')}`;
/** Hüküm yalnız eşik varken verilir. */
export function stateText(f, threshold) {
    if (f.state === 'NOT_COMPARABLE') return `Karşılaştırılamadı: ${ISSUE_TR[f.issue] ?? 'neden bilinmiyor'}`;
    if (f.state === 'NO_THRESHOLD') return `Fark ${pct(f.diffPct)} · eşik konmamış`;
    return f.state === 'DIFF' ? `Fark ${pct(f.diffPct)} · eşiğin (%${threshold}) üstünde` : `Fark ${pct(f.diffPct)} · eşik (%${threshold}) içinde`;
}
export const SC_CSS = `
.sc{background:#0b1426;border:1px solid #243452;border-radius:14px;padding:14px;margin:14px 0;color:#e2e8f0}.sc h2{font-size:18px;margin:0 0 4px;color:#fff}.sc p,.sc .m{font-size:13px;color:#9fb0cf;margin:0 0 8px;line-height:1.45;overflow-wrap:anywhere}
.sc .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:10px;align-items:start}.sc .c{border:1px solid #243452;border-radius:12px;padding:12px;background:#0f1b33;min-width:0}.sc .c.bad{border-color:#dc2626}.sc .c>b{color:#fff;font-size:15px;overflow-wrap:anywhere}
.sc .f{border-top:1px solid #1e2d4a;padding:8px 0}.sc .v{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0}.sc .v div{font-size:12px;color:#9fb0cf}.sc .v b{display:block;font-size:17px;color:#fff}.sc .st{font-size:13px;font-weight:700;color:#cbd5e1;overflow-wrap:anywhere}.sc .st.bad{color:#fca5a5}.sc .st.ok{color:#86efac}
.sc button,.sc a.b{min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;padding:0 14px;border-radius:10px;border:0;background:#1e293b;color:#fff;font-weight:800;font-size:14px;cursor:pointer;text-decoration:none}.sc button.go{background:#15803d}.sc button:disabled{opacity:.6}.sc .bt{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}
.sc form{display:grid;gap:8px;max-width:620px;margin:8px 0}.sc label{display:grid;gap:4px;font-size:13px;color:#9fb0cf}.sc input,.sc select,.sc textarea{min-height:44px;width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;padding:8px 10px;font-size:16px;font-family:inherit}.sc .er{color:#fca5a5;font-weight:700;font-size:14px}`;
const id = (x, o = {}) => ({ 'data-testid': `sc-${x}`, ...o });
const when = (iso) => new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
const noteBox = () => h('textarea', { rows: '2', maxlength: '500', ...id('note') });
const noteBad = (n) => (n.value.trim().length < 5 ? 'Nedenini kısaca yazın (en az 5 harf).' : null);
const whole = (v, lo, hi) => /^\d+$/.test(v) && Number(v) >= lo && Number(v) <= hi;
/** Tek gönderim; hata formda kalır, girilen silinmez. */
function formOf(rows, check, send, done, okText, close) {
    const er = h('div', { class: 'er', role: 'alert', ...id('err') }), go = h('button', { type: 'submit', class: 'go', ...id('save') }, 'Kaydet'); let busy = false;
    return h('form', { onSubmit: async (e) => { e.preventDefault(); if (busy) return; er.textContent = check() ?? ''; if (er.textContent) return; busy = true; go.disabled = true;
        try { await send(); } catch (x) { er.textContent = humanError(x instanceof Error ? x.message : String(x), x?.code); busy = false; go.disabled = false; return; } await done(okText); } }, ...rows, er, h('div', { class: 'bt' }, go, h('button', { type: 'button', onClick: close }, 'Vazgeç')));
}
/** d: source_compare_overview · ctx: {api, done(message)}. d yoksa "okunamadı"; yetkisi olmayana hiç çizilmez. */
export function sourcePanel(d, ctx) {
    if (!d) return h('section', { class: 'sc', ...id('panel') }, h('h2', {}, 'Beyan ile tezgâh verisi'), h('p', id('fail'), 'Okunamadı; fark var mı bilinmiyor.'));
    if (d.allowed !== true) return null;
    const thr = Object.fromEntries(d.rules.map((r) => [r.field, r.threshold]));
    const rule = (r) => { const slot = h('div', {});
        const open = () => { const n = h('input', { type: 'text', inputmode: 'numeric', value: r.threshold ?? '', ...id('pct') }), note = noteBox();
            mount(slot, formOf([h('label', {}, 'Kabul edilen en büyük fark (%, 1–100). Boş bırakılırsa eşik kalkar', n), h('label', {}, 'Neden', note)], () => (n.value.trim() !== '' && !whole(n.value.trim(), 1, 100) ? 'Eşik 1 ile 100 arasında tam sayı olmalı.' : noteBad(note)),
                () => ctx.api.setThreshold(r.field, n.value.trim() === '' ? null : Number(n.value), note.value.trim()), ctx.done, 'Eşik kaydedildi.', () => mount(slot))); n.focus(); };
        return h('div', { ...id('rule', { 'data-field': r.field }) }, h('div', { class: 'm' }, h('b', {}, `${FIELD_TR[r.field]}: `), `hesaplarda beyan esas · ${r.threshold === null ? 'eşik konmamış; fark görünür, görev üretmez' : `eşik %${r.threshold}; üstündeki fark incelemeye düşer`}`), d.canSet ? h('div', { class: 'bt' }, h('button', { type: 'button', ...id('set'), onClick: open }, r.threshold === null ? 'Eşik koy' : 'Eşiği değiştir')) : null, slot); };
    const field = (it, f) => { const slot = h('div', {});
        const decide = () => { const s = h('select', id('decision'), h('option', { value: '' }, 'Seçin'), ...Object.entries(DECISION_TR).map(([k, t]) => h('option', { value: k }, t))), note = noteBox();
            mount(slot, formOf([h('label', {}, 'Sonuç', s), h('label', {}, 'Ne görüldü', note), h('div', { class: 'm' }, 'İki değer de olduğu gibi kalır. Beyan yanlışsa düzeltme üretim ekranından ayrıca yapılır.')], () => (s.value ? noteBad(note) : 'Sonucu seçin.'), () => ctx.api.decide(it.id, f.field, s.value, note.value.trim(), f.decisionId), ctx.done, 'İnceleme sonucu kaydedildi.', () => mount(slot))); };
        const parts = () => { const n = h('input', { type: 'text', inputmode: 'numeric', value: f.parts ?? '', ...id('parts') }), note = noteBox();
            mount(slot, formOf([h('label', {}, 'Bir çevrimde kaç parça çıkıyor (1–500)', n), h('label', {}, 'Dayanak (bağlama, program)', note), h('div', { class: 'm' }, 'Bu rota operasyonunun bütün karşılaştırmalarına uygulanır.')], () => (whole(n.value.trim(), 1, 500) ? noteBad(note) : 'Parça sayısı 1 ile 500 arasında tam sayı olmalı.'), () => ctx.api.setParts(it.routingOperationId, Number(n.value), note.value.trim()), ctx.done, 'Çevrimdeki parça sayısı kaydedildi.', () => mount(slot))); };
        const qtyNote = f.field === 'QTY' && it.cycles !== null && it.cycles !== undefined ? `${it.cycles} çevrim${f.parts ? ` × ${f.parts} parça` : ''}` : null;
        return h('div', { class: 'f', ...id('field', { 'data-field': f.field, 'data-state': f.state }) }, h('div', { class: 'v' }, h('div', {}, `${FIELD_TR[f.field]} · Beyan`, h('b', {}, valueText(f.field, f.declared))), h('div', {}, `${FIELD_TR[f.field]} · Tezgâh (telemetri)`, h('b', {}, valueText(f.field, f.machine)), qtyNote)),
            h('div', { class: `st${f.state === 'DIFF' && !f.decision ? ' bad' : f.state === 'OK' ? ' ok' : ''}`, ...id('state') }, stateText(f, thr[f.field])),
            f.decision ? h('div', { class: 'm', ...id('decided') }, `İncelendi: ${DECISION_TR[f.decision.decision] ?? f.decision.decision} — ${f.decision.note}${f.decision.by ? ` (${f.decision.by}, ${when(f.decision.at)})` : ''}`) : null,
            h('div', { class: 'bt' }, d.canDecide && f.state !== 'NOT_COMPARABLE' && !it.own ? h('button', { type: 'button', ...id('decide'), onClick: decide }, f.decision ? 'Sonucu değiştir' : 'İnceleme sonucu yaz') : null, f.field === 'QTY' && d.canParts && it.routingOperationId ? h('button', { type: 'button', ...id('set-parts'), onClick: parts }, f.parts ? 'Çevrimdeki parçayı değiştir' : 'Çevrimdeki parçayı gir') : null), slot); };
    const card = (it) => h('article', { class: `c${it.fields.some((f) => f.state === 'DIFF' && !f.decision) ? ' bad' : ''}`, ...id('item', { 'data-id': it.id }) }, h('b', {}, `${it.productCode ?? 'Ürün yazılmamış'} · Op ${it.opNo ?? '—'} · Tezgâh ${it.machineCode ?? '—'}`),
        h('div', { class: 'm' }, `İş emri ${String(it.workOrderId ?? '').slice(0, 8)} · ${when(it.from)} – ${when(it.to)}${it.program ? ` · program ${it.program.trim()}` : ''}`), ...it.fields.map((f) => field(it, f)),
        Number(it.outsideSeconds) >= 60 ? h('div', { class: 'm', ...id('outside') }, `Beyan süresinin dışında (vardiya dışı ya da duruşta) tezgâh ${minutesText(it.outsideSeconds)} daha çalışmış.`) : null,
        it.qtyChangedTo !== null && it.qtyChangedTo !== undefined ? h('div', { class: 'm', ...id('changed') }, `Beyan edilen adet kayıttan sonra değişmiş: şimdi ${it.qtyChangedTo}.`) : null, it.own && d.canDecide ? h('div', { class: 'm', ...id('own') }, 'Bu iş sizin beyanınız; sonucu başka bir yetkili yazar.') : null);
    const links = d.machines.map((m) => `${m.code} (${m.lastDataAt ? `son veri ${(() => { const a = ageText(m.lastDataAt, d.now); return a === 'az önce' ? a : `${a} önce`; })()}` : 'hiç veri yok'})`).join(', ');
    return h('section', { class: 'sc', ...id('panel') }, h('h2', {}, 'Beyan ile tezgâh verisi'), h('p', {}, 'İş bitince operatörün beyanı ile tezgâhtan gelen veri yan yana kaydedilir. Tezgâhın çalışması talaş kaldırdığı anlamına gelmez; ayar ve bekleme süresi doğal olarak fark yaratır.'),
        h('p', id('links'), `${links ? `Veri gelen tezgâhlar: ${links}. ` : 'Bağlı tezgâh yok. '}Öbür ${d.declaredOnly} tezgâhta yalnız beyan var; karşılaştırma yapılmaz.`), ...d.rules.map(rule),
        h('p', id('summary'), d.total ? `Son ${d.days} günde ${d.total} iş karşılaştırıldı · incelenmeyi bekleyen fark: ${d.open}${d.total > d.items.length ? ` · ilk ${d.items.length} iş gösteriliyor` : ''}` : `Son ${d.days} günde bağlı tezgâhta biten iş yok; karşılaştırılacak kayıt oluşmadı.`), h('div', { class: 'g' }, ...d.items.map(card)));
}
