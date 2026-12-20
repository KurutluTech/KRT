// KMI NEXT — Etiket basımı (#679 B). QR (KMI:<TYPE>:<ref>) + Code128 (KL kodu) + server-built
// fields. Layouts: THERMAL_62x40 (etiket yazıcısı), A4_SHEET (masaüstü yazıcı), TABLET (ekranda
// büyük önizleme). Reprint needs LABEL_REPRINT + reason on the server; every print is logged.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { encodeQr, qrToSvg } from '../../../../packages/ui/src/qr.js';
import { encodeCode128B, code128ToSvg } from '../../../../packages/ui/src/code128.js';
import { scanUrl } from '../../../../packages/domain/src/stationLink.js';
import { LABEL_LAYOUTS } from '../../../../packages/domain/src/labels.js';
import { errorText as sharedErrorText } from '../errorText.js';
import { LABEL_FILE_CSS, labelFilePanel } from '../labelFile.js';
function errorText(err) {
    return sharedErrorText(err);
}
const LAYOUT_TR = {
    THERMAL_62x40: 'Etiket yazıcısı 62×40 mm',
    A4_SHEET: 'A4 yazıcı (99×57 mm etiket)',
    TABLET: 'Tablet / ekran önizleme',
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
export function renderLabel(label, layout) {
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
    const screen = h('div', { class: 'label-screen', style: 'max-width:100%;padding:0 16px;box-sizing:border-box' }, h('style', {}, LABEL_FILE_CSS + PRINT_CSS + (layout === 'THERMAL_62x40' ? '\n@page { size: 62mm 40mm; margin: 0; }' : '\n@page { size: A4; margin: 10mm; }')), h('div', { class: 'label-controls' }, h('h1', { 'data-testid': 'label-heading' }, `Etiket — ${entity.title}`), h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px' }, layoutSelect, history.length > 0 ? reasonInput : null, h('button', { type: 'button', 'data-testid': 'label-issue-btn', onClick: () => void handlePrint() }, history.length > 0 ? 'Tekrar Bas (yetkili)' : 'Etiket Oluştur'), state?.label ? h('button', { type: 'button', 'data-testid': 'label-print-btn', onClick: () => window.print() }, 'Yazdır') : null)), state?.banner ? h('div', { 'data-testid': 'label-banner', 'data-kind': state.banner.kind }, state.banner.text) : null, state?.label ? renderLabel(state.label, layout) : null, loadError
        ? h('div', { 'data-testid': 'label-load-error' }, `Yüklenemedi: ${loadError}`)
        : labelFilePanel({ file, api, onVoid: (p) => renderLabelScreen(container, entity, api, { layout: layoutSelect.value, label: state?.label?.printId === p.id ? null : state?.label, banner: { kind: 'info', text: `Baskı ${p.printNo} iptal edildi. Etiketi sökün ya da imha edin; yenisi gerekirse neden yazıp tekrar basın.` } }) }));
    mount(container, screen);
}
