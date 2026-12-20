// KMI r47 · Bütün tezgâhların sabit kimlik QR'larını tek seferde bas (A4). Her baskı sunucuda kaydedilir; ikinci baskı LABEL_REPRINT yetkisi + gerekçe ister.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { DS_CSS } from '../ds.js';
import { errorText } from '../errorText.js';
import { renderLabel } from './LabelScreen.js';
export const SHEET_PRINT = '@media print{@page{size:A4;margin:4mm}html,body{background:white!important;color-scheme:light!important}body *{visibility:hidden}[data-testid="ml-sheet"],[data-testid="ml-sheet"] *{visibility:visible}[data-testid="ml-sheet"]{position:absolute;left:0;top:0;width:201mm}}.ml-sheet{display:flex;flex-wrap:wrap;gap:2mm}.ml-sheet>*{break-inside:avoid;max-width:100%}';
export async function renderMachineLabelsScreen(container, { listMachines, issue }) {
    const root = h('div', { class: 'kd', 'data-testid': 'ml' });
    mount(container, root);
    let rows;
    try {
        rows = await listMachines();
    }
    catch (e) {
        root.append(h('style', {}, DS_CSS), h('div', { class: 'banner error' }, errorText(e)));
        return;
    }
    const checks = rows.map((m) => [m, h('input', { type: 'checkbox', checked: true, 'data-testid': 'ml-check', 'data-code': m.code, style: 'width:22px;min-height:22px' })]);
    const reason = h('input', { type: 'text', 'data-testid': 'ml-reason', placeholder: 'Daha önce basılmış etiket varsa: yeniden basma gerekçesi', style: 'width:100%' });
    const out = h('div', { 'data-testid': 'ml-out', 'aria-live': 'polite' }), sheet = h('div', { class: 'ml-sheet', 'data-testid': 'ml-sheet' });
    const print = h('button', { type: 'button', class: 'okb', 'data-testid': 'ml-print', disabled: true, onClick: () => window.print() }, 'Yazdır');
    const ids = new Map(); // aynı ekranda yeniden denenirse aynı istek no: baskı iki kez sayılmaz
    const go = h('button', { type: 'button', class: 'primary', 'data-testid': 'ml-go', onClick: async () => {
            go.disabled = true;
            sheet.replaceChildren();
            const bad = [];
            let n = 0;
            for (const [m, c] of checks.filter(([, x]) => x.checked)) {
                out.textContent = `Hazırlanıyor… ${m.code}`;
                if (!ids.has(m.id))
                    ids.set(m.id, `ui-mlbl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
                try {
                    sheet.append(renderLabel({ ...await issue(m.id, reason.value.trim() || null, ids.get(m.id)), ecc: 'H', qrMm: 46 }, 'A4_SHEET')); // tezgâh başında kirlenir: en yüksek hata düzeltme, büyük QR
                    n++;
                }
                catch (e) {
                    bad.push(`${m.code}: ${errorText(e)}`);
                }
            }
            out.textContent = `${n} etiket hazır.${bad.length ? ` Hazırlanamayan: ${bad.join(' · ')}` : ''}`;
            print.disabled = !n;
            go.disabled = false;
        } }, 'Etiketleri hazırla');
    root.append(h('style', {}, DS_CSS + SHEET_PRINT), h('h1', {}, 'Tezgâh QR etiketleri'), h('div', { class: 'panel' }, h('p', { class: 'mut' }, 'Etikette yalnız tezgâhın kimliği (KMI adresi) vardır; şifre ya da yetki yoktur. Okutan kişi kendi hesabıyla girer.'),
        h('div', { style: 'display:flex;flex-wrap:wrap;gap:12px' }, ...checks.map(([m, c]) => h('label', { style: 'display:inline-flex;gap:6px;align-items:center;min-height:44px' }, c, h('b', {}, m.code), h('span', { class: 'mut' }, m.name)))), reason, h('div', { style: 'display:flex;gap:8px;margin-top:10px' }, go, print), out), sheet);
}
