// MASTER 029 — Takımhane ekranındaki "Takım analizi" paneli. Yalnız açılınca yüklenir; hata olursa yalnız bu panel hata gösterir.
import { h } from '../../../../packages/ui/src/h.js';
import { errorText } from '../errorText.js';
import { ANALYTICS_PERIODS, PRICE_KIND_TR, consumptionState, minutesText, pct, toolPareto, toolSuggestions } from '../../../../packages/domain/src/toolAnalytics.js';

const dateTr = (v) => new Date(v).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' });
const price = (v, cur) => `${Number(v).toLocaleString('tr-TR', { maximumFractionDigits: 4 })} ${cur}`;
export function createToolAnalyticsPanel(api) {
    const body = h('div', { 'data-testid': 'ta-body' });
    let days = 90, seq = 0;
    const sec = (id, title, note, ...kids) => h('div', { 'data-testid': id, style: 'margin-top:14px' }, h('h3', { style: 'margin:0 0 4px;font-size:15px' }, title), note ? h('div', { class: 'mut', style: 'font-size:12px' }, note) : null, ...kids);
    const empty = (t) => h('div', { class: 'empty' }, t);
    function view(a) {
        const par = toolPareto(a.types), sug = toolSuggestions(a), max = Math.max(1, ...(a.weeks ?? []).map((w) => w.consumed));
        const total = par.reduce((x, r) => x + r.consumed, 0);
        return h('div', {},
            sec('ta-suggest', 'Öneriler', null, ...(sug.length ? sug.map((s) => h('div', { class: 'item', 'data-testid': 'ta-suggestion', 'data-kind': s.kind }, h('b', {}, s.text), h('div', { class: 'mut' }, `Dayanak: ${s.basis}`))) : [empty('Kayıtlara göre öneri yok.')])),
            sec('ta-pareto', 'En çok tüketilen takımlar', `Tüketim = hurdaya ayrılan + yenisiyle değişen. Dönem toplamı ${total}.`, ...(par.length ? par.map((r) => {
                const t = a.types.find((x) => x.toolType === r.toolType), st = consumptionState(t);
                return h('div', { class: 'item', 'data-testid': 'ta-type', 'data-state': st.code, 'data-top': r.top ? '1' : '0' }, h('div', { style: 'display:grid;gap:6px;width:100%' },
                    h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, h('b', {}, r.toolType), h('span', {}, `${r.consumed} adet (hurda ${t.scrapped} · yenilenen ${t.renewed})`), h('span', { class: 'mut' }, `pay ${pct(r.share)} · birikimli ${pct(r.cumulative)} · önceki dönem ${t.prevConsumed}`), h('span', { class: `pill ${st.tone}` }, st.label)),
                    h('div', { style: `height:8px;border-radius:4px;background:${r.top ? '#b45309' : '#94a3b8'};width:${Math.max(2, Math.round(r.share * 100))}%`, 'aria-hidden': 'true' })));
            }) : [empty('Bu dönemde tüketim kaydı yok.')])),
            sec('ta-events', 'Kullanım ve operatör bildirimleri', 'Bildirimler tüketime eklenmez; aynı takım iki kez sayılmasın.', ...((a.types ?? []).filter((t) => t.usageMinutes > 0 || t.breaks + t.worn + t.changes > 0).map((t) => h('div', { class: 'item', 'data-testid': 'ta-event' }, h('b', {}, t.toolType), ` — kullanım ${minutesText(t.usageMinutes)} · kırılma ${t.breaks} · aşınma ${t.worn} · değişim ${t.changes}`)))),
            sec('ta-wait', 'Takım yüzünden bekleyen makineler', 'Makine "takım" nedeniyle beklemeye alındığında sayılır.', ...((a.waiting ?? []).length ? a.waiting.map((w) => h('div', { class: 'item', 'data-testid': 'ta-waiting' }, h('b', {}, w.machineCode), ` — ${w.stops} bekleme · ${minutesText(w.minutes)}`, w.openNow ? h('span', { class: 'pill warn' }, 'şu an bekliyor') : null)) : [empty('Takım beklemesi kaydı yok.')])),
            sec('ta-trend', 'Son 12 hafta tüketim', null, h('div', { style: 'display:flex;gap:4px;align-items:end;height:84px', role: 'img', 'aria-label': (a.weeks ?? []).map((w) => `${dateTr(w.week)} haftası ${w.consumed}`).join(', ') }, ...(a.weeks ?? []).map((w) => h('div', { 'data-testid': 'ta-week', title: `${dateTr(w.week)} haftası: ${w.consumed}`, style: 'flex:1;text-align:center;font-size:11px' }, String(w.consumed), h('div', { style: `height:${Math.round(60 * w.consumed / max)}px;background:#1d4ed8;border-radius:3px 3px 0 0` }))))),
            a.prices ? sec('ta-price', 'Alım fiyatı alarmı', `Aynı kalemin aynı para birimindeki önceki alışlarının ortancasıyla karşılaştırılır; %50'den fazla sapan listelenir. Karşılaştırılan ${a.prices.checked}, önceki alışı olmayan ${a.prices.noHistory}.`,
                ...(a.prices.alarms.length ? a.prices.alarms.map((p) => { const k = PRICE_KIND_TR[p.kind] ?? [p.kind, 'warn']; return h('div', { class: 'item', 'data-testid': 'ta-price-alarm', 'data-kind': p.kind }, h('b', {}, p.materialCode), ` — ${price(p.unitPrice, p.currency)} · alışılan ${price(p.usualPrice, p.currency)} · ${dateTr(p.at)} `, h('span', { class: `pill ${k[1]}` }, k[0])); }) : [empty('Sapan fiyat yok.')])) : null,
            h('div', { class: 'mut', style: 'font-size:12px;margin-top:12px', 'data-testid': 'ta-note' }, `${a.historyOk ? '' : 'Anormal tüketim uyarısı için en az 120 günlük kayıt gerekir; henüz yok. '}Takım maliyeti gösterilmez: fiziksel takımlara alım fiyatı bağlı değil.`));
    }
    async function load() {
        const my = ++seq;
        body.replaceChildren(empty('Yükleniyor…'));
        let next;
        try { next = view(await api.analytics(days)); }
        catch (e) { next = h('div', { class: 'banner error', 'data-testid': 'ta-error' }, errorText(e)); }
        if (my === seq) body.replaceChildren(next);                       // geç gelen eski dönem yeni seçimin üstüne yazmaz
    }
    const sel = h('select', { 'data-testid': 'ta-days', 'aria-label': 'Dönem', onChange: (e) => { days = Number(e.target.value); void load(); } }, ...ANALYTICS_PERIODS.map((d) => h('option', { value: String(d), ...(d === days ? { selected: true } : {}) }, `Son ${d} gün`)));
    let opened = false;
    return h('details', { class: 'panel', 'data-testid': 'tool-analytics', onToggle: (e) => { if (e.currentTarget.open && !opened) { opened = true; void load(); } } },
        h('summary', { style: 'cursor:pointer;font-weight:700;font-size:17px' }, 'Takım analizi (tüketim, bekleme, uyarılar)'), h('div', { style: 'margin-top:8px' }, sel), body);
}
