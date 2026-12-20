// KMI r69 · Takma Adlar (KMI-082.V6-02; 006/009/024/054 V6-01). Aynı müşterinin, ürünün, takımın, tedarikçinin farklı yazılışları tek kayda bağlanır.
// Tanınmayan ad kuyruğa düşer, bağı kişi kurar. Aynı adın iki kayda bağlanmasını sunucu reddeder (entity_alias_*).
import { h, mount } from '../../../../packages/ui/src/h.js';
import { humanError } from '../errorText.js';
export const KIND_TR = { CUSTOMER: ['Müşteri', 'müşteri'], PRODUCT: ['Ürün', 'ürün'], SUPPLIER: ['Tedarikçi', 'tedarikçi'], TOOL: ['Takım', 'takım'], PERSONNEL: ['Personel', 'personel'] };
const REFUSAL_TR = { 'FORBIDDEN: ENTITY_ALIAS': 'Bu türdeki adları yönetme yetkiniz yok.', ALIAS_REQUIRED: 'Adı yazın; en az bir harf ya da rakam olmalı.', ALIAS_TOO_LONG: 'Ad çok uzun (en çok 200 karakter).', ENTITY_NOT_FOUND: 'Önce kaydı seçin.',
    ALIAS_IS_OWN_NAME: 'Bu zaten kaydın kendi adı ya da kodu; eklemeye gerek yok.', ALIAS_IS_OTHER_NAME: 'Bu ad başka bir kaydın adı ya da kodu. Takma ad yapılamaz.', ALIAS_TAKEN: 'Bu ad başka bir kayda bağlı. Önce oradaki bağı kaldırın.',
    REASON_REQUIRED: 'Nedeni yazın (en az 5 karakter).', ALIAS_STATE_CHANGED: 'Bu ad için az önce karar verilmiş. Liste yenilendi.', ALIAS_NOT_FOUND: 'Bu ad artık listede yok.' };
