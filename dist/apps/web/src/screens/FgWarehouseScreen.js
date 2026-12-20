// KMI-060 — Bitmiş Ürün Deposu. Mamul lotları, sevke uygunluk (kalite + HOLD + tamamlama), etiket ve sevkiyat bağlantısı.
// Kararlar sunucudadır: sevke hazır yapma kapısı (ab_fg_release_gate) ve sevkiyat açma (create_shipment) yetki/kapıyı kendisi denetler.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { FG_STATE_TR, gapText, labelGapText, lotActions, fgTotals, coverText } from '../../../../packages/domain/src/fgWarehouse.js';
import { errorText } from '../errorText.js';
const short = (id) => String(id ?? '').slice(0, 8);
export async function renderFgWarehouseScreen(container, api) {
    mount(container, h('div', { class: 'card' }, 'Yükleniyor…'));
    let data;
    try { data = await api.overview(); }
    catch (e) { mount(container, h('div', { class: 'card', 'data-testid': 'fg-root' }, h('h1', {}, 'Bitmiş Ürün Deposu'), h('div', { class: 'banner bad', 'data-testid': 'fg-error' }, errorText(e)))); return; }
    const lots = data?.lots ?? [], items = data?.items ?? [], tot = fgTotals(items);
    const redraw = () => renderFgWarehouseScreen(container, api);
    const msg = h('div', { class: 'mut', 'data-testid': 'fg-msg' });
    const run = (fn) => async () => { try { msg.className = 'mut'; msg.textContent = 'Kaydediliyor…'; await fn(); await redraw(); } catch (e) { msg.className = 'banner bad'; msg.textContent = errorText(e); } };
    const lotCard = (l) => {
        const acts = lotActions(l), why = h('input', { placeholder: 'Gerekçe (en az 3 karakter)', 'data-testid': 'fg-why' });
        const g = gapText(l.gap);
        return h('div', { class: 'card', 'data-testid': 'fg-lot', 'data-state': l.state, 'data-shippable': String(!!l.shippable), style: 'margin:6px 0;padding:8px' },
            h('b', {}, `Lot ${l.lotNo ?? short(l.id)} · ${l.productCode ?? '—'} · ${l.qty} adet`), ' ',
            h('span', { class: l.shippable ? 'chip' : 'chip warn' }, FG_STATE_TR[l.state] ?? l.state), l.isPilot ? h('span', { class: 'chip warn' }, 'TEST/PİLOT — sevke sayılmaz') : null,
            h('div', { class: 'mut' }, `Sipariş ${l.customerPo ?? '—'}${l.customerName ? ' · ' + l.customerName : ''} · termin ${l.dueDate ?? '—'} · İE ${short(l.workOrderId)} (${l.woStatus ?? '—'}) · Final kalite: ${l.finalQuality === 'APPROVED' ? 'onaylı' : l.finalQuality === 'REJECTED' ? 'RED' : 'yok'}`),
            h('div', { class: 'mut', 'data-testid': 'fg-label' }, `${l.labelCode ? `Etiket: ${l.labelCode}` : 'Etiket basılmadı.'} · Şarj: ${l.heat ?? 'kayıt yok'}`),
            l.labelGap ? h('div', { class: 'banner warn', 'data-testid': 'fg-label-gap' }, labelGapText(l.labelGap)) : null,
            l.shipmentId ? h('div', { class: 'mut', 'data-testid': 'fg-ship' }, `Sevkiyatta: ${short(l.shipmentId)} (${l.shipmentStatus ?? '—'})${l.packagingRef ? ` · paket ${l.packagingRef} · paketlenen ${l.packedQty ?? '—'}` : ' · paketleme kaydı yok'}`, l.shipmentStatus === 'DRAFT' ? [' · ', h('a', { 'data-testid': 'fg-packing-link', href: `#/paketleme?sevk=${encodeURIComponent(l.shipmentId)}` }, 'Koli / palet')] : null) : null,
            g ? h('div', { class: 'banner warn', 'data-testid': 'fg-gap' }, g) : null,
            acts.length ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' },
                acts.includes('RELEASE') || acts.includes('HOLD') ? why : null,
                acts.includes('RELEASE') ? h('button', { type: 'button', 'data-testid': 'fg-release', onClick: run(() => api.release(l.id, why.value)) }, 'Sevke hazır yap') : null,
                acts.includes('HOLD') ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'fg-hold', onClick: run(() => api.hold(l.id, why.value)) }, 'Bekletmeye al (HOLD)') : null,
                acts.includes('SHIPMENT') ? h('button', { type: 'button', 'data-testid': 'fg-shipment', onClick: run(() => api.createShipment(l.id)) }, 'Sevkiyat taslağı aç') : null,
                acts.includes('LABEL') ? h('a', { class: 'btn ghost', 'data-testid': 'fg-label-link', href: `#/etiket?tip=LOT&id=${encodeURIComponent(l.id)}&baslik=${encodeURIComponent('Mamul lot ' + (l.lotNo ?? short(l.id)))}` }, 'Lot etiketi') : null) : null);
    };
    const itemRow = (i) => h('div', { class: 'card', 'data-testid': 'fg-item', style: 'margin:6px 0;padding:8px' }, h('b', {}, `${i.productCode ?? '—'} · sipariş ${i.customerPo ?? '—'} · termin ${i.dueDate ?? '—'}`),
        h('div', { class: 'mut' }, `Sipariş ${i.qtyOrdered} · sevk edilen ${i.qtyShipped} · depoda ${i.qtyInFg} · sevke uygun ${i.qtyShippable} (etiketli ${i.qtyShippableLabelled}) · sevkiyatta ${i.qtyInShipment} · engelli ${i.qtyBlocked}`),
        h('div', { class: 'mut', 'data-testid': 'fg-cover' }, coverText(i)));
    mount(container, h('div', { class: 'card', 'data-testid': 'fg-root' }, h('h1', {}, 'Bitmiş Ürün Deposu'), msg,
        h('div', { class: 'mut', 'data-testid': 'fg-totals' }, `Sevke uygun ${tot.shippable} adet (etiketli ${tot.labelled}) · sevkiyatta ${tot.inShipment} · engelli ${tot.blocked} · kalan sevk yükümlülüğü ${tot.obligation}`),
        h('h2', {}, 'Sipariş kalemine göre sevke uygun adet'), ...(items.length ? items.map(itemRow) : [h('div', { class: 'mut' }, 'Depoda sipariş kalemine bağlı mamul yok.')]),
        h('h2', {}, 'Mamul lotları'), ...(lots.length ? lots.map(lotCard) : [h('div', { class: 'mut', 'data-testid': 'fg-empty' }, 'Depoda mamul lot yok. Lot, iş emri ekranından üretilen adetten açılır.')]),
        h('div', { class: 'mut', style: 'margin-top:8px' }, 'Sevke uygun = Final Quality onaylı + iş emri tamamlanmış + açık kalite HOLD yok + başka sevkiyatta değil. "Sevke hazır yap" bu koşullar sağlanmadan sunucu tarafından reddedilir. Ticari onay ve sevk alanına alma mevcut Ticari Onay / Sevkiyat ekranlarında yapılır.')));
}
