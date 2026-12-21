// KMI r72 · Paketleme ekranında sevk adresi. Adres elle seçilir; öneri kendiliğinden seçilmez. Basılı etiket varsa neden istenir ve etiketler yeniden basılır.
import { h } from '../../../../packages/ui/src/h.js';
import { addressText, suggestedAddress } from '../../../../packages/domain/src/shipTo.js';
import { errorText, isSetupPending } from '../errorText.js';
const BIG = 'min-height:44px;font-size:16px'; // telefonda parmakla seçilir
/** t: shipment_ship_to sonucu ya da { error }. onSet(adresId|null, neden) kaydeder. */
export function shipToPanel(t, { canEdit, onSet, onFail }) {
    const wrap = (...k) => h('div', { 'data-testid': 'st-panel' }, h('h2', {}, 'Sevk adresi'), ...k);
    if (t?.error) return isSetupPending(t.error) ? null : wrap(h('div', { class: 'banner bad', 'data-testid': 'st-error' }, `Sevk adresi yüklenemedi: ${errorText(t.error)}`));
    if (!t) return null;
    const opts = t.options ?? [], sug = suggestedAddress(opts), must = (t.required ?? []).includes('ADDRESS');
    const sel = h('select', { 'data-testid': 'st-select', style: `${BIG};max-width:100%` }, h('option', { value: '' }, 'Adres seçin'), ...opts.map((o) => h('option', { value: o.id }, `${o.title}: ${addressText(o)}${o === sug && !t.chosen ? ' (önerilen)' : ''}`)));
    if (t.addressId && opts.some((o) => o.id === t.addressId)) sel.value = t.addressId;
    const why = t.printed ? h('input', { type: 'text', maxlength: '500', placeholder: 'Neden (en az 5 karakter)', 'data-testid': 'st-why', style: `${BIG};max-width:100%` }) : null;
    const go = (id) => () => {
        if (id === undefined && !sel.value) return onFail('Önce listeden bir sevk adresi seçin.');
        if (why && why.value.trim().length < 5) return onFail('Bu sevkiyatta basılmış etiket var; adresi değiştirme nedenini yazın (en az 5 karakter).');
        return onSet(id === undefined ? sel.value : id, why ? why.value.trim() : null);
    };
    return wrap(t.chosen ? h('div', { 'data-testid': 'st-chosen' }, h('b', {}, t.chosen.title), `: ${addressText(t.chosen)}`, t.chosen.unloadingPoint ? ` · boşaltma yeri ${t.chosen.unloadingPoint}` : '')
        : h('div', { class: must ? 'banner warn' : 'mut', 'data-testid': 'st-none' }, must ? 'Sevk adresi seçilmedi. Bu müşteride adres zorunlu; seçilmeden etiket basılmaz.' : 'Sevk adresi seçilmedi. Etikete ve paket listesine adres yazılmaz.'),
        t.stale ? h('div', { class: 'banner warn', 'data-testid': 'st-stale' }, 'Müşteri kartındaki adres ya da etiket bilgisi seçimden sonra değişti. Yeni bilgiyi kullanmak için adresi yeniden seçin.') : null,
        canEdit ? (opts.length || t.chosen ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:4px' }, opts.length ? sel : null, why, opts.length ? h('button', { type: 'button', 'data-testid': 'st-set', style: BIG, onClick: go() }, t.chosen ? 'Adresi değiştir' : 'Adresi seç') : null, t.chosen ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'st-clear', style: BIG, onClick: go(null) }, 'Seçimi kaldır') : null)
            : h('div', { class: 'mut', 'data-testid': 'st-no-options' }, 'Müşteri kartında kayıtlı sevk adresi yok.')) : null,
        canEdit && t.printed ? h('div', { class: 'mut' }, 'Adres değişirse basılmış etiketler geçersiz olur; yeniden basılıp okutulur.') : null);
}