const errText = (e) => { const m = e instanceof Error ? e.message : String(e); return REFUSAL_TR[m] ?? humanError(m, e?.code); };
const stamp = (t) => { const d = new Date(t ?? NaN); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric' }); };
export const recordText = (r) => [r.code, r.name].filter(Boolean).join(' · ');
/** Listede arama: büyük/küçük harf, Türkçe harf ve noktalama fark etmez. */
export const fold = (x) => String(x ?? '').toLocaleLowerCase('tr').replace(/[ışğüöç]/g, (c) => 'isguoc'['ışğüöç'.indexOf(c)]).replace(/[^a-z0-9]/g, '');
const CSS = `
.takm{max-width:980px;margin:0 auto;color:#e8eefc;padding:0 2px}.takm h1{font-size:20px;margin:0 0 4px;color:#fff}.takm h2{font-size:16px;margin:20px 0 8px;color:#fff}.takm .sub,.takm .mut{color:#9fb0cf;font-size:13px;margin:0;overflow-wrap:anywhere}
.takm .kinds{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.takm .kinds button{background:#1e293b;color:#e2e8f0}.takm .kinds button[aria-pressed=true]{background:#1d4ed8;color:#fff}
.takm .c{border:1px solid #243452;border-left:6px solid #f59e0b;border-radius:14px;background:#0f1a30;padding:12px 14px;margin:10px 0}.takm .c>b{font-size:17px;color:#fff;overflow-wrap:anywhere}.takm .c .mut{margin:4px 0 10px}
.takm .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.takm .empty{border:1px dashed #334155;border-radius:12px;padding:14px;color:#cbd5e1;font-size:14px}
.takm details{border:1px solid #243452;border-radius:12px;background:#0f1a30;margin:10px 0;padding:0 14px}.takm .c details{margin:10px 0 0;background:#0b1426}.takm summary{cursor:pointer;box-sizing:border-box;min-height:44px;line-height:20px;padding:12px 0;font-weight:700;color:#e2e8f0}
.takm details>.row,.takm form{display:flex;flex-wrap:wrap;gap:8px;padding-bottom:12px;margin:0}.takm ul{list-style:none;margin:0;padding:0 0 10px}.takm li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;border-top:1px solid #1e2c48;padding:9px 0;font-size:14px;overflow-wrap:anywhere}.takm li>b{color:#fff}.takm li>span{flex:1 1 180px;min-width:0}
.takm input,.takm select{flex:1 1 200px;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0b1222;color:#fff;padding:8px 10px;font-size:16px}
.takm button,.takm a.btn{min-height:44px;box-sizing:border-box;padding:8px 16px;border-radius:10px;border:0;background:#1d4ed8;color:#fff;font-weight:800;font-size:14px;cursor:pointer;text-align:left;max-width:100%;overflow-wrap:anywhere;display:inline-flex;align-items:center;text-decoration:none}.takm button.sec{background:#1e293b;color:#e2e8f0}.takm button:disabled{opacity:.5}
.takm .msg{border-radius:12px;padding:10px 14px;margin:10px 0;font-weight:700;background:#14532d;color:#dcfce7}.takm .msg.bad{background:#7f1d1d;color:#fee2e2}`;
export async function renderAliasesScreen(container, api, state = {}) {
    const head = () => [h('style', {}, CSS), h('h1', { 'data-testid': 'al-heading' }, 'Takma Adlar'), h('p', { class: 'sub' }, 'Aynı kaydın belgelerde ve sahada geçen farklı yazılışları. Bağladığınız ad, sipariş önerisinde ve ürün aramasında tanınır.')];
    if (!state.notice && !state.error) mount(container, h('div', { class: 'takm' }, ...head(), h('p', { class: 'sub' }, 'Yükleniyor…')));
    let c;
    try { c = await api.center(state.kind ?? null); }
    catch (e) { mount(container, h('div', { class: 'takm', 'data-testid': 'al-root' }, ...head(), h('div', { class: 'msg bad', role: 'alert', 'data-testid': 'al-load-error' }, `Liste okunamadı; “bekleyen yok” anlamına gelmez. ${errText(e)}`))); return; }
    const go = (next) => renderAliasesScreen(container, api, { kind: c.kind, ...next }), [, adi] = KIND_TR[c.kind] ?? ['', 'kayıt'];
    // Ret olursa yazılan silinmez: yalnız satır durumu değiştiyse liste yenilenir.
    const msg = h('div', { class: `msg${state.error ? ' bad' : ''}`, role: state.error ? 'alert' : 'status', 'data-testid': 'al-message', ...(state.notice || state.error ? {} : { hidden: '' }) }, state.error ?? state.notice ?? '');
    let busy = false;
    const run = async (fn, done) => {
        if (busy) return; busy = true;
        try { await fn(); await go({ notice: done }); }
        catch (e) {
            const t = errText(e);
            if (['ALIAS_STATE_CHANGED', 'ALIAS_NOT_FOUND'].includes(e?.message)) return void go({ error: t });
            msg.className = 'msg bad'; msg.setAttribute('role', 'alert'); msg.textContent = t; msg.hidden = false; msg.scrollIntoView?.({ block: 'center' });
        } finally { busy = false; }
    };
    const picker = (testid) => h('select', { 'data-testid': testid, 'aria-label': `Bağlanacak ${adi}` }, h('option', { value: '' }, `— ${adi} seçin —`), ...c.records.map((r) => h('option', { value: r.id }, recordText(r))));
    const why = (testid) => h('input', { type: 'text', maxlength: 300, 'data-testid': testid, 'aria-label': 'Neden', placeholder: 'Neden (en az 5 karakter)' });
    const label = (id) => { const r = c.records.find((x) => x.id === id); return r ? recordText(r) : 'kayda'; };
    const card = (a) => {
        const sel = picker('al-pick'), neden = why('al-reject-reason'), link = (id) => run(() => api.decide(a.id, 'LINK', id, null), `“${a.alias}” → ${label(id)}`);
        return h('article', { class: 'c', 'data-testid': 'al-pending', 'data-id': a.id }, h('b', {}, a.alias),
            h('p', { class: 'mut' }, [a.source === 'ORDER_IMPORT' ? 'Müşteri siparişinde geçti' : 'Elle eklendi', a.context, `${a.seenCount} kez`, `son ${stamp(a.lastSeenAt)}`].filter(Boolean).join(' · ')),
            a.suggestions.length ? h('div', { class: 'row' }, ...a.suggestions.map((s) => h('button', { type: 'button', 'data-testid': 'al-suggest', onClick: () => void link(s.id) }, `${recordText(s)}${s.chosen ? ' (siparişte seçilen)' : ''} — bağla`))) : h('p', { class: 'mut' }, 'Benzer kayıt bulunamadı.'),
            h('details', {}, h('summary', {}, a.suggestions.length ? 'Başka kayıt seç ya da kullanma' : 'Kayıt seç ya da kullanma'),
                h('div', { class: 'row' }, sel, h('button', { type: 'button', 'data-testid': 'al-link', onClick: () => void link(sel.value || null) }, 'Seçilene bağla')),
                h('div', { class: 'row' }, neden, h('button', { type: 'button', class: 'sec', 'data-testid': 'al-reject', onClick: () => void run(() => api.decide(a.id, 'REJECT', null, neden.value.trim()), `“${a.alias}” kullanılmayacak.`) }, 'Bu ad kullanılmaz'))));
    };
    const ad = h('input', { type: 'text', maxlength: 200, 'data-testid': 'al-new', 'aria-label': 'Takma ad', placeholder: 'Takma ad' }), hedef = picker('al-new-pick');
    const ekle = (e) => { e.preventDefault(); void run(() => api.add(c.kind, ad.value.trim(), hedef.value || null), `“${ad.value.trim()}” → ${label(hedef.value)}`); };
    const list = h('ul', { 'data-testid': 'al-active' }), ara = h('input', { type: 'search', 'data-testid': 'al-search', 'aria-label': 'Bağlı adlarda ara', placeholder: 'Bağlı adlarda ara' });
    const satir = (a) => {
        const li = h('li', { 'data-testid': 'al-row', 'data-id': a.id }, h('b', {}, a.alias), h('span', {}, `→ ${recordText(a)}${a.entityActive ? '' : ' (pasif kayıt)'}`), h('button', { type: 'button', class: 'sec', 'data-testid': 'al-unlink', onClick: () => {
            const n = why('al-unlink-reason'); li.replaceChildren(h('b', {}, a.alias), n, h('button', { type: 'button', 'data-testid': 'al-unlink-ok', onClick: () => void run(() => api.decide(a.id, 'REVOKE', null, n.value.trim()), `“${a.alias}” bağı kaldırıldı.`) }, 'Bağı kaldır')); n.focus(); } }, 'Kaldır'));
        return li;
    };
    const ciz = () => { const q = fold(ara.value), l = c.active.filter((a) => !q || fold(a.alias).includes(q) || fold(a.code).includes(q) || fold(a.name).includes(q)); list.replaceChildren(...(l.length ? l.map(satir) : [h('li', { class: 'mut' }, c.active.length ? 'Aramaya uyan ad yok.' : 'Henüz bağlı ad yok.')])); };
    ara.addEventListener('input', ciz); ciz();
    mount(container, h('div', { class: 'takm', 'data-testid': 'al-root' }, ...head(),
        h('div', { class: 'kinds', role: 'group', 'aria-label': 'Kayıt türü' }, ...c.kinds.map((k) => h('button', { type: 'button', 'data-testid': 'al-kind', 'data-kind': k.kind, 'aria-pressed': String(k.kind === c.kind), onClick: () => void renderAliasesScreen(container, api, { kind: k.kind }) }, `${KIND_TR[k.kind]?.[0] ?? k.kind}${k.pending ? ` · ${k.pending} bekliyor` : ''}`))),
        msg,
        h('h2', {}, `Karar bekleyen adlar · ${c.pending.length}`), ...(c.pending.length ? c.pending.map(card) : [h('div', { class: 'empty', 'data-testid': 'al-empty' }, 'Karar bekleyen ad yok. Siparişte tanınmayan bir ad geçerse buraya düşer.')]),
        h('details', { 'data-testid': 'al-add' }, h('summary', {}, 'Takma ad ekle'), h('form', { onSubmit: ekle }, ad, hedef, h('button', { type: 'submit', 'data-testid': 'al-add-ok' }, 'Ekle'))),
        c.cards ? h('div', { class: 'c', 'data-testid': 'al-cards' }, h('b', {}, 'GEÇKO kartları'), h('p', { class: 'mut' }, `${c.cards.linked} kart bir kişiye bağlı · ${c.cards.unmatched} kart bağlanmamış${c.cards.disabled ? ` · ${c.cards.disabled} kart kapalı` : ''}`), h('a', { class: 'btn', href: '#/giris-cikis' }, 'Kartları Giriş-Çıkış ekranında bağla')) : null,
        h('h2', {}, `Bağlı adlar · ${c.active.length}`), c.active.length > 5 ? h('div', { class: 'row' }, ara) : null, list,
        c.rejected.length ? h('details', { 'data-testid': 'al-rejected' }, h('summary', {}, `Kullanılmayan adlar · ${c.rejected.length}`), h('ul', {}, ...c.rejected.map((a) => h('li', {}, h('b', {}, a.alias), h('span', {}, [a.reason, `${a.seenCount} kez görüldü`].filter(Boolean).join(' · ')))))) : null));
}
