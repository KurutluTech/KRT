// KMI r56 · Ölçüm föyü: kontrol planının karakteristikleri, ölçüm girişi, tolerans sonucu, eğilim. Değerler ELLE girilir; cihazdan otomatik okuma yoktur.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { SPC_MIN, driftOf, dueRows, isGauge, isInside, latestByCode, limitText, limitsOf, numTr, parseMeasured, progressOf, spcOf, trendOf } from '../../../packages/domain/src/measurement.js';
export const CAL_TR = { VALID: 'kalibrasyon geçerli', UNKNOWN: 'kalibrasyon belgesi yok', EXPIRED: 'kalibrasyonu geçmiş', UNREGISTERED: 'kayıtlı cihaz değil' };
export const MEASURE_CSS = `
.ms{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;font-size:13.5px}.ms .mu{color:#8da0bd;font-size:12.5px}.ms .top{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));gap:8px}
.ms label{display:grid;gap:4px;font-size:12px;color:#b6c3d8;min-width:0}.ms input,.ms select{min-height:44px;width:100%;max-width:100%}
.ms .r{display:grid;grid-template-columns:minmax(0,1fr) 120px 104px;gap:8px;align-items:center;padding:8px 0;border-top:1px solid #1a2a46}.ms .r .n{min-width:0;overflow-wrap:anywhere}.ms .r .n b{color:#e9eef7}
.ms .v{font-weight:700;font-size:12.5px}.ms .v.PASS{color:#58c99a}.ms .v.FAIL{color:#ff8a80}.ms .inp{display:grid;gap:4px;min-width:0}
.ms svg{width:100%;height:auto;display:block}.ms table{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums}.ms td,.ms th{text-align:left;padding:4px 6px 4px 0;border-bottom:1px solid #1a2a46;overflow-wrap:anywhere}
@media(max-width:560px){.ms .r{grid-template-columns:minmax(0,1fr) 112px}.ms .r .v{grid-column:1/-1}}`;
const SVG = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v)); e.append(...kids); return e; };
const RES_TR = { PASS: 'uygun', FAIL: 'tolerans dışı' };
export const valueText = (m) => m.gauge ? (m.gauge === 'GO' ? 'mastar geçti' : 'mastar geçmedi') : `${numTr(m.measured)} ${m.unit}`;
/** Tek seri çizgi; sınırlar kesikli. Tolerans dışı nokta hem renk hem şekille (kare) ayrılır; her noktanın üstünde değeri yazar. */
export function trendChart(c, points) {
    const W = 520, H = 150, L = 58, R = 12, T = 12, B = 24, { lo, hi } = limitsOf(c), v = points.map((p) => Number(p.measured));
    const a = Math.min(lo, ...v), b = Math.max(hi, ...v), pad = (b - a || 1) * 0.08, y = (x) => T + (1 - (x - a + pad) / (b - a + 2 * pad)) * (H - T - B);
    const x = (i) => L + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - L - R);
    const line = (val) => [s('line', { x1: L, x2: W - R, y1: y(val), y2: y(val), stroke: '#8da0bd', 'stroke-dasharray': '4 4', 'stroke-width': 1 }), s('text', { x: L - 6, y: y(val) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#b6c3d8' }, numTr(val))];
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'data-testid': 'ms-chart', 'aria-label': `${c.code} eğilimi: ${points.map((p) => `parça ${p.pieceNo} ${numTr(p.measured)}`).join(', ')} ${c.unit}; sınırlar ${limitText(c)}` }, ...line(hi), ...line(lo),
        s('polyline', { points: v.map((q, i) => `${x(i)},${y(q)}`).join(' '), fill: 'none', stroke: '#5cc8e6', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    points.forEach((p, i) => {
        const bad = p.result === 'FAIL', cx = x(i), cy = y(v[i]);
        svg.append(s('g', {}, s('title', {}, `Parça ${p.pieceNo}: ${numTr(p.measured)} ${c.unit} · ${RES_TR[p.result]}`), s('circle', { cx, cy, r: 12, fill: 'transparent' }),
            bad ? s('rect', { x: cx - 5, y: cy - 5, width: 10, height: 10, fill: '#ff8a80', stroke: '#0b162a', 'stroke-width': 2 }) : s('circle', { cx, cy, r: 4, fill: '#5cc8e6', stroke: '#0b162a', 'stroke-width': 2 })));
    });
    const tick = (i, anchor) => s('text', { x: x(i), y: H - 6, 'text-anchor': anchor, 'font-size': 11, fill: '#8da0bd' }, `parça ${points[i].pieceNo}`);
    svg.append(...(points.length === 1 ? [tick(0, 'middle')] : [tick(0, 'start'), tick(points.length - 1, 'end')]));
    return svg;
}
export function spcText(c, points) {
    const q = spcOf(c, points), f = (n) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (!q.ready)
        return `SPC hesaplanmadı: en az ${SPC_MIN} parça gerekir, şu an ${q.n}.`;
    if (q.ppk === null)
        return `SPC hesaplanmadı: ${q.n} değerin hepsi aynı (cihaz çözünürlüğü yetersiz olabilir).`;
    return `${q.n} parça · ortalama ${numTr(Number(q.mean.toFixed(4)))} · standart sapma ${numTr(Number(q.s.toFixed(5)))}${q.pp === null ? '' : ` · Pp ${f(q.pp)}`} · Ppk ${f(q.ppk)}`;
}
const newId = () => `olcum-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`}`;
/** api: { measureSheet(op), measureAdd({...}) } · hold(reason) varsa tolerans dışında HOLD düğmesi görünür. */
export function createMeasureSheet({ api, opId, hold }) {
    const el = h('div', { class: 'ms', 'data-testid': 'ms' }, 'Okunuyor…');
    let msg = null, lastOut = [], trendCode = null;
    async function load() {
        let d;
        try {
            d = await api.measureSheet(opId);
        }
        catch (e) {
            el.replaceChildren(h('div', { class: 'banner error', role: 'alert', 'data-testid': 'ms-error' }, errorText(e)), h('button', { type: 'button', class: 'b', onClick: () => void load() }, 'Yeniden dene'));
            return;
        }
        draw(d);
    }
    function draw(d) {
        const rows = d.plan?.rows ?? [], last = latestByCode(d), p = progressOf(d), due = dueRows(d), kids = [];
        if (msg)
            kids.push(h('div', { class: `banner ${msg[0]}`, role: msg[0] === 'error' ? 'alert' : 'status', 'data-testid': 'ms-msg' }, msg[1]));
        msg = null;
        if (!d.plan) {
            el.replaceChildren(...kids, h('div', { class: 'unk', 'data-testid': 'ms-noplan' }, 'Bu operasyon için yayında kontrol planı yok; ölçüm girilemez. Önce kontrol planı onaylanmalı.'), ...history(d));
            return;
        }
        kids.push(h('div', { 'data-testid': 'ms-head' }, h('b', {}, d.stage === 'FIRST_PIECE' ? 'İlk parça ölçümü' : d.stage === 'IN_PROCESS' ? 'Proses içi ölçüm' : 'Ölçüm'), ` · kontrol planı sürüm ${d.plan.version} · ${p.total} karakteristik`,
            d.stage ? ` · ${p.done} ölçüldü · ${p.total - p.done} girilmedi` : ' · operasyon bu durumda ölçüm kabul etmiyor', p.out.length ? h('span', { class: 'v FAIL', 'data-testid': 'ms-out' }, ` · tolerans dışı: ${p.out.join(', ')}`) : null));
        if (due.length)
            kids.push(h('div', { class: 'unk', 'data-testid': 'ms-due' }, `Ölçüm zamanı geldi (üretilen ${Number(d.produced)}): ${due.map((x) => `${x.code} · ${x.at}. parça`).join(', ')}`));
        if (lastOut.length && hold) {
            const why = h('input', { type: 'text', 'aria-label': 'HOLD nedeni', 'data-testid': 'ms-hold-why', value: `OP ${d.opNo} ölçüm tolerans dışı: ${lastOut.join('; ')}`.slice(0, 400) });
            kids.push(h('div', { class: 'item red', 'data-testid': 'ms-hold' }, h('div', {}, 'Tolerans dışı ölçüm var. Yeniden ölçüp yeni kayıt girin ya da iş emrini beklemeye alın.'), h('div', { class: 'act' }, why, h('button', { type: 'button', class: 'b bad', 'data-testid': 'ms-hold-go', onClick: () => { if (why.value.trim().length >= 5) hold(why.value.trim()); else why.focus(); } }, 'HOLD aç'))));
        }
        kids.push(...(d.canRecord && d.stage ? form(d, rows, last) : [h('div', { 'data-testid': 'ms-readonly' }, d.stage ? h('div', { class: 'mu' }, 'Ölçüm girme yetkiniz yok; kayıtları görebilirsiniz.') : null, ...rows.map((c) => rowEl(c, last.get(c.code))))]), ...trend(d, rows), ...history(d));
        el.replaceChildren(...kids);
    }
    const rowEl = (c, m, ...inputs) => h('div', { class: 'r', 'data-testid': 'ms-row', 'data-code': c.code }, h('div', { class: 'n' }, h('b', {}, c.code), ` ${c.feature || c.description || ''}`, h('div', { class: 'mu' }, [limitText(c), c.method, c.frequency].filter(Boolean).join(' · ')), m ? h('div', { class: 'mu', 'data-testid': 'ms-last' }, `Son: ${valueText(m)} · parça ${m.pieceNo} · `, h('span', { class: `v ${m.result}` }, RES_TR[m.result])) : null), ...inputs);
    function form(d, rows, last) {
        const vals = new Map(), nextPiece = d.stage === 'FIRST_PIECE' ? 1 : Math.max(1, Number(d.produced));
        const piece = h('input', { type: 'number', min: '1', step: '1', inputmode: 'numeric', value: String(nextPiece), 'data-testid': 'ms-piece' });
        const devs = d.devices ?? [];
        const dev = h('select', { 'data-testid': 'ms-dev' }, h('option', { value: '' }, 'El aleti / diğer (yazın)'), ...devs.map((x) => h('option', { value: x.id, ...(x.calState === 'EXPIRED' ? { disabled: true } : {}) }, `${[x.code, x.name].filter(Boolean).join(' · ')} (${CAL_TR[x.calState]})`)));
        const devText = h('input', { type: 'text', placeholder: 'Örn. Mikrometre 25-50 no 7', maxlength: '120', 'data-testid': 'ms-devtext' }), textBox = h('label', {}, 'Alet ve numarası', devText);
        dev.addEventListener('change', () => { textBox.hidden = textBox.style.display = dev.value ? 'none' : ''; });
        const note = h('input', { type: 'text', maxlength: '300', 'data-testid': 'ms-note' });
        const err = h('div', { class: 'banner error', role: 'alert', 'data-testid': 'ms-formerr', style: 'display:none' });
        const fail = (text, focus) => { err.textContent = text; err.style.display = ''; focus?.focus(); };
        const save = h('button', { type: 'button', class: 'b ok', 'data-testid': 'ms-save' }, 'Ölçümleri kaydet');
        let armed = null, req = null, reqKey = null;
        const reset = () => { armed = null; save.textContent = 'Ölçümleri kaydet'; err.style.display = 'none'; };
        const lines = rows.map((c) => {
            const out = h('span', { class: 'v', 'data-testid': 'ms-verdict' });
            const show = (ok) => { out.className = `v ${ok === null ? '' : ok ? 'PASS' : 'FAIL'}`; out.textContent = ok === null ? '' : ok ? '✓ uygun' : '✕ tolerans dışı'; };
            const inp = h('input', { type: 'text', inputmode: /^-/.test(String(limitsOf(c).lo)) ? 'text' : 'decimal', placeholder: c.unit, 'aria-label': `${c.code} ölçülen (${c.unit})`, 'data-testid': 'ms-val' });
            const g = isGauge(c) ? h('select', { 'aria-label': `${c.code} mastar sonucu`, 'data-testid': 'ms-gauge' }, h('option', { value: '' }, 'mastar: —'), h('option', { value: 'GO' }, 'Geçti'), h('option', { value: 'NOGO' }, 'Geçmedi')) : null;
            const upd = () => {
                reset();
                const t = inp.value.trim(), v = parseMeasured(t);
                if (g)
                    g.disabled = t !== '';
                inp.disabled = !!g?.value;
                if (g?.value)
                    vals.set(c.code, { row: { code: c.code, gauge: g.value }, ok: g.value === 'GO', el: g, text: `${c.code} mastar geçmedi` });
                else if (t)
                    vals.set(c.code, { row: v === null ? null : { code: c.code, measured: v }, ok: v === null ? null : isInside(c, v), el: inp, text: `${c.code} ${t} ${c.unit} (${limitText(c)})` });
                else
                    vals.delete(c.code);
                show(vals.get(c.code)?.ok ?? null);
            };
            inp.addEventListener('input', upd);
            g?.addEventListener('change', upd);
            return rowEl(c, last.get(c.code), h('div', { class: 'inp' }, inp, g), out);
        });
        save.addEventListener('click', async () => {
            const list = [...vals.values()], bad = list.find((x) => !x.row), n = Number(piece.value);
            if (!list.length)
                return fail('En az bir ölçüm girin.');
            if (bad)
                return fail('Sayı anlaşılmadı. Örnek: 32,015', bad.el);
            if (!Number.isInteger(n) || n < 1)
                return fail('Parça numarası 1 veya daha büyük tam sayı olmalı.', piece);
            if (!dev.value && devText.value.trim().length < 3)
                return fail('Ölçüm aletini yazın ya da listeden seçin.', devText);
            const out = list.filter((x) => !x.ok).map((x) => x.text);
            if (out.length && armed !== out.join()) {
                fail(`Tolerans dışı: ${out.join('; ')}. Kayıt sonradan değiştirilemez; değer doğruysa yeniden basın.`);
                armed = out.join();
                save.textContent = 'Değer doğru, kaydet';
                return;
            }
            const body = { opId, planId: d.plan.id, piece: n, rows: list.map((x) => x.row), deviceId: dev.value || null, deviceText: dev.value ? null : devText.value.trim(), note: note.value.trim() || null };
            const key = JSON.stringify(body);
            if (key !== reqKey) { // aynı içerik yeniden gönderilirse aynı istek kimliği: bağlantı kopsa da iki kez yazılmaz
                req = newId();
                reqKey = key;
            }
            save.disabled = true;
            try {
                const r = await api.measureAdd({ ...body, requestId: req });
                lastOut = out;
                msg = [r.out?.length ? 'error' : 'ok', `${r.saved} ölçüm kaydedildi (parça ${n}).${r.out?.length ? ` Tolerans dışı: ${r.out.join(', ')}.` : ''}`];
                await load();
            }
            catch (e) {
                fail(errorText(e));
                save.disabled = false;
            }
        });
        return [h('div', { class: 'top' }, h('label', {}, 'Parça no', piece), h('label', {}, 'Ölçüm cihazı', dev), textBox, h('label', {}, 'Not (isteğe bağlı)', note)), h('div', { class: 'mu' }, 'Yalnız bu aletle ölçtüklerinizi doldurun; başka aletle ölçtüklerinizi ayrı kaydedin. Değerler elle girilir.'), h('div', { 'data-testid': 'ms-rows' }, ...lines), err, h('div', {}, save)];
    }
    function trend(d, rows) {
        const have = rows.filter((c) => trendOf(d, c.code).length);
        if (!have.length)
            return [];
        const host = h('div', { 'data-testid': 'ms-trend-body' }), pick = h('select', { 'aria-label': 'Eğilimi görülecek karakteristik', 'data-testid': 'ms-trend-pick' }, ...have.map((c) => h('option', { value: c.code }, `${c.code} ${c.feature || c.description || ''}`)));
        const show = () => {
            trendCode = pick.value;
            const c = have.find((x) => x.code === trendCode), pts = trendOf(d, c.code), dr = driftOf(pts);
            host.replaceChildren(trendChart(c, pts), h('div', { class: 'mu', 'data-testid': 'ms-spc' }, spcText(c, pts)), dr ? h('div', { class: 'unk', 'data-testid': 'ms-drift' }, `Son 6 parçada değer sürekli ${dr === 'UP' ? 'artıyor' : 'azalıyor'}; takım aşınmasını kontrol edin.`) : '');
        };
        if (have.some((c) => c.code === trendCode))
            pick.value = trendCode;
        pick.addEventListener('change', show);
        show();
        return [h('details', { 'data-testid': 'ms-trend' }, h('summary', { style: 'cursor:pointer;min-height:32px' }, 'Proses içi eğilim'), pick, host)];
    }
    const history = (d) => !(d.measurements ?? []).length ? [] : [h('details', { 'data-testid': 'ms-hist' }, h('summary', { style: 'cursor:pointer;min-height:32px' }, `Ölçüm kayıtları (${d.total})`),
            d.total > d.measurements.length ? h('div', { class: 'mu' }, `Son ${d.measurements.length} kayıt gösteriliyor.`) : null,
            h('div', { style: 'overflow-x:auto' }, h('table', {}, h('thead', {}, h('tr', {}, ...['Kod', 'Değer', 'Parça', 'Alet', 'Ölçen'].map((x) => h('th', {}, x)))), h('tbody', {}, ...[...d.measurements].reverse().slice(0, 200).map((m) => h('tr', { 'data-testid': 'ms-hist-row' }, h('td', {}, m.code), h('td', {}, valueText(m), ' ', h('span', { class: `v ${m.result}` }, RES_TR[m.result])), h('td', {}, String(m.pieceNo)), h('td', {}, `${m.device} (${CAL_TR[m.calState] ?? m.calState})${m.note ? ` · ${m.note}` : ''}`), h('td', {}, `${m.by ?? '—'} · ${formatStamp(m.at)}`)))))),
            d.measurements.length > 200 ? h('div', { class: 'mu' }, 'Tabloda son 200 kayıt var.') : null)];
    void load();
    return { el, load };
}
