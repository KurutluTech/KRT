// KMI 002.12 — hedef–gerçekleşen kartı (DOM). Kaynak okunamazsa "sorun yok" yazılmaz: BİLİNMİYOR gösterilir.
import { loadKpiTiles } from './homeKpiApi.js';
import { analysisTag, defLine, freshText } from './kpiQuality.js';
const ST = { UNKNOWN: 'BİLİNMİYOR', NO_TARGET: 'Hedef tanımlı değil', ON_TARGET: 'Hedefte', OFF_TARGET: 'Hedef dışı' };
const TR = { UP: '↑', DOWN: '↓', FLAT: '→', UNKNOWN: '—' };
export async function renderKpiTargets(h, host, client, session, nowMs = Date.now()) {
    host.replaceChildren(h('div', { class: 'hs-skel', role: 'status' }, 'Hedef–gerçekleşen yükleniyor…'));
    try {
        const r = await loadKpiTiles(client, session, nowMs);
        const rows = r.tiles.map((t) => h('tr', { 'data-testid': `kpi-${t.id}` },
            h('td', {}, t.label, t.def?.analysis ? analysisTag() : null, t.def ? h('div', { class: 'kmi-muted', 'data-testid': `kpi-def-${t.id}`, style: 'font-size:12px', title: t.def.formulaTr }, `${defLine(t.def)} · ${freshText(t.def, r.now)}`) : null),
            h('td', {}, t.actual === null ? 'BİLİNMİYOR' : `${t.actual} ${t.unit}`),
            h('td', {}, t.target === null ? '—' : `${t.target} ${t.unit}`),
            h('td', {}, ST[t.status]),
            h('td', { title: 'Önceki 30 güne göre' }, TR[t.trend])));
        const age = r.tiles[0]?.dataAgeMin;
        host.replaceChildren(h('section', { class: 'kmi-card', 'data-testid': 'home-kpi-targets' },
            h('h3', {}, 'Hedef – gerçekleşen (son 30 gün)'),
            h('table', { class: 'kmi-table' }, h('thead', {}, h('tr', {}, ...['Gösterge', 'Gerçekleşen', 'Hedef', 'Durum', 'Trend'].map((x) => h('th', {}, x)))), h('tbody', {}, ...rows)),
            h('p', { class: 'kmi-muted' }, `Dönem ${r.from} → ${r.to} · Hesap zamanı: ${age === null ? 'bilinmiyor' : age + ' dk önce'}${r.defsRead ? '' : ' · Gösterge tanımları okunamadı'}${r.tiles.every((t) => t.target === null) ? ' · Hedef, Yönetim Zekâsı → Strateji sekmesinde sistem göstergesi KPI olarak tanımlanır' : ''}`)));
    }
    catch {
        host.replaceChildren(h('section', { class: 'kmi-card', 'data-testid': 'home-kpi-targets' }, h('h3', {}, 'Hedef – gerçekleşen'), h('p', {}, 'Okunamadı — BİLİNMİYOR. Boş görünen alan "sorun yok" anlamına gelmez.')));
    }
}
