// KMI r61 · 064 Teslimat takibi: açık kalan adet, gecikme, müşteriye ne söylendiği; sevkiyat arşivi ve paket listesi.
import { addressText } from '../../../../packages/domain/src/shipTo.js';
import { h, mount } from '../../../../packages/ui/src/h.js';
import { CHANNEL_TR, CONFIRM_TR, FILTERS, NOTICE_KIND_TR, PURPOSE_TR, SHIP_TR, isPartial, localDay, nextStep, noticeNeed, promisedDate, shippedLate, stateOf } from '../../../../packages/domain/src/deliveryTrack.js';
import { KIND_TR, packingGapText } from '../../../../packages/domain/src/shipPacking.js';
import { trDate } from '../../../../packages/domain/src/supplierRfq.js';
import { DOC_STATUS_TR, DOC_TR } from '../shipmentDocsModel.js';
import { errorText } from '../errorText.js';
import { KX_CSS, card, chip, emptyState, fold } from '../kx.js';
const CSS = `.dt{--l:1px solid #1e293b}.dt small{display:block;color:#94a3b8}.dt .stack{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}.dt .tabs,.dt .row{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.dt .row{margin-top:8px}.dt .row .f{flex:1 1 150px;min-width:0;max-width:240px}.dt .row .f.w{flex:3 1 240px;max-width:none}.dt .blk{border-top:var(--l);padding:10px 0}.dt .nums{display:flex;flex-wrap:wrap;gap:6px 18px;margin:4px 0}.dt .nums b{color:#fff}.dt .nums .bad,.dt .nums .bad b{color:#fca5a5}
.dt details.fold{width:100%;max-width:none}.dt details.fold>summary{flex-wrap:wrap}.dt summary .ttl{flex:1 1 220px;min-width:0}.dt .next{font-weight:700}.dt .doc{overflow-x:auto;max-width:100%;background:#fff;color:#000;border-radius:8px;padding:12px}
.pl{background:#fff;color:#000;font-family:system-ui,sans-serif;font-size:11pt}.pl table{border-collapse:collapse;width:100%;margin:10px 0}.pl th,.pl td{border:1px solid #777;padding:5px 7px;text-align:left;color:#000;font-size:10pt;text-transform:none;letter-spacing:0;background:#fff!important}.pl th{background:#eee!important;font-weight:700}.pl .plh{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}.pl .ttl2{font-size:17pt;font-weight:800}
@media(max-width:560px){.dt .tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.kx.dt .tabs button{min-height:44px;width:100%;padding:4px 8px;font-size:13px;line-height:1.2}}.dt-print{display:none}@media print{@page{size:A4;margin:14mm}html,body{background:#fff!important;color-scheme:light!important}body *{visibility:hidden}.dt-print,.dt-print *{visibility:visible}.dt-print{display:block;position:absolute;left:0;top:0;width:100%}.dt .noprint{display:none!important}.pl tr{break-inside:avoid}}`;
const num = (v) => Number(v).toLocaleString('tr-TR', { maximumFractionDigits: 3 });
const day = (ts) => (ts ? trDate(localDay(ts)) : '—');
const btn = (testid, cls, text, onClick, x = {}) => h('button', { type: 'button', class: cls, 'data-testid': testid, onClick, ...x }, text);
const f = (label, input, wide) => h('label', { class: `f${wide ? ' w' : ''}` }, h('span', { class: 'lbl' }, label), input);
const sel = (testid, map, first) => h('select', { 'data-testid': testid }, first ? h('option', { value: '' }, first) : null, ...Object.entries(map).map(([k, v]) => h('option', { value: k }, v)));
const reqId = () => `dt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const shipNo = (id) => String(id).slice(0, 8).toUpperCase();

/** Paket listesi belgesi. Yalnız kayıtlı sürümün içeriğini basar; fiyat yoktur. */
export function packingListDoc(l, printNo) {
    const c = l.content, t = (heads, rows) => h('table', {}, h('thead', {}, h('tr', {}, ...heads.map((x) => h('th', {}, x)))), h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((x) => h('td', {}, x ?? '—'))))));
    return h('div', { class: 'pl', 'data-testid': 'dt-doc' }, h('div', { class: 'plh' }, h('div', {}, h('div', { class: 'ttl2' }, 'PAKET LİSTESİ'), h('div', {}, 'KURUTLU TEKNOLOJİ')),
        h('div', {}, h('div', {}, h('b', {}, l.listNo)), h('div', {}, `Sürüm ${l.version} · ${day(l.createdAt)}`), printNo ? h('div', {}, `Baskı ${printNo}`) : null)),
        h('p', {}, `Müşteri: ${c.customer ?? '—'}`, h('br', {}), `Müşteri sipariş no: ${c.customerPo ?? '—'}`, h('br', {}), `Ürün: ${c.productCode ?? '—'}${c.productName ? ` · ${c.productName}` : ''}`, h('br', {}), `İrsaliye no: ${c.deliveryNoteNo ?? '—'}`, ...(c.shipTo ? [h('br', {}), h('span', { 'data-testid': 'dt-ship-to' }, `Sevk adresi: ${addressText(c.shipTo)}`), ...(c.shipTo.unloadingPoint ? [h('br', {}), `Boşaltma yeri: ${c.shipTo.unloadingPoint}`] : []), ...(c.shipTo.supplierNo ? [h('br', {}), `Tedarikçi no: ${c.shipTo.supplierNo}`] : [])] : [])),
        t(['Koli / palet', 'Palet', 'Lot · adet', 'Ölçü (cm)', 'Brüt (kg)'], (c.packages ?? []).map((p) => [`${KIND_TR[p.kind] ?? p.kind} ${p.code}`, p.parent, p.contents.map((x) => `${x.lot} · ${num(x.qty)}`).join(', ') || '—', p.dimsCm, p.grossKg == null ? null : num(p.grossKg)])),
        t(['Lot', 'Şarj no', 'Adet'], (c.lines ?? []).map((x) => [x.lot, x.heat, num(x.qty)])),
        h('p', {}, h('b', {}, `Toplam ${num(c.totalQty)} adet · ${c.boxCount} koli · ${c.palletCount} palet`), c.grossKg == null ? ' · brüt ağırlık: tartılmamış paket var' : ` · brüt ${num(c.grossKg)} kg`));
}

export async function renderDeliveryTrackScreen(container, api, opts = {}) {
    let d, view = 'all', busy = false;
    const opened = new Set();
    const banner = h('div', { 'data-testid': 'dt-banner', class: 'banner', role: 'status', hidden: true });
    const say = (kind, text) => { banner.hidden = !text; banner.className = `banner ${kind === 'error' ? 'bad' : 'ok'}`; banner.textContent = text ?? ''; if (text) banner.scrollIntoView?.({ block: 'nearest' }); };
    const body = h('div', { class: 'stack' }), printArea = h('div', { class: 'dt-print' });
    const root = h('div', { class: 'kx dt', 'data-testid': 'dt-root' }, h('style', {}, KX_CSS + CSS), h('div', { class: 'noprint' }, h('h1', {}, opts.ship ? 'Sevkiyat arşivi' : 'Teslimat takibi'),
        h('div', { class: 'mut' }, opts.ship ? 'Belgeler, paket listesi ve teslim teyidi bir arada.' : 'Açık yükümlülük = müşteriye henüz sevk edilmemiş adet. Müşteriye söylenenler burada kaydedilir; KMI mesaj göndermez, termin değişmez.'), banner, body), printArea);
    const load = () => (opts.ship ? api.archive(opts.ship) : api.overview());
    async function act(fn, ok) {
        if (busy)
            return;
        busy = true;
        try {
            const r = await fn();
            d = await load();
            draw();
            say('ok', typeof ok === 'function' ? ok(r) : ok);
        }
        catch (e) {
            say('error', errorText(e));
        }
        finally {
            busy = false;
        }
    }
    function noticeForm(i) {
        const kind = sel('dt-n-kind', NOTICE_KIND_TR), ch = sel('dt-n-channel', CHANNEL_TR), date = h('input', { type: 'date', min: d.today, 'data-testid': 'dt-n-date' }), note = h('input', { type: 'text', maxlength: '500', 'data-testid': 'dt-n-note', placeholder: 'Kiminle konuşuldu, ne söylendi' }), id = reqId(); // çift tıklama ikinci kayıt açmaz
        return fold('Müşteriye söyleneni kaydet', [h('div', { class: 'row' }, f('Ne söylendi', kind), f('Nasıl', ch), f('Söylenen tarih', date), f('Not', note, true), btn('dt-n-save', 'primary', 'Kaydet', () => {
            if (kind.value === 'NEW_DATE' && !date.value)
                return say('error', 'Müşteriye söylenen tarihi yazın.');
            if (note.value.trim().length < 5)
                return say('error', 'Not yazın (en az 5 karakter).');
            void act(() => api.notice(i.id, { kind: kind.value, channel: ch.value, toldDate: date.value, note: note.value.trim() }, id), `${i.customerPo ?? i.product}: müşteri bildirimi kaydedildi. Termin değişmedi.`);
        }))], false, 'dt-notice-form');
    }
    function shipRow(s, due) {
        const late = shippedLate(s, due), gap = s.docsGap ? errorText(new Error(s.docsGap)).replace(/\s*\[.*\]$/, '') : null;
        return h('div', { class: 'blk', 'data-testid': 'dt-ship' }, h('b', {}, `${num(s.qty)} adet · ${SHIP_TR[s.status] ?? s.status}`), h('small', {}, [s.deliveryNoteNo ? `irsaliye ${s.deliveryNoteNo}` : null, s.dispatchedAt ? `çıkış ${day(s.dispatchedAt)}` : null, s.deliveredAt ? `teslim ${day(s.deliveredAt)}` : null, s.list ? `${s.list.listNo} sürüm ${s.list.version}` : 'paket listesi yok'].filter(Boolean).join(' · ')),
            late > 0 ? chip(`${late} gün geç çıktı`, 'warn') : null, gap ? h('small', {}, gap) : null, h('div', {}, h('a', { href: `#/teslimat-takip?sevk=${s.id}`, 'data-testid': 'dt-open-archive' }, 'Arşiv ve paket listesi')));
    }
    function itemCard(i) {
        const st = stateOf(i, d.today), need = noticeNeed(i, d.today), nx = nextStep(i), p = promisedDate(i), a = i.alert;
        const n = (label, v, bad) => h('span', { class: bad ? 'bad' : '' }, `${label} `, h('b', {}, num(v)));
        const when = { LATE: [`${st.days} gün gecikti`, 'bad'], SOON: [st.days === 0 ? 'termin bugün' : `${st.days} gün kaldı`, 'warn'], OPEN: [`${st.days} gün kaldı`, 'info'], CONFIRM: ['teslim teyidi bekliyor', 'info'] }[st.key];
        const el = h('details', { class: 'fold', 'data-testid': 'dt-item', 'data-id': i.id, 'data-state': st.key, ...(opened.has(i.id) ? { open: 'open' } : {}) },
            h('summary', {}, h('span', { class: 'ttl' }, `${i.customerPo ?? '—'} · ${i.product ?? '—'}${i.customer ? ` · ${i.customer}` : ''}`), st.key === 'CONFIRM' ? null : chip(`kalan ${num(i.remaining)}`, isPartial(i) ? 'warn' : 'info'), chip(...when), need === 'NONE' ? chip('müşteriye söylenmedi', 'bad') : need === 'EXPIRED' ? chip('söylenen tarih geçti', 'bad') : null),
            h('div', { class: 'in' }, h('div', { class: 'nums' }, n('Sipariş', i.ordered), n('Üretilen', i.produced), n('Sevk', i.shipped), n('Kalan', i.remaining, st.key === 'LATE'), n('Sevke hazır', i.ready), Number(i.onHold) > 0 ? n('Beklemede', i.onHold, true) : null, Number(i.reopened) > 0 ? n('İadeyle yeniden açılan', i.reopened, true) : null),
                h('small', {}, `Termin ${trDate(i.dueDate)}${p ? ` · müşteriye söylenen ${trDate(p)}` : ''}`), h('div', { class: 'row' }, h('span', { class: 'next', 'data-testid': 'dt-next' }, nx.text), h('a', { href: nx.href }, nx.link)),
                a && st.key !== 'CONFIRM' ? h('div', { class: 'blk', 'data-testid': 'dt-alert' }, h('b', {}, 'Termin uyarısı'), h('small', {}, `${day(a.firstSeenAt)} tarihinden beri · ${a.acknowledged ? 'ilgilenen var' : 'ilgilenen yok'} · ${a.taskId ? (['OPEN', 'IN_PROGRESS'].includes(a.taskStatus) ? 'görevi açık' : 'görevi kapandı') : 'görev açılmadı'}`), ...(a.causes ?? []).map((x) => h('small', {}, `• ${x}`)), h('div', {}, h('a', { href: `#/siparis-komuta?siparis=${i.orderId}` }, 'Uyarıyı siparişte yönet'))) : null,
                i.shipments.length ? h('h3', {}, 'Sevkiyatlar') : null, ...i.shipments.map((s) => shipRow(s, i.dueDate)),
                i.notices.length ? h('h3', {}, 'Müşteriye söylenenler') : null, ...i.notices.map((x) => h('div', { class: 'blk', 'data-testid': 'dt-notice' }, h('b', {}, `${NOTICE_KIND_TR[x.kind] ?? x.kind}${x.toldDate ? ` · ${trDate(x.toldDate)}` : ''}`), h('small', {}, `${day(x.at)} · ${CHANNEL_TR[x.channel] ?? x.channel} · o gün kalan ${num(x.remaining)}`), h('div', {}, x.note))),
                d.canNotice ? noticeForm(i) : null));
        el.addEventListener('toggle', () => { if (el.open) opened.add(i.id); else opened.delete(i.id); });
        return el;
    }
    function drawList() {
        const rows = d.items.filter((i) => FILTERS[view][1](i, d.today));
        body.replaceChildren(h('div', { class: 'tabs', role: 'group', 'aria-label': 'Süz' }, ...Object.entries(FILTERS).map(([k, [label, fn]]) => btn(`dt-v-${k}`, k === view ? 'primary' : 'ghost', `${label} (${d.items.filter((i) => fn(i, d.today)).length})`, () => { view = k; draw(); }, { 'aria-pressed': String(k === view) }))),
            card({ title: 'Sipariş kalemleri', testid: 'dt-list', chip: chip(`${rows.length}`, 'info') }, rows.length ? h('div', { class: 'stack' }, ...rows.map(itemCard)) : emptyState('Burada kalem yok', d.items.length ? 'Süzgeci değiştirin.' : 'Açık teslimat yükümlülüğü yok.', 'dt-empty')));
    }
    function printForm(l) {
        const purpose = sel('dt-p-purpose', PURPOSE_TR, 'Neden basılıyor?'), note = h('input', { type: 'text', maxlength: '300', 'data-testid': 'dt-p-note' }), again = l.prints.length > 0, id = reqId();
        return h('div', { class: 'row' }, f('Baskı nedeni', purpose), f(again ? 'Yeniden baskı gerekçesi' : 'Açıklama (isteğe bağlı)', note, true), btn('dt-print', 'primary', again ? 'Yeniden yazdır' : 'Yazdır', () => {
            if (!purpose.value)
                return say('error', 'Neden basıldığını seçin. Gerekmiyorsa ekrandan bakmak yeterlidir.');
            if ((again || purpose.value === 'OPERATION') && note.value.trim().length < 5)
                return say('error', again ? 'Yeniden baskı için gerekçe yazın (en az 5 karakter).' : 'Operasyon için baskıda açıklama yazın (en az 5 karakter).');
            void act(() => api.print(l.id, purpose.value, note.value.trim(), id), (r) => { printArea.replaceChildren(packingListDoc(l, r.printNo)); try { window.print(); } catch { /* yazdırma yok */ } return `${l.listNo} sürüm ${l.version}: baskı ${r.printNo} kaydedildi.`; });
        }));
    }
    function listCard(l) {
        const prints = l.prints.map((x) => h('small', { 'data-testid': 'dt-print-row' }, `Baskı ${x.no} · ${day(x.at)} · ${(PURPOSE_TR[x.purpose] ?? x.purpose).replace(/ \(.*/, '')}${x.note ? ` · ${x.note}` : ''}`));
        return h('div', { class: 'blk', 'data-testid': 'dt-plist', 'data-current': String(l.current) }, h('b', {}, `${l.listNo} · sürüm ${l.version} `), chip(l.current ? 'güncel' : 'eski sürüm', l.current ? 'ok' : 'off'), h('small', {}, day(l.createdAt)), ...prints, fold('Belgeyi göster', [h('div', { class: 'doc' }, packingListDoc(l))], false, 'dt-show'), l.current && d.canManage ? printForm(l) : null);
    }
    function drawArchive() {
        const s = d.shipment, c = d.now, cur = d.lists.some((l) => l.current), blocked = /^(NO_PACKAGES|EMPTY_PACKAGE|LOT_NOT_FULLY_PACKED)/.test(d.gap ?? '');
        body.replaceChildren(h('a', { href: '#/teslimat-takip' }, '← Teslimat takibi'),
            card({ title: `Sevkiyat ${shipNo(s.id)}`, testid: 'dt-arch', chip: chip(SHIP_TR[s.status] ?? s.status, s.status === 'CANCELLED' ? 'bad' : 'info') }, h('div', {}, `${c.customer ?? '—'} · ${c.customerPo ?? '—'} · ${c.productCode ?? '—'}`), h('div', { class: 'nums' }, h('span', {}, 'Adet ', h('b', {}, num(c.totalQty ?? 0))), h('span', {}, 'Koli ', h('b', {}, String(c.boxCount))), h('span', {}, 'Palet ', h('b', {}, String(c.palletCount)))),
                h('small', {}, `Çıkış ${day(s.dispatchedAt)} · teslim ${day(s.deliveredAt)}`), d.confirmation ? h('small', { 'data-testid': 'dt-confirm' }, `Teslim teyidi: ${CONFIRM_TR[d.confirmation.source] ?? d.confirmation.source} · ${d.confirmation.ref}`) : null),
            card({ title: 'Fatura ve irsaliye', testid: 'dt-docs' }, ...(d.documents.length ? d.documents.map((x) => h('div', { class: 'blk', 'data-testid': 'dt-docrow' }, h('b', {}, `${DOC_TR[x.type] ?? x.type} ${x.no}`), h('small', {}, `${num(x.qty)} adet · ${DOC_STATUS_TR[x.status] ?? x.status} · ${day(x.at)}`))) : [h('div', { class: 'mut' }, 'Belge kaydı yok.')]), h('div', { class: 'row' }, h('a', { href: '#/sevkiyat-belgeleri' }, 'Sevkiyat belgeleri'))),
            card({ title: 'Paket listesi', testid: 'dt-lists' }, blocked ? h('div', { class: 'banner bad', 'data-testid': 'dt-gap' }, `${packingGapText(d.gap)} Liste, paketleme tamamlanınca çıkarılır. `, h('a', { href: `#/paketleme?sevk=${s.id}` }, 'Paketleme')) : null,
                !blocked && d.canManage && !cur ? h('div', { class: 'row' }, btn('dt-issue', 'primary', d.lists.length ? 'Değişiklik var: yeni sürüm çıkar' : 'Paket listesi çıkar', () => void act(() => api.issue(s.id), (r) => `${r.listNo} sürüm ${r.version} ${r.created ? 'çıkarıldı' : 'zaten güncel'}.`))) : null,
                d.lists.length ? h('div', {}, ...d.lists.map(listCard)) : blocked ? null : h('div', { class: 'mut' }, 'Henüz paket listesi çıkarılmadı.')));
    }
    const draw = () => (opts.ship ? drawArchive() : drawList());
    mount(container, root);
    try {
        d = await load();
        draw();
    }
    catch (e) {
        body.replaceChildren(h('div', { class: 'banner bad', 'data-testid': 'dt-load-error' }, `Yüklenemedi: ${errorText(e)}`));
    }
}
