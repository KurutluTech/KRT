// KMI r58 · 053 Tedarikçi teklifleri: onaylı talep → teklif isteği → gelen teklifler → kıyas → TASLAK sipariş.
// Hiçbir şey tedarikçiye otomatik gönderilmez; sipariş onayı ayrı kişidedir (Onaylar ekranı).
import { h, mount } from '../../../../packages/ui/src/h.js';
import { encodeQr, qrToSvg } from '../../../../packages/ui/src/qr.js';
import { scanUrl, rfqPayload } from '../../../../packages/domain/src/stationLink.js';
import { PO_TR, REASON_TR, compareRfq, quoteLines, reasonNeed, trDate } from '../../../../packages/domain/src/supplierRfq.js';
import { errorText } from '../errorText.js';
import { KX_CSS, card, chip, emptyState, fold } from '../kx.js';
const CSS = `.rfq .pick{display:grid;gap:4px;max-height:280px;overflow:auto;border:1px solid #1e293b;border-radius:12px;padding:8px}.rfq .pick label{display:flex;gap:8px;align-items:center;font-size:14px;min-height:40px}
.rfq .two{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr))}.rfq input[type=checkbox]{width:22px;height:22px;flex:none}
.rfq td.best{background:rgba(21,128,61,.22)}.rfq td .p{font-weight:700;color:#fff;white-space:nowrap}.rfq td small{display:block;color:#94a3b8}.rfq td small.late{color:#fca5a5}
.rfq .ql{display:grid;gap:8px;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr);align-items:end;border-top:1px solid #1e293b;padding:8px 0}.rfq .inv{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-top:1px solid #1e293b;padding:8px 0}.rfq .inv b{flex:1 1 160px}
@media (max-width:600px){.rfq .ql{grid-template-columns:1fr 1fr}.rfq .ql>:first-child{grid-column:1/-1}}
.rfq-print{display:none}@media print{@page{size:A4;margin:14mm}html,body{background:#fff!important;color-scheme:light!important}body *{visibility:hidden}.rfq-print,.rfq-print *{visibility:visible}.rfq-print{display:block;position:absolute;left:0;top:0;width:100%;background:#fff;color:#000;font-family:system-ui,sans-serif;font-size:11pt}.rfq .noprint{display:none!important}}
.rfq-print table{border-collapse:collapse;width:100%;margin:10px 0}.rfq-print th,.rfq-print td{border:1px solid #777;padding:6px 8px;text-align:left;color:#000;font-size:10.5pt;text-transform:none;letter-spacing:0;background:#fff!important}.rfq-print th{background:#eee!important;font-weight:700}`;
const num = (v, d = 4) => Number(v).toLocaleString('tr-TR', { maximumFractionDigits: d });
const money = (v, cur) => `${Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} ${cur}`;
const ST = { OPEN: ['Açık', 'info'], CLOSED: ['Sonuçlandı', 'ok'], CANCELLED: ['İptal', 'off'] };
const btn = (testid, cls, text, onClick, x = {}) => h('button', { type: 'button', class: cls, 'data-testid': testid, onClick, ...x }, text);
const f = (label, input) => h('label', { class: 'f' }, h('span', { class: 'lbl' }, label), input);
const inp = (testid, x = {}) => h('input', { type: 'text', 'data-testid': testid, autocomplete: 'off', ...x });
const checks = (name, items, text) => items.map((x) => { const box = h('input', { type: 'checkbox', 'data-testid': name, value: x.id }); return { id: x.id, box, el: h('label', {}, box, h('span', {}, text(x))) }; });
const chosen = (xs) => xs.filter((x) => x.box.checked).map((x) => x.id);

