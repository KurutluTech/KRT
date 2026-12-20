// KMI r65 · Akademi kılavuzları. Dosyalar siteyle birlikte yayınlanır: kişi adı, müşteri ya da üretim verisi taşımaz.
import { h } from '../../../packages/ui/src/h.js';
export const GUIDES = [{ id: 'bakim', title: 'Bakım Kılavuzu', note: 'Arıza bildirme, yapılacak işler, planlı bakım, bor yağı, bakım deposu ve raporlar. 7 sayfa, resimli.', href: './dist/kilavuz/KMI_Bakim_Kilavuzu.pdf' }];
export function guidePanel(guides = GUIDES) {
    return h('section', { class: 'kmi-panel', 'data-testid': 'guide-library', style: 'margin:0 0 16px' }, h('h2', { style: 'font-size:18px;margin:0 0 10px' }, 'Kılavuzlar'),
        ...guides.map((g) => h('div', { 'data-testid': 'guide-row', 'data-guide': g.id, style: 'display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between' },
            h('div', { style: 'flex:1 1 240px;min-width:0' }, h('b', {}, g.title), h('div', { class: 'kmi-muted', style: 'margin-top:4px' }, g.note)),
            h('a', { class: 'btn', 'data-testid': 'guide-open', href: g.href, target: '_blank', rel: 'noopener', style: 'min-height:44px;display:inline-flex;align-items:center;padding:0 18px;border-radius:10px;background:#1d4ed8;color:#fff;font-weight:700;text-decoration:none' }, 'Aç (PDF)'))));
}
/** Yalnız bakım gören kişide kılavuz tek başına açılır; yetkinlik tabloları sunucudan istenmez. */
export function renderAcademyPage(el, guidesOnly, renderAcademy) {
    const body = guidesOnly ? null : h('div', {});
    el.replaceChildren(...(guidesOnly ? [h('h1', { 'data-testid': 'guide-title' }, 'KMI Academy')] : []), guidePanel(), ...(body ? [body] : []));
    return body ? renderAcademy(body) : undefined;
}
