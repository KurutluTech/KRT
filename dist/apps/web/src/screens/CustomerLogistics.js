// KMI r72 · Müşteri kartında "Sevkiyat ve etiket bilgileri": ülke kodu, tedarikçi numaramız, etiket dili ve zorunlu alanları, sevk adresleri.
// Yazma yetkisi sunucuda (CUSTOMER_MANAGE). Ülke önerisi yalnız gösterilir; kaydetmeden yazılmaz.
import { h } from '../../../../packages/ui/src/h.js';
import { countryLabel, countryOptions, suggestCountry } from '../../../../packages/domain/src/countries.js';
import { LABEL_FIELD_TR, LABEL_LANG_TR, addressLines } from '../../../../packages/domain/src/shipTo.js';
import { errorText, isSetupPending } from '../errorText.js';
const CSS = `.cl label.f{display:block;font-size:13px;color:#cbd5e1}.cl label.f>input,.cl label.f>select{margin-top:4px}.cl .two{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));margin-top:10px}
.cl label.c{display:flex;gap:10px;align-items:center;min-height:44px;font-size:15px}.cu .cl label.c input{width:22px;min-height:22px;height:22px;flex:none}.cl .adr{border-top:1px solid #1e293b;padding:10px 0}.cl .adr div,.cl dd{overflow-wrap:anywhere}.cl dl{display:grid;grid-template-columns:minmax(120px,auto) 1fr;gap:6px 12px;margin:8px 0}.cl dt{color:#94a3b8;font-size:13px}.cl dd{margin:0}.cl h3{margin:14px 0 4px;font-size:15px;color:#fff}.cl .msg{padding:10px;border-radius:10px;margin:8px 0}`;
export async function renderCustomerLogistics(container, api, customerId) {
    let d, form = null, off = null, busy = false, note = null;
    const root = h('div', { class: 'card cl', 'data-testid': 'cl-root' });
    container.replaceChildren(root);
    const btn = (id, cls, text, onClick) => h('button', { type: 'button', class: cls, 'data-testid': id, onClick }, text);
    const inp = (id, v, max, extra = {}) => h('input', { type: 'text', value: v ?? '', maxlength: String(max), 'data-testid': id, ...extra });
    const f = (label, el) => h('label', { class: 'f' }, label, el);
    const check = (id, label, on) => { const i = h('input', { type: 'checkbox', 'data-testid': id }); i.checked = !!on; return [i, h('label', { class: 'c' }, i, label)]; };
    const countrySel = (id, v) => { const s = h('select', { 'data-testid': id }, h('option', { value: '' }, 'Ülke seçin'), ...countryOptions().map(([c, t]) => h('option', { value: c }, t))); s.value = v ?? ''; return s; };
    const load = async () => { d = await api.get(customerId); };
    async function act(fn, ok) {
        if (busy) return;
        busy = true;
        try { const r = await fn(); await load(); form = off = null; note = { ok: true, text: typeof ok === 'function' ? ok(r) : ok }; draw(); }
        catch (e) { say(false, errorText(e)); }
        finally { busy = false; }
    }
    const msg = h('div', { role: 'status', 'data-testid': 'cl-msg', hidden: true });
    const say = (ok, text) => { msg.hidden = !text; msg.className = `msg ${ok ? 'info' : 'bad'}`; msg.textContent = text ?? ''; };
    function infoView(g) {
        const sug = !g?.countryCode && d.canManage ? suggestCountry(d.countryText) : null;
        return h('div', {}, h('dl', { 'data-testid': 'cl-info' }, ...[['Ülke', g?.countryCode ? countryLabel(g.countryCode) : 'Seçilmedi'], ['Müşterideki tedarikçi numaramız', g?.ourSupplierNo ?? 'Girilmedi'], ['Etiket dili', LABEL_LANG_TR[g?.labelLanguage ?? 'TR']],
            ['Etikette zorunlu', (g?.labelRequired ?? []).map((x) => LABEL_FIELD_TR[x] ?? x).join(', ') || 'Ek zorunlu alan yok'], ...(g?.note ? [['Not', g.note]] : [])].flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
            sug ? h('div', { class: 'mut', 'data-testid': 'cl-suggest' }, `Kartta “${d.countryText}” yazıyor; önerilen: ${countryLabel(sug)}. Düzenleyip kaydedin.`) : null,
            d.canManage ? btn('cl-edit', 'ghost', g ? 'Düzenle' : 'Bilgileri gir', () => { form = { kind: 'info', g, sug }; note = null; draw(); }) : null);
    }
    function infoForm({ g, sug }) {
        const co = countrySel('cl-country', g?.countryCode ?? sug), no = inp('cl-supplier', g?.ourSupplierNo, 35), la = h('select', { 'data-testid': 'cl-lang' }, ...Object.entries(LABEL_LANG_TR).map(([k, t]) => h('option', { value: k }, t))), nt = inp('cl-note', g?.note, 500);
        la.value = g?.labelLanguage ?? 'TR';
        const req = Object.entries(LABEL_FIELD_TR).map(([k, t]) => [k, ...check(`cl-req-${k}`, t, (g?.labelRequired ?? []).includes(k))]);
        return h('div', { 'data-testid': 'cl-form' }, h('div', { class: 'two' }, f('Ülke', co), f('Müşterideki tedarikçi numaramız', no), f('Etiket dili', la), f('Not', nt)), h('h3', {}, 'Bu müşterinin etiketinde zorunlu'), h('div', { class: 'mut' }, 'İşaretli bilgi eksikse koli ve palet etiketi basılmaz.'), ...req.map((x) => x[2]),
            h('div', { class: 'row' }, btn('cl-save', 'primary', 'Kaydet', () => act(() => api.save(customerId, { countryCode: co.value, ourSupplierNo: no.value.trim(), labelLanguage: la.value, labelRequired: req.filter((x) => x[1].checked).map((x) => x[0]), note: nt.value.trim() }, g?.updatedAt),
                (r) => (r?.labelChanged ? 'Kaydedildi. Sevk adresi henüz seçilmemiş açık sevkiyatlarda basılmış etiketler yeniden basılmalı.' : r?.changed === false ? 'Değişiklik yok.' : 'Kaydedildi.'))), btn('cl-cancel', 'ghost', 'Vazgeç', () => { form = null; say(); draw(); })));
    }
    function addressForm(a) {
        const ti = inp('cl-a-title', a?.title, 60, { placeholder: 'Örn. Ana depo' }), re = inp('cl-a-recipient', a?.recipient, 80), l1 = inp('cl-a-line1', a?.line1, 80), l2 = inp('cl-a-line2', a?.line2, 80), pc = inp('cl-a-postal', a?.postalCode, 12), ci = inp('cl-a-city', a?.city, 60), co = countrySel('cl-a-country', a?.countryCode ?? d.logistics?.countryCode), un = inp('cl-a-unload', a?.unloadingPoint, 40), nt = inp('cl-a-note', a?.note, 500);
        const [df, dfl] = check('cl-a-default', 'Sevkiyatta önerilen adres', a?.isDefault);
        return h('div', { class: 'adr', 'data-testid': 'cl-a-form' }, h('h3', {}, a ? 'Adresi düzenle' : 'Yeni sevk adresi'), h('div', { class: 'two' }, f('Adresin adı', ti), f('Alıcı adı (boşsa müşteri adı)', re), f('Adres satırı 1', l1), f('Adres satırı 2', l2), f('Posta kodu', pc), f('Şehir', ci), f('Ülke', co), f('Boşaltma yeri', un), f('Not (etikete yazılmaz)', nt)), dfl,
            h('div', { class: 'row' }, btn('cl-a-save', 'primary', 'Adresi kaydet', () => {
                if (ti.value.trim().length < 2 || l1.value.trim().length < 3 || ci.value.trim().length < 2 || !co.value) return say(false, 'Adresin adı, adres satırı 1, şehir ve ülke zorunlu.');
                return act(() => api.saveAddress(customerId, a?.id, { title: ti.value.trim(), recipient: re.value.trim(), line1: l1.value.trim(), line2: l2.value.trim(), postalCode: pc.value.trim(), city: ci.value.trim(), countryCode: co.value, unloadingPoint: un.value.trim(), isDefault: df.checked, note: nt.value.trim() }, a?.updatedAt), a ? 'Adres kaydedildi. Adresi önceden seçilmiş sevkiyatlar kendiliğinden değişmez.' : 'Adres eklendi.');
            }), btn('cl-a-cancel', 'ghost', 'Vazgeç', () => { form = null; say(); draw(); })));
    }
    function addressRow(a) {
        if (form?.kind === 'address' && form.a?.id === a.id) return addressForm(a);
        const why = h('input', { type: 'text', maxlength: '500', placeholder: 'Neden (en az 5 karakter)', 'data-testid': 'cl-a-why' });
        return h('div', { class: 'adr', 'data-testid': 'cl-address', 'data-active': String(a.active) }, h('b', {}, a.title), ' ', a.isDefault ? h('span', { class: 'chip ok' }, 'Önerilen') : null, a.active ? null : h('span', { class: 'chip warn' }, 'Pasif'),
            h('div', {}, addressLines(a).join(', ')), a.unloadingPoint ? h('div', { class: 'mut' }, `Boşaltma yeri: ${a.unloadingPoint}`) : null, a.note ? h('div', { class: 'mut' }, a.note) : null,
            d.canManage ? (off === a.id ? h('div', { class: 'grid' }, why, h('div', { class: 'row' }, btn('cl-a-toggle-ok', 'primary', a.active ? 'Pasife al' : 'Aktif et', () => (why.value.trim().length < 5 ? say(false, 'Nedeni yazın (en az 5 karakter).') : act(() => api.setAddressActive(a.id, !a.active, why.value.trim()), a.active ? 'Adres pasife alındı.' : 'Adres aktif edildi.'))), btn('cl-a-toggle-no', 'ghost', 'Vazgeç', () => { off = null; say(); draw(); })))
                : h('div', { class: 'row', style: 'margin-top:6px' }, a.active ? btn('cl-a-edit', 'ghost', 'Düzenle', () => { form = { kind: 'address', a }; off = note = null; draw(); }) : null, btn('cl-a-toggle', 'ghost', a.active ? 'Pasife al' : 'Aktif et', () => { off = a.id; form = note = null; draw(); }))) : null);
    }
    function draw() {
        if (note) say(note.ok, note.text); else say();
        const list = d.addresses ?? [];
        root.replaceChildren(h('style', {}, CSS), h('h2', {}, 'Sevkiyat ve etiket bilgileri'), msg, form?.kind === 'info' ? infoForm(form) : infoView(d.logistics),
            h('h3', {}, `Sevk adresleri (${list.filter((a) => a.active).length})`), ...(list.length ? list.map(addressRow) : [h('div', { class: 'mut', 'data-testid': 'cl-no-address' }, 'Kayıtlı sevk adresi yok.')]),
            form?.kind === 'address' && !form.a ? addressForm(null) : d.canManage ? btn('cl-a-add', 'ghost', 'Sevk adresi ekle', () => { form = { kind: 'address', a: null }; off = note = null; draw(); }) : '');
    }
    try { await load(); draw(); }
    catch (e) { root.replaceChildren(h('h2', {}, 'Sevkiyat ve etiket bilgileri'), h('div', { class: 'mut', 'data-testid': 'cl-error' }, isSetupPending(e) ? 'Kurulum bekleniyor.' : `Yüklenemedi: ${errorText(e)}`)); }
}