/** Tedarikçiye verilecek belge: fiyat, diğer tedarikçiler, iç gerekçe ve müşteri bilgisi YOKTUR. */
export function rfqDocument(rfq, invite) {
    const qr = h('div', { 'data-testid': 'rfq-doc-qr' });
    qr.innerHTML = qrToSvg(encodeQr(scanUrl(rfqPayload(rfq.rfqNo)), 'M'), 28);
    return h('div', { class: 'rfq-print', 'data-testid': 'rfq-doc' }, h('div', { style: 'display:flex;justify-content:space-between;gap:16px' }, h('div', {}, h('div', { style: 'font-weight:700' }, 'KURUTLU'), h('div', { style: 'font-size:18pt;font-weight:800' }, 'TEKLİF İSTEĞİ'), h('div', {}, `Belge no: ${rfq.rfqNo}`), h('div', {}, `Tarih: ${trDate(rfq.createdAt)}`), h('div', {}, `Tedarikçi: ${invite.name}`), rfq.replyBy ? h('div', {}, `Son cevap: ${trDate(rfq.replyBy)}`) : null), qr),
        h('table', {}, h('thead', {}, h('tr', {}, ...['Talep no', 'Malzeme', 'Miktar', 'İstenen tarih', 'Birim fiyat', 'Termin (gün)'].map((x) => h('th', {}, x)))), h('tbody', {}, ...rfq.lines.map((l) => h('tr', {}, h('td', {}, l.requestNo), h('td', {}, l.materialCode), h('td', {}, num(l.qty)), h('td', {}, trDate(l.neededBy)), h('td', {}, ''), h('td', {}, ''))))),
        rfq.supplierNote ? h('p', {}, `Not: ${rfq.supplierNote}`) : null, h('p', {}, 'Para birimi: ……………   Teklif geçerlilik tarihi: ……………   Teklif no: ……………'), h('p', {}, 'Bu belge yalnız fiyat ve termin sorar; sipariş değildir.'));
}

