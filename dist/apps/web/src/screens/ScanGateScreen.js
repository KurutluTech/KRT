// KMI r76 · OKUT-AÇ ADIMI (#/okut-ac?p=<okutulan>&k=NFC). Telefon kamerası ya da NFC ile açılan etiket önce buradan geçer:
// rolün ayarına göre (QR / Barkod Kütüphanesi › Erişim ve okutma) sayfa, sayfanın bir bölümü, yalnız kimlik kartı ya da "açma izniniz yok".
// Okutmak yetki VERMEZ: açılan sayfa kişinin yetkisini yine denetler. Hedef adres okutulan içerikten yeniden hesaplanır (adresten alınmaz).
import { h, mount } from '../../../../packages/ui/src/h.js';
import { DS_CSS, pill } from '../ds.js';
import { CATEGORY_BY_KEY, gateDecision, scanKind } from '../../../../packages/domain/src/labelLibrary.js';
import { SCAN_TYPES } from '../../../../packages/domain/src/scan.js';
const CSS = `${DS_CSS}.sg{max-width:560px;margin:0 auto}.sg .code{font-size:22px;font-weight:800;color:#fff;overflow-wrap:anywhere}`;
const go = (href) => location.replace(`${location.pathname}${location.search}${href}`);
export async function renderScanGateScreen(container, api, opts = {}) {
    const raw = String(opts.raw ?? '').trim().slice(0, 200);
    const via = opts.via === 'NFC' ? 'NFC' : 'CAMERA';
    const root = h('div', { class: 'kd sg', 'data-testid': 'scan-gate' }, h('style', {}, CSS), h('div', { class: 'mut', 'data-testid': 'sg-wait' }, 'Okutulan etiket açılıyor…'));
    mount(container, root);
    const k = scanKind(raw);
    let open = 'OZET';
    if (k) {
        try { open = (await api.scanOpen(k.type))?.open ?? 'OZET'; }
        catch { open = 'OZET'; } // ayar okunamadı: bugünkü sayfa açılır; o sayfa yetkiyi kendisi denetler
    }
    const d = gateDecision(raw, via, open);
    if (d.go) { go(d.go); return; }
    // yalnız kimlik / açmaz: okutma yine kayda geçer (sunucu çözer; göremediği kaydı "yok" sayar)
    if (SCAN_TYPES.includes(d.kind.type)) void api.recordScan(raw, d.kind.type, d.kind.ref, via, `ui-sg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`).catch(() => { });
    const title = CATEGORY_BY_KEY[d.kind.type]?.title ?? d.kind.type;
    root.replaceChildren(h('style', {}, CSS), h('section', { class: 'panel', 'data-testid': d.card === 'YOK' ? 'sg-denied' : 'sg-identity', 'data-type': d.kind.type },
        h('h1', {}, 'Okutulan etiket'),
        h('div', { class: 'mut' }, title), h('div', { class: 'code', 'data-testid': 'sg-code' }, d.kind.ref),
        h('div', { style: 'margin:10px 0' }, d.card === 'YOK' ? pill('Bu etiketi açma izniniz yok', 'bad') : pill('Yalnız kimlik', 'unknown')),
        h('p', { class: 'mut' }, d.card === 'YOK' ? 'Rolünüz için bu tür etiket okutulunca kayıt açılmaz. Gerekirse yöneticinize sorun.' : 'Rolünüz için bu tür etiket okutulunca yalnız türü ve kodu gösterilir; işlem yapılamaz.', ' QR okutmak yetki vermez.'),
        h('a', { class: 'btn ghost', href: '#/', 'data-testid': 'sg-home' }, 'Ana sayfa')));
}
