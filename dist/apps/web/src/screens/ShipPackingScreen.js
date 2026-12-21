// r40 — Paketleme istasyonu: ayrı koli / palet modeli (Ender Bey kararı K1, 18.12.2026).
// Koli/palet açma (tekil KO/PA kodu), koliye lottan adet koyma/çıkarma, koliyi palete koyma, tartı/ölçü,
// KURUTLU kurumsal koli/palet etiketi (QR + Code128), okutma ile sevkiyat doğrulaması.
// Tüm kararlar sunucudadır: yetki (SHIPMENT_MANAGE), adet sınırı, eksik bilgide etiket yok, tekrar baskı gerekçesi, hazırlık kapısı.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { encodeQr, qrToSvg } from '../../../../packages/ui/src/qr.js';
import { encodeCode128B, code128ToSvg } from '../../../../packages/ui/src/code128.js';
import { KIND_TR, packingGapText, scanResult, normalizeDims, packagingRef, lineProgress, packingTotals, packageActions, labelRows, newRequestId } from '../../../../packages/domain/src/shipPacking.js';
import { packSuggestion } from '../../../../packages/domain/src/productLogistics.js';
import { errorText } from '../errorText.js';
import { shipToPanel } from './ShipToPanel.js';
const short = (id) => String(id ?? '').slice(0, 8);
const PRINT_CSS = `@media print { body * { visibility: hidden !important; } .pk-print, .pk-print * { visibility: visible !important; } .pk-print { position: absolute; left: 0; top: 0; } }
@page { size: 100mm 150mm; margin: 0; }
/* r72: koyu tema etiketi koyulaştırmasın; etiket ekranda da kâğıttaki gibi beyaz zemin, siyah yazı */
.kmi-content .pk-print { background: #fff !important; color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.kmi-content .pk-print td { color: #000 !important; border-bottom: 0.2mm solid #bbb; }`;
function svgNode(svg, testid) { const b = h('div', { 'data-testid': testid }); b.innerHTML = svg; return b; }
/** 100×150 mm kurumsal koli/palet etiketi. Fiyat/ticari veri yok. */
export function renderPackageLabel(d) {
    const rows = labelRows(d), dense = rows.length > 13; // r72: adres ve iki dilli başlıkla satır artar; etiket 150 mm'yi aşmasın
    return h('div', { class: 'pk-print', 'data-testid': 'pk-label', 'data-kind': d.kind, style: 'width:100mm;height:150mm;box-sizing:border-box;padding:4mm;border:1px dashed #999;background:#fff;color:#000;font-family:sans-serif;display:flex;flex-direction:column;gap:2mm;overflow:hidden' },
        h('div', { style: 'display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #000;padding-bottom:2mm' },
            h('img', { src: './assets/kurutlu-logo.png', alt: 'KURUTLU', 'data-testid': 'pk-label-logo', style: 'height:10mm' }),
            h('div', { style: 'text-align:right' }, h('div', { style: 'font-size:20pt;font-weight:bold', 'data-testid': 'pk-label-kind' }, (KIND_TR[d.kind] ?? d.kind).toUpperCase()), h('div', { style: 'font-size:9pt' }, d.printNo > 1 ? `Tekrar baskı #${d.printNo}` : ''))),
        h('div', { style: 'display:flex;gap:3mm;align-items:flex-start' },
            svgNode(qrToSvg(encodeQr(d.qrPayload, 'M'), dense ? 24 : 30), 'pk-label-qr'),
            h('div', { style: 'flex:1;min-width:0' }, h('div', { 'data-testid': 'pk-label-code', style: 'font-size:18pt;font-weight:bold;letter-spacing:1px' }, d.packageCode),
                h('div', { style: 'font-size:8pt' }, 'KMI paket kimliği — okutarak doğrulayın'))),
        h('table', { style: `width:100%;border-collapse:collapse;font-size:${dense ? '8pt' : '10pt'};line-height:1.15`, 'data-testid': 'pk-label-rows', 'data-dense': String(dense) }, h('tbody', {}, ...rows.map(([k, v]) => h('tr', {}, h('td', { style: `font-weight:bold;padding:${dense ? '0.3mm' : '0.6mm'} 2mm ${dense ? '0.3mm' : '0.6mm'} 0;white-space:nowrap;vertical-align:top` }, k), h('td', { style: `padding:${dense ? '0.3mm' : '0.6mm'} 0;overflow-wrap:anywhere` }, String(v ?? '—')))))),
        h('div', { style: 'margin-top:auto' }, svgNode(code128ToSvg(encodeCode128B(d.packageCode), 0.33, 14), 'pk-label-barcode')));
}
export async function renderShipPackingScreen(container, api, opts = {}) {
    const shipId = opts.shipId ?? null;
    mount(container, h('div', { class: 'card' }, 'Yükleniyor…'));
    let d, to = null;
    try { [d, to] = await Promise.all([api.overview(shipId), shipId && opts.logistics ? opts.logistics.shipTo(shipId).catch((error) => ({ error })) : null]); }
    catch (e) { mount(container, h('div', { class: 'card', 'data-testid': 'pk-root' }, h('h1', {}, 'Paketleme istasyonu (koli / palet)'), h('div', { class: 'banner bad', 'data-testid': 'pk-error' }, errorText(e)))); return; }
    const redraw = (extra) => renderShipPackingScreen(container, api, { ...opts, ...extra });
    if (!shipId) {
        const list = d?.shipments ?? [];
        mount(container, h('div', { class: 'card', 'data-testid': 'pk-root' }, h('h1', {}, 'Paketleme istasyonu (koli / palet)'),
            h('div', { class: 'mut' }, 'Açık (taslak) sevkiyatlar. Bir sevkiyatı seçin; koli ve paletleri açın, parçaları koyun, etiketleri basın ve okutun.'),
            ...(list.length ? list.map((s) => h('a', { class: 'card', 'data-testid': 'pk-ship', href: `#/paketleme?sevk=${encodeURIComponent(s.id)}`, style: 'display:block;margin:6px 0;padding:8px;text-decoration:none;color:inherit' },
                h('b', {}, `Sevkiyat ${short(s.id)} · ${s.productCode ?? '—'} · ${s.qty} adet`), ' ', s.ready ? h('span', { class: 'chip' }, 'hazırlık kaydı alındı') : null,
                h('div', { class: 'mut' }, `${s.customer ?? '—'} · sipariş ${s.customerPo ?? '—'} · ${s.packageCount} paket`),
                h('div', { class: s.gap ? 'mut' : 'mut ok', 'data-testid': 'pk-ship-gap' }, s.packageCount ? (packingGapText(s.gap) ?? 'Paketleme tamam.') : 'Koli/palet açılmadı (isteğe bağlı; açılırsa hazırlık kaydı paketleme tamamlanınca alınır).')))
                : [h('div', { class: 'mut', 'data-testid': 'pk-empty' }, 'Açık sevkiyat yok. Sevkiyat taslağı Bitmiş Ürün Deposu’ndan açılır.')])));
        return;
    }
    const s = d.shipment ?? {}, lines = lineProgress(d.lines ?? []), pkgs = d.packages ?? [], tot = packingTotals(d.lines ?? [], pkgs);
    const locked = !!d.ready || s.status !== 'DRAFT', canManage = !!d.canManage;
    const msg = h('div', { class: 'mut', 'data-testid': 'pk-msg' });
    const fail = (e) => { msg.className = 'banner bad'; msg.textContent = errorText(e); };
    const run = (fn) => async () => { try { msg.className = 'mut'; msg.textContent = 'Kaydediliyor…'; await fn(); await redraw({ label: null, scan: null }); } catch (e) { fail(e); } };
    const pallets = pkgs.filter((p) => p.kind === 'PALET');
    const printArea = h('div', { 'data-testid': 'pk-print-area' });
    if (opts.label) printArea.append(h('div', { class: 'label-controls', style: 'margin:6px 0' }, h('button', { type: 'button', 'data-testid': 'pk-print-now', onClick: () => { try { window.print(); } catch { /* yazdırma yok */ } } }, 'Yazdır'), ' ', h('span', { class: 'mut' }, 'Etiket yazıcısı: 100×150 mm.')), renderPackageLabel(opts.label));
    const doPrint = (p, reasonEl) => async () => {
        try { const lab = await api.print(p.id, reasonEl ? reasonEl.value.trim() || null : null, newRequestId()); await redraw({ label: lab, scan: null }); } catch (e) { fail(e); }
    };
    const pkgCard = (p) => {
        const acts = packageActions(p, { canManage, locked });
        const lotSel = h('select', { 'data-testid': 'pk-put-lot' }, ...lines.filter((l) => l.remaining > 0).map((l) => h('option', { value: l.stockLotId }, `Lot ${l.lot} (kalan ${l.remaining})`)));
        const qtyIn = h('input', { type: 'number', min: '1', step: 'any', placeholder: 'Adet', 'data-testid': 'pk-put-qty', style: 'width:6em' });
        const parSel = h('select', { 'data-testid': 'pk-move-parent' }, h('option', { value: '' }, 'Palete koyma'), ...pallets.map((x) => h('option', x.id === p.parentId ? { value: x.id, selected: 'selected' } : { value: x.id }, `Palet ${x.code}`)));
        const kg = h('input', { type: 'number', min: '0', step: 'any', placeholder: 'Brüt kg', value: p.grossKg ?? '', 'data-testid': 'pk-kg', style: 'width:7em' });
        const dims = h('input', { placeholder: 'En×Boy×Yükseklik cm', value: p.dimsCm ?? '', 'data-testid': 'pk-dims', style: 'width:12em' });
        const why = h('input', { placeholder: 'Tekrar baskı gerekçesi (en az 5 karakter)', 'data-testid': 'pk-reprint-why' });
        return h('div', { class: 'card', 'data-testid': 'pk-package', 'data-code': p.code, 'data-kind': p.kind, style: 'margin:6px 0;padding:8px' },
            h('b', {}, `${KIND_TR[p.kind] ?? p.kind} ${p.code}`), ' · ', `${p.qty} adet`, p.parentCode ? ` · palet ${p.parentCode}` : '', ' ',
            h('span', { class: p.scanned ? 'chip' : 'chip warn', 'data-testid': 'pk-scanned' }, p.scanned ? 'okutuldu' : 'okutulmadı'), ' ',
            h('span', { class: Number(p.prints) > 0 ? 'chip' : 'chip warn' }, Number(p.prints) > 0 ? `etiket ${p.prints}×` : 'etiket yok'),
            h('div', { class: 'mut' }, `Brüt ${p.grossKg != null ? p.grossKg + ' kg' : '—'} · ölçü ${p.dimsCm ? p.dimsCm + ' cm' : '—'}`),
            ...(p.contents ?? []).map((c) => h('div', { 'data-testid': 'pk-content', style: 'display:flex;gap:6px;align-items:center' }, `Lot ${c.lot}: ${c.qty} adet`,
                acts.includes('PUT') ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'pk-take', onClick: run(() => api.take(p.id, c.stockLotId, null)) }, 'Koliden çıkar') : null)),
            acts.length ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;align-items:center' },
                acts.includes('PUT') && lines.some((l) => l.remaining > 0) ? [lotSel, qtyIn, h('button', { type: 'button', 'data-testid': 'pk-put', onClick: run(() => { const q = Number(qtyIn.value); if (!(q > 0)) throw new Error('INVALID_QTY'); return api.put(p.id, lotSel.value, q); }) }, 'Koliye koy')] : null,
                acts.includes('MOVE') && pallets.length ? [parSel, h('button', { type: 'button', class: 'ghost', 'data-testid': 'pk-move', onClick: run(() => api.move(p.id, parSel.value || null)) }, 'Palet ataması')] : null,
                acts.includes('WEIGH') ? [kg, dims, h('button', { type: 'button', class: 'ghost', 'data-testid': 'pk-weigh', onClick: run(() => { const nd = normalizeDims(dims.value); if (nd === undefined) throw new Error('INVALID_DIMENSIONS'); return api.weigh(p.id, kg.value === '' ? null : Number(kg.value), nd); }) }, 'Tartı/ölçü kaydet')] : null,
                acts.includes('PRINT') ? h('button', { type: 'button', 'data-testid': 'pk-print', onClick: doPrint(p, null) }, 'Etiket bas') : null,
                acts.includes('REPRINT') ? [why, h('button', { type: 'button', class: 'ghost', 'data-testid': 'pk-reprint', onClick: doPrint(p, why) }, 'Tekrar bas')] : null,
                acts.includes('DELETE') ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'pk-delete', onClick: run(() => api.remove(p.id)) }, 'Sil') : null) : null);
    };
    const scanIn = h('input', { placeholder: 'Etiketi okutun (QR veya barkod) ya da kodu yazın', 'data-testid': 'pk-scan-input', autocomplete: 'off', style: 'min-width:18em' });
    const doScan = async () => {
        const code = scanIn.value.trim(); if (!code) return;
        try { const r = await api.scan(s.id, code, newRequestId()); await redraw({ scan: scanResult(r), label: null }); } catch (e) { fail(e); }
    };
    scanIn.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); void doScan(); } });
    const gapTxt = packingGapText(d.gap);
    const sugg = packSuggestion(tot.qty - tot.packed, d.stdPackQty);
    const ref = packagingRef(pkgs);
    mount(container, h('div', { class: 'card', 'data-testid': 'pk-root' }, h('style', {}, PRINT_CSS),
        h('h1', {}, 'Paketleme istasyonu (koli / palet)'), h('a', { href: '#/paketleme', class: 'mut' }, '← Açık sevkiyatlar'),
        h('div', { 'data-testid': 'pk-head' }, h('b', {}, `Sevkiyat ${short(s.id)}`), ` · ${s.status ?? '—'} · irsaliye ${s.deliveryNoteNo ?? '—'}`),
        h('div', { class: 'mut', 'data-testid': 'pk-totals' }, `Sevkiyat ${tot.qty} adet · kolilerde ${tot.packed} · ${tot.koli} koli, ${tot.palet} palet · etiketli ${tot.printed} · okutulan ${tot.scanned}`),
        sugg ? h('div', { class: 'mut', 'data-testid': 'pk-std-pack' }, `Standart koli ${d.stdPackQty} adet (ürün lojistik kartı). Kalan ${sugg.text}.`) : null,
        locked ? h('div', { class: 'banner warn', 'data-testid': 'pk-locked' }, d.ready ? 'Hazırlık kaydı alındı: paketleme kilitli. Değişiklik için hazırlık kaydını gerekçeyle geri alın.' : `Sevkiyat ${s.status}: paketleme değiştirilemez.`) : null,
        pkgs.length ? h('div', { class: gapTxt ? 'banner warn' : 'banner ok', 'data-testid': 'pk-gap' }, gapTxt ?? 'Paketleme tamam: tüm adet kolilerde, etiketler basıldı ve okutuldu. Hazırlık kaydı alınabilir.') : h('div', { class: 'mut', 'data-testid': 'pk-gap' }, 'Bu sevkiyatta koli/palet açılmadı. Açılırsa hazırlık kaydı ancak paketleme tamamlanınca alınır.'),
        h('div', {}, h('a', { href: `#/teslimat-takip?sevk=${s.id}`, 'data-testid': 'pk-archive' }, 'Paket listesi ve sevkiyat arşivi')),
        ref ? h('div', { class: 'mut', 'data-testid': 'pk-ref' }, `Hazırlık kaydında paket bilgisi: ${ref}`) : null,
        msg, opts.scan ? h('div', { class: opts.scan.ok ? 'banner ok' : 'banner bad', 'data-testid': 'pk-scan-result', 'data-ok': String(opts.scan.ok) }, `${opts.scan.code}: ${opts.scan.text}`) : null,
        shipToPanel(to, { canEdit: canManage && !locked, onSet: (id, why) => run(() => opts.logistics.setShipTo(s.id, id, why))(), onFail: (text) => { msg.className = 'banner bad'; msg.textContent = text; msg.scrollIntoView?.({ block: 'nearest' }); } }),
        printArea,
        h('h2', {}, 'Sevkiyattaki lotlar'),
        h('table', { 'data-testid': 'pk-lines' }, h('thead', {}, h('tr', {}, h('th', {}, 'Lot'), h('th', {}, 'Sevkiyatta'), h('th', {}, 'Kolilerde'), h('th', {}, 'Kalan'))),
            h('tbody', {}, ...lines.map((l) => h('tr', { 'data-testid': 'pk-line', 'data-remaining': String(l.remaining) }, h('td', {}, l.lot), h('td', {}, String(l.qty)), h('td', {}, String(l.packed)), h('td', {}, String(l.remaining)))))),
        h('h2', {}, 'Okutma ile doğrulama'),
        s.status === 'DRAFT' && canManage ? h('div', { style: 'display:flex;gap:6px' }, scanIn, h('button', { type: 'button', 'data-testid': 'pk-scan', onClick: doScan }, 'Okut')) : h('div', { class: 'mut' }, 'Okutma yalnız taslak sevkiyatta ve sevkiyat yetkisiyle yapılır.'),
        (d.scans ?? []).length ? h('div', { class: 'mut', 'data-testid': 'pk-scans' }, 'Son okutmalar: ' + d.scans.slice(0, 8).map((x) => `${x.code} ${x.result === 'OK' ? '✓' : '✗ ' + x.result}`).join(' · ')) : null,
        h('h2', {}, 'Koli ve paletler'),
        canManage && !locked ? h('div', { style: 'display:flex;gap:6px;margin:4px 0' },
            h('button', { type: 'button', 'data-testid': 'pk-new-koli', onClick: run(() => api.create(s.id, 'KOLI', null, newRequestId())) }, '+ Yeni koli'),
            h('button', { type: 'button', class: 'ghost', 'data-testid': 'pk-new-palet', onClick: run(() => api.create(s.id, 'PALET', null, newRequestId())) }, '+ Yeni palet')) : null,
        ...(pkgs.length ? pkgs.map(pkgCard) : [h('div', { class: 'mut', 'data-testid': 'pk-no-packages' }, 'Henüz koli/palet yok.')]),
        h('div', { class: 'mut', style: 'margin-top:8px' }, 'Koli: parça konan kutu (KO kodu). Palet: kolilerin konduğu taşıyıcı (PA kodu); palete parça doğrudan konmaz. Etiket eksik bilgide (müşteri, sipariş, parça, revizyon) basılmaz; fiyat etikete yazılmaz. Okutulan koli başka sevkiyata aitse kırmızı uyarı verilir ve kayda geçer.')));
}
