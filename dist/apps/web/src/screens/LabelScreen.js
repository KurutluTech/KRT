// KMI NEXT — Etiket basımı (#679 B). QR (KMI:<TYPE>:<ref>) + Code128 (KL kodu) + server-built
// fields. Layouts: THERMAL_62x40 (etiket yazıcısı), A4_SHEET (masaüstü yazıcı), TABLET (ekranda
// büyük önizleme). Reprint needs LABEL_REPRINT + reason on the server; every print is logged.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { encodeQr, qrToSvg } from '../../../../packages/ui/src/qr.js';
import { encodeCode128B, code128ToSvg } from '../../../../packages/ui/src/code128.js';
import { scanUrl } from '../../../../packages/domain/src/stationLink.js';
import { LABEL_LAYOUTS } from '../../../../packages/domain/src/labels.js';
import { PTOUCH, defaultPtouchCode, isPtouch } from '../../../../packages/domain/src/labelLibrary.js';
import { errorText as sharedErrorText } from '../errorText.js';
import { LABEL_FILE_CSS, labelFilePanel } from '../labelFile.js';
function errorText(err) {
    return sharedErrorText(err);
}
const LAYOUT_TR = {
    THERMAL_62x40: 'Etiket yazıcısı 62×40 mm',
    A4_SHEET: 'A4 yazıcı (99×57 mm etiket)',
    TABLET: 'Tablet / ekran önizleme',
    DYMO_54x101: 'DYMO LabelWriter 54×101 mm',
    PTOUCH_24: 'Brother PT-P750W · 24 mm bant',
    PTOUCH_18: 'Brother PT-P750W · 18 mm bant',
    PTOUCH_12: 'Brother PT-P750W · 12 mm bant',
};
const LAYOUT_BOX = {
    THERMAL_62x40: { w: '62mm', h: '40mm', qr: 22 },
    A4_SHEET: { w: '99mm', h: '57mm', qr: 34 },
    TABLET: { w: '100%', h: 'auto', qr: 60 },
};
const PRINT_CSS = `
@media print {
  .label-controls, .label-history, [data-testid="label-banner"] { display: none !important; }
  html, body { margin: 0; background: white !important; color-scheme: light !important; }
  body * { visibility: hidden; }
  .kmi-label, .kmi-label * { visibility: visible; }
  .label-screen .kmi-label { border: none !important; position: absolute; left: 0; top: 0; }
}`;
function svgNode(svg, testid) {
    const box = h('div', { 'data-testid': testid });
    box.innerHTML = svg; // locally generated SVG (paths only), no user text inside
    return box;
}
// r67: kalite bloğu etiketi. Siyah-beyaz yazıcıda da seçilsin diye renk değil kalın çerçeve ve yazı kullanılır; neden metni iki satırda kesilir (tamamı KMI'de).
const HOLD_BAND = ['BEKLETMEDE', 'KULLANMAYIN'];
// r77 · QR'ın sessiz kenarı 2 modül (dar bantta modül büyük kalsın; telefon kamerası okur).
function qrTight(text, mm, ecc) {
    const q = encodeQr(text, ecc), b = 2, dim = q.size + b * 2;
    let d = '';
    q.modules.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + b},${y + b}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${mm}mm" height="${mm}mm" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
const LINE = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
const valueOf = (label, i) => (label.fields?.[i]?.[1] ?? '');
/** r77 · DYMO LabelWriter 450, 54×101 mm (yatay): solda 46 mm QR, sağda KURUTLU · KMI, kod, alanlar, barkod. */
function dymoLabel(label) {
    return h('div', { class: 'kmi-label', 'data-testid': 'label-card', 'data-layout': 'DYMO_54x101', style: 'width:101mm;height:54mm;max-width:100%;box-sizing:border-box;border:1px dashed #999;padding:2.5mm;display:flex;gap:3mm;align-items:center;font-family:sans-serif;overflow:hidden;background:white;color:black' },
        svgNode(qrTight(scanUrl(label.qrPayload), 46, 'Q'), 'label-qr'),
        h('div', { style: 'flex:1;min-width:0;display:flex;flex-direction:column;gap:1mm;font-size:9pt;line-height:1.2' },
            h('div', { 'data-testid': 'label-brand', style: 'font-weight:800;letter-spacing:.06em;font-size:9pt' }, 'KURUTLU · KMI'),
            h('div', { 'data-testid': 'label-code', style: 'font-weight:bold;font-size:15pt' }, label.labelCode),
            ...label.fields.slice(0, 4).map(([k, v], i) => h('div', { 'data-testid': 'label-field', style: `${LINE};${i === 1 ? 'font-weight:bold;font-size:11pt' : ''}` }, `${k}: ${v}`)),
            label.printNo > 1 ? h('div', { 'data-testid': 'label-reprint-mark', style: 'font-weight:bold' }, `TEKRAR BASKI #${label.printNo}`) : null,
            svgNode(code128ToSvg(encodeCode128B(label.labelCode), 0.3, 7), 'label-barcode')));
}
/** r77 · Brother PT-P750W bant etiketi. Yükseklik = bant genişliği, boy sabit. code: 'QR' ya da 'BARKOD' (etiket kodu, Code128).
 *  12 mm bantta QR yalnız etiket kodunu taşır (adres sığmaz): KMI içinden okutulur. */