export async function renderSupplierRfqScreen(container, api, opts = {}) {
    let d;
    const banner = h('div', { 'data-testid': 'rfq-banner', class: 'banner', role: 'status', hidden: true });
    const say = (kind, text) => { banner.hidden = !text; banner.className = `banner ${kind === 'error' ? 'bad' : 'ok'}`; banner.textContent = text ?? ''; if (text) banner.scrollIntoView?.({ block: 'nearest' }); };
    const printArea = h('div', {});
    let openNo = opts.no ?? null, busy = false;
    const root = h('div', { class: 'kx rfq', 'data-testid': 'rfq-root' });
    // Hata olursa form yazılanlarla yerinde kalır; yalnız başarıda sayfa yenilenir.
    async function act(fn, ok, no) {
        if (busy)
            return;
        busy = true;
        try {
            const r = await fn();
            openNo = no ?? r?.rfqNo ?? openNo;
            d = await api.overview();
            draw();
            say('ok', ok);
        }
        catch (e) {
            say('error', errorText(e));
        }
        finally {
            busy = false;
        }
    }
    function createCard() {
        const reqs = checks('rfq-req', d.ready, (r) => `${r.requestNo} · ${r.materialCode} · ${num(r.qty)}${r.neededBy ? ` · ${trDate(r.neededBy)}` : ''}`);
        const sups = checks('rfq-sup', d.suppliers, (s) => s.name);
        const by = inp('rfq-reply', { type: 'date', min: d.today }), note = inp('rfq-note', { maxlength: '500', placeholder: 'ör. malzeme sertifikası isteriz' });
        return card({ title: 'Yeni teklif isteği', testid: 'rfq-create', chip: chip(`${d.ready.length} hazır talep`, d.ready.length ? 'info' : 'off') }, !d.ready.length ? emptyState('Teklif istenecek talep yok', 'Onaylanmış ve açık teklif isteğinde olmayan talepler burada görünür.')
            : h('div', { class: 'stack' }, h('div', { class: 'two' }, h('div', {}, h('b', {}, '1. Talepler'), h('div', { class: 'pick' }, ...reqs.map((x) => x.el))), h('div', {}, h('b', {}, '2. Tedarikçiler'), d.suppliers.length ? h('div', { class: 'pick' }, ...sups.map((x) => x.el)) : h('div', { class: 'mut' }, 'Aktif tedarikçi yok. ', h('a', { href: '#/tedarikciler' }, 'Tedarikçi kartı açın')))),
                h('div', { class: 'two' }, f('Son cevap tarihi (isteğe bağlı)', by), f('Tedarikçiye not (belgede görünür)', note)), h('div', {}, btn('rfq-create-btn', 'primary', 'Teklif isteğini aç', () => {
                    const r = chosen(reqs), s = chosen(sups);
                    if (!r.length)
                        return say('error', 'En az bir talep seçin.');
                    if (!s.length)
                        return say('error', 'En az bir tedarikçi seçin.');
                    void act(() => api.create(r, s, by.value, note.value.trim()), 'Teklif isteği açıldı. Belgeyi yazdırıp tedarikçiye kendiniz gönderin.');
                }))));
    }
    function inviteRow(rfq, i) {
        const has = rfq.quotes.some((q) => q.supplierId === i.supplierId);
        return h('div', { class: 'inv', 'data-testid': 'rfq-invite' }, h('b', {}, i.name), chip(has ? 'Teklif geldi' : i.sentAt ? `Gönderildi ${trDate(i.sentAt)}` : 'Gönderilmedi', has ? 'ok' : i.sentAt ? 'info' : 'warn'),
            rfq.status === 'OPEN' ? btn('rfq-print', 'ghost', 'Belgeyi yazdır', () => { printArea.replaceChildren(rfqDocument(rfq, i)); window.print(); }) : null,
            rfq.status === 'OPEN' && d.canManage && !i.sentAt ? btn('rfq-sent', 'ghost', 'Gönderdim', () => void act(() => api.markSent(rfq.id, i.supplierId), `${i.name}: gönderildi olarak işaretlendi.`, rfq.rfqNo)) : null);
    }
    function quoteForm(rfq) {
        const sup = h('select', { 'data-testid': 'rfq-q-sup' }, h('option', { value: '' }, '— tedarikçi seçin —'), ...rfq.invites.map((i) => h('option', { value: i.supplierId }, i.name)));
        const cur = h('select', { 'data-testid': 'rfq-q-cur' }, ...['TRY', 'EUR', 'USD', 'GBP'].map((c) => h('option', { value: c }, c)));
        const valid = inp('rfq-q-valid', { type: 'date', min: d.today }), ref = inp('rfq-q-ref', { maxlength: '80' }), note = inp('rfq-q-note', { maxlength: '500' });
        const ls = rfq.lines.filter((l) => l.status === 'APPROVED').map((l) => ({ l, price: inp('rfq-q-price', { inputmode: 'decimal', placeholder: 'boş = teklif yok', 'aria-label': `${l.materialCode} birim fiyat` }), lead: inp('rfq-q-lead', { inputmode: 'numeric', placeholder: 'gün', 'aria-label': `${l.materialCode} termin` }) }));
        const clientId = `rfq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; // çift tıklama ikinci teklif açmaz
        return fold('Gelen teklifi gir', [h('div', { class: 'stack' }, h('div', { class: 'two' }, f('Tedarikçi', sup), f('Para birimi', cur), f('Geçerlilik tarihi (isteğe bağlı)', valid), f('Tedarikçinin teklif no’su', ref)), h('div', {}, ...ls.map((x) => h('div', { class: 'ql' }, h('div', {}, h('b', {}, x.l.materialCode), h('div', { class: 'mut' }, `${x.l.requestNo} · ${num(x.l.qty)}`)), f('Birim fiyat', x.price), f('Termin (gün)', x.lead)))), f('Not', note), h('div', {}, btn('rfq-q-save', 'primary', 'Teklifi kaydet', () => {
            if (!sup.value)
                return say('error', 'Tedarikçiyi seçin.');
            const r = quoteLines(ls.map((x) => ({ requestId: x.l.requestId, label: x.l.materialCode, price: x.price.value, lead: x.lead.value })));
            if (r.error)
                return say('error', r.error);
            void act(() => api.recordQuote({ rfq: rfq.id, supplier: sup.value, currency: cur.value, lines: r.lines, validUntil: valid.value, ref: ref.value.trim(), note: note.value.trim(), clientId }), 'Teklif kaydedildi.', rfq.rfqNo);
        })), h('div', { class: 'mut' }, 'Aynı tedarikçi yeniden teklif verirse tekrar girin: eskisi silinmez, kıyasta sonuncusu kullanılır.'))], false, 'rfq-quote-form');
    }
    function compare(rfq) {
        const c = compareRfq(rfq, d.today), can = d.canManage && rfq.status === 'OPEN';
        if (!c.columns.length)
            return emptyState('Henüz teklif girilmedi', 'Teklifler geldikçe fiyat ve termin burada yan yana görünür.', 'rfq-noquote');
        const picks = new Map(), reason = inp('rfq-reason', { maxlength: '500', placeholder: 'ör. termin daha kısa' });
        const selected = () => [...picks].filter(([, b]) => b.checked).map(([id]) => id);
        const cell = (x) => !x ? h('td', {}, h('small', {}, 'teklif yok')) : h('td', { class: x.cheapest ? 'best' : '', 'data-testid': 'rfq-cell' }, h('span', { class: 'p' }, money(x.unitPrice, x.currency)), x.cheapest ? h('small', { style: 'color:#86efac' }, 'en ucuz') : null, h('small', {}, `toplam ${money(x.total, x.currency)}`), h('small', { class: x.late ? 'late' : '' }, x.leadDays === null ? 'termin yazılmamış' : `${x.leadDays} gün → ${trDate(x.arrival)}${x.late ? ' · geç kalır' : ''}`));
        const rows = c.rows.map((r) => {
            const box = can && r.open ? h('input', { type: 'checkbox', 'data-testid': 'rfq-pick', 'aria-label': `${r.line.materialCode} seç` }) : null;
            if (box)
                picks.set(r.line.requestId, box);
            const win = r.award ? rfq.quotes.find((q) => q.id === r.award.quoteId) : null;
            return h('tr', { 'data-testid': 'rfq-row' }, can ? h('td', {}, box) : null, h('td', {}, h('b', {}, r.line.materialCode), h('small', {}, `${r.line.requestNo} · ${num(r.line.qty)}`), h('small', {}, `istenen: ${trDate(r.line.neededBy)}`), r.mixed ? h('small', { class: 'late' }, 'farklı para birimi: kıyaslanmaz') : null,
                r.award ? h('small', { style: 'color:#86efac', 'data-testid': 'rfq-award' }, `Seçildi: ${rfq.invites.find((i) => i.supplierId === win?.supplierId)?.name ?? '—'} · sipariş ${PO_TR[r.award.poStatus] ?? r.award.poStatus}${r.award.reason ? ` · ${r.award.reason}` : ''}`) : r.line.status === 'CONVERTED' ? h('small', {}, 'Bu talep başka yoldan siparişe dönüştü') : null), ...r.cells.map(cell));
        });
        const award = (q) => {
            const ids = selected();
            if (!ids.length)
                return say('error', 'Önce soldan kalem işaretleyin.');
            if (c.rows.some((r) => ids.includes(r.line.requestId) && !r.cells.some((x) => x?.quoteId === q.id)))
                return say('error', `${q.name} işaretli kalemlerin hepsine fiyat vermemiş.`);
            const need = reasonNeed(c, q.id, ids);
            if (need && reason.value.trim().length < 5) {
                reason.focus?.();
                return say('error', `${REASON_TR[need]} Seçim gerekçesini yazın (en az 5 karakter).`);
            }
            void act(() => api.award(rfq.id, q.id, ids, reason.value.trim()), `${q.name} için taslak sipariş açıldı. Satınalma ekranından onaya gönderin; onayı başka biri verir.`, rfq.rfqNo);
        };
        return h('div', { class: 'stack' }, h('div', { class: 'tw' }, h('table', { 'data-testid': 'rfq-compare' }, h('thead', {}, h('tr', {}, can ? h('th', {}, 'Seç') : null, h('th', {}, 'Kalem'), ...c.columns.map((q) => h('th', { 'data-testid': 'rfq-col' }, q.name, h('small', { style: 'display:block;text-transform:none' }, `${q.revision}. teklif${q.supplierRef ? ` · ${q.supplierRef}` : ''}`), h('small', { style: `display:block;text-transform:none${q.expired ? ';color:#fca5a5' : ''}` }, q.expired ? `süresi doldu ${trDate(q.validUntil)}` : q.validUntil ? `geçerli: ${trDate(q.validUntil)}` : 'geçerlilik yazılmamış'))))), h('tbody', {}, ...rows),
            can ? h('tfoot', {}, h('tr', {}, h('td', {}), h('td', {}, 'İşaretli kalemleri seç:'), ...c.columns.map((q) => h('td', {}, btn('rfq-award-btn', 'primary', 'Taslak sipariş aç', () => award(q), q.expired ? { disabled: true } : {}))))) : null)),
            can ? f('Seçim gerekçesi (en ucuz değilse, tek teklifse veya para birimi farklıysa zorunlu)', reason) : null, c.columns.some((q) => q.note) ? h('div', { class: 'mut' }, ...c.columns.filter((q) => q.note).map((q) => h('div', {}, `${q.name}: ${q.note}`))) : null);
    }
    function rfqCard(rfq) {
        const can = d.canManage && rfq.status === 'OPEN', late = rfq.status === 'OPEN' && rfq.replyBy && rfq.replyBy < d.today, st = ST[rfq.status] ?? [rfq.status, ''];
        const rest = d.suppliers.filter((s) => !rfq.invites.some((i) => i.supplierId === s.id));
        const add = h('select', { 'data-testid': 'rfq-add-sup' }, h('option', { value: '' }, '— tedarikçi ekle —'), ...rest.map((s) => h('option', { value: s.id }, s.name)));
        const why = inp('rfq-cancel-why', { placeholder: 'iptal gerekçesi' });
        const n = new Set(rfq.quotes.map((q) => q.supplierId)).size;
        const el = h('details', { class: 'fold', 'data-testid': 'rfq-item', 'data-no': rfq.rfqNo, ...(rfq.rfqNo === openNo ? { open: 'open' } : {}) }, h('summary', {}, `${rfq.rfqNo} · ${rfq.lines.length} kalem · ${n}/${rfq.invites.length} teklif`, chip(st[0], st[1]), late ? chip('cevap süresi geçti', 'bad') : null), h('div', { class: 'in stack' }, h('div', { class: 'mut' }, `Açılış ${trDate(rfq.createdAt)}${rfq.replyBy ? ` · son cevap ${trDate(rfq.replyBy)}` : ''}${rfq.supplierNote ? ` · not: ${rfq.supplierNote}` : ''}${rfq.closeReason ? ` · iptal: ${rfq.closeReason}` : ''}`), compare(rfq), can ? quoteForm(rfq) : null, h('div', {}, h('b', {}, 'Tedarikçiler'), ...rfq.invites.map((i) => inviteRow(rfq, i))),
            can && rest.length ? h('div', { class: 'row' }, h('div', { class: 'grow' }, add), btn('rfq-add-btn', 'ghost', 'Ekle', () => (add.value ? void act(() => api.invite(rfq.id, add.value), 'Tedarikçi eklendi.', rfq.rfqNo) : say('error', 'Tedarikçiyi seçin.')))) : null,
            can ? fold('Teklif isteğini iptal et', [h('div', { class: 'row' }, h('div', { class: 'grow' }, why), btn('rfq-cancel-btn', 'danger', 'İptal et', () => (why.value.trim().length < 5 ? say('error', 'İptal gerekçesi yazın (en az 5 karakter).') : void act(() => api.cancel(rfq.id, why.value.trim()), 'Teklif isteği iptal edildi; talepler yeniden hazır.', rfq.rfqNo))))], false, 'rfq-cancel') : null));
        return el;
    }
    function draw() {
        const missing = opts.no && !d.rfqs.some((r) => r.rfqNo === opts.no);
        root.replaceChildren(h('style', {}, KX_CSS + CSS), h('div', { class: 'noprint' }, h('div', { class: 'page-head' }, h('div', { class: 'ttl' }, h('h1', { 'data-testid': 'rfq-heading' }, 'Tedarikçi Teklifleri'), h('div', { class: 'mut' }, 'Onaylı talep → teklif iste → gelen fiyatları kıyasla → taslak sipariş. Sipariş onayı ayrıdır.'))), banner, missing ? h('div', { class: 'banner bad', 'data-testid': 'rfq-missing' }, `${opts.no} bulunamadı.`) : null,
            h('div', { class: 'stack' }, d.canManage ? createCard() : h('div', { class: 'mut', 'data-testid': 'rfq-readonly' }, 'Teklifleri görebilirsiniz; istemek ve seçmek satınalma yetkisi ister.'), card({ title: 'Teklif istekleri', testid: 'rfq-list', chip: chip(`${d.rfqs.filter((r) => r.status === 'OPEN').length} açık`, 'info') }, d.rfqs.length ? h('div', { class: 'stack' }, ...d.rfqs.map(rfqCard)) : emptyState('Henüz teklif isteği yok', 'Yukarıdan ilk isteği açın.')))), printArea);
    }
    try {
        d = await api.overview();
        draw();
        if (opts.no)
            root.querySelector('[data-testid="rfq-item"][open]')?.scrollIntoView?.({ block: 'start' });
    }
    catch (e) {
        root.replaceChildren(h('style', {}, KX_CSS), h('div', { class: 'banner bad', 'data-testid': 'rfq-load-error' }, `Yüklenemedi: ${errorText(e)}`));
    }
    mount(container, root);
}