function ptouchLabel(label, layout, code) {
    const p = PTOUCH[layout], printable = { 24: 18, 18: 15, 12: 10 }[p.tape], pad = (p.tape - printable) / 2;
    const fs = { 24: 9, 18: 7.5, 12: 6.5 }[p.tape];
    const qr = code === 'QR';
    const mark = qr ? svgNode(qrTight(p.tape === 12 ? label.labelCode : scanUrl(label.qrPayload), p.qr, p.tape === 12 ? 'M' : 'L'), 'label-qr')
        : h('div', { style: 'flex:none;text-align:center' }, svgNode(code128ToSvg(encodeCode128B(label.labelCode), p.tape === 12 ? 0.254 : 0.282, p.bar), 'label-barcode'));
    const name = valueOf(label, 1) || valueOf(label, 0);
    return h('div', { class: 'kmi-label', 'data-testid': 'label-card', 'data-layout': layout, 'data-code': qr ? 'QR' : 'BARKOD', style: `width:${p.len}mm;height:${p.tape}mm;max-width:100%;box-sizing:border-box;border:1px dashed #999;padding:${pad}mm 1.5mm;display:flex;gap:1.5mm;align-items:center;font-family:sans-serif;overflow:hidden;background:white;color:black` },
        mark,
        h('div', { style: `flex:1;min-width:0;font-size:${fs}pt;line-height:1.1;display:flex;flex-direction:column;justify-content:center` },
            h('div', { 'data-testid': 'label-code', style: `font-weight:bold;${LINE}` }, label.labelCode),
            name ? h('div', { 'data-testid': 'label-field', style: LINE }, name) : null,
            p.tape >= 18 && valueOf(label, 0) && name !== valueOf(label, 0) ? h('div', { 'data-testid': 'label-field', style: LINE }, valueOf(label, 0)) : null,
            label.printNo > 1 ? h('div', { 'data-testid': 'label-reprint-mark', style: 'font-weight:bold' }, `#${label.printNo}`) : null));
}
export function renderLabel(label, layout, opts = {}) {
    if (layout === 'DYMO_54x101')
        return dymoLabel(label);
    if (isPtouch(layout))
        return ptouchLabel(label, layout, opts.code ?? defaultPtouchCode(layout));
    const box = LAYOUT_BOX[layout], hold = label.entityType === 'HOLD', small = hold && layout === 'THERMAL_62x40';
    return h('div', {
        class: 'kmi-label',
        'data-testid': 'label-card',
        'data-layout': layout,
        style: `width:${box.w};height:${box.h};max-width:100%;box-sizing:border-box;border:1px dashed #999;padding:2mm;display:flex;gap:2mm;align-items:flex-start;font-family:sans-serif;overflow:hidden;background:white;color:black`,
    }, h('div', { style: 'flex:none' }, svgNode(qrToSvg(encodeQr(scanUrl(label.qrPayload), label.ecc ?? 'M'), label.qrMm ?? box.qr), 'label-qr'), label.logo === false ? null : h('img', { src: './assets/kurutlu-logo.png', alt: 'KURUTLU', 'data-testid': 'label-logo', style: `display:block;height:4mm;max-width:${label.qrMm ?? box.qr}mm;object-fit:contain;margin:1mm auto 0` })), h('div', { style: `flex:1;min-width:0;font-size:${small ? 7 : 9}pt;line-height:${small ? 1.15 : 1.25}` }, hold ? h('div', { 'data-testid': 'label-hold-band', style: `border:0.7mm solid #000;font-weight:bold;text-align:center;font-size:${small ? 7.5 : 12}pt;line-height:1.05;padding:0.5mm;margin-bottom:0.7mm` }, ...HOLD_BAND.map((x) => h('div', {}, x))) : null, h('div', { 'data-testid': 'label-code', style: `font-weight:bold;font-size:${small ? 8 : 11}pt` }, label.labelCode), ...label.fields.map(([k, v]) => h('div', { 'data-testid': 'label-field', ...(hold ? { style: k === 'Neden' ? `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden` : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis' } : {}) }, `${k}: ${v}`)), label.printNo > 1 ? h('div', { 'data-testid': 'label-reprint-mark', style: 'font-weight:bold' }, `TEKRAR BASKI #${label.printNo}`) : null, label.barcode === false ? null : svgNode(code128ToSvg(encodeCode128B(label.labelCode), layout === 'THERMAL_62x40' ? 0.25 : 0.33, layout === 'THERMAL_62x40' ? 7 : 10), 'label-barcode')));
}
export async function renderLabelScreen(container, entity, api, state) {
    let file = null;
    let history = [];
    let loadError = null;
    try {
        file = await api.file(entity.type, entity.id);
        history = file.prints;
    }
    catch (err) {
        loadError = errorText(err);
    }
    const layout = state?.layout ?? 'THERMAL_62x40';
    const layoutSelect = h('select', { 'data-testid': 'label-layout-select' }, ...LABEL_LAYOUTS.map((l) => h('option', l === layout ? { value: l, selected: 'selected' } : { value: l }, LAYOUT_TR[l])));
    const reasonInput = h('input', { type: 'text', 'data-testid': 'label-reason-input', placeholder: 'Tekrar baskı gerekçesi' });
    // One request id per rendered form: a double click prints (logs) once.
    const requestId = `ui-lbl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    async function handlePrint() {
        const chosen = layoutSelect.value;
        try {
            const label = await api.issue(entity.type, entity.id, chosen, reasonInput.value.trim() || null, requestId);
            await renderLabelScreen(container, entity, api, {
                layout: chosen,
                label,
                banner: { kind: 'info', text: label.printNo === 1 ? 'Etiket hazır — yazdırabilirsiniz.' : `Tekrar baskı #${label.printNo} kaydedildi.` },
            });
        }
        catch (err) {
            await renderLabelScreen(container, entity, api, { layout: chosen, label: state?.label, banner: { kind: 'error', text: errorText(err) } });
        }
    }
    const screen = h('div', { class: 'label-screen', style: 'max-width:100%;padding:0 16px;box-sizing:border-box' }, h('style', {}, LABEL_FILE_CSS + PRINT_CSS + (layout === 'THERMAL_62x40' ? '\n@page { size: 62mm 40mm; margin: 0; }' : layout === 'DYMO_54x101' ? '\n@page { size: 101mm 54mm; margin: 0; }' : isPtouch(layout) ? `\n@page { size: ${PTOUCH[layout].len}mm ${PTOUCH[layout].tape}mm; margin: 0; }` : '\n@page { size: A4; margin: 10mm; }')), h('div', { class: 'label-controls' }, h('h1', { 'data-testid': 'label-heading' }, `Etiket — ${entity.title}`), h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px' }, layoutSelect, history.length > 0 ? reasonInput : null, h('button', { type: 'button', 'data-testid': 'label-issue-btn', onClick: () => void handlePrint() }, history.length > 0 ? 'Tekrar Bas (yetkili)' : 'Etiket Oluştur'), state?.label ? h('button', { type: 'button', 'data-testid': 'label-print-btn', onClick: () => window.print() }, 'Yazdır') : null)), state?.banner ? h('div', { 'data-testid': 'label-banner', 'data-kind': state.banner.kind }, state.banner.text) : null, state?.label ? renderLabel(state.label, layout) : null, loadError
        ? h('div', { 'data-testid': 'label-load-error' }, `Yüklenemedi: ${loadError}`)
        : labelFilePanel({ file, api, onVoid: (p) => renderLabelScreen(container, entity, api, { layout: layoutSelect.value, label: state?.label?.printId === p.id ? null : state?.label, banner: { kind: 'info', text: `Baskı ${p.printNo} iptal edildi. Etiketi sökün ya da imha edin; yenisi gerekirse neden yazıp tekrar basın.` } }) }));
    mount(container, screen);
}
