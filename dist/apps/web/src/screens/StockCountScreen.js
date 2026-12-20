// KMI r59 · 058 Raf ve sayım: hangi lot nerede, önce hangisi kullanılır, rafta gerçekten kaç var. Stok adedi yalnız ikinci kişinin onayıyla değişir.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { depoPayload, normBin } from '../../../../packages/domain/src/stationLink.js';
import { STATE_TR, fifoFirst, isCounter, lineDiff, parseQty, submitBlock } from '../../../../packages/domain/src/stockCount.js';
import { errorText } from '../errorText.js';
import { KX_CSS, card, chip, emptyState, fold } from '../kx.js';
import { renderLabel } from './LabelScreen.js';
import { SHEET_PRINT } from './MachineLabelsScreen.js';
const CSS = `.sc .ln{display:grid;gap:8px;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,2fr) auto;align-items:end;border-top:1px solid #1e293b;padding:10px 0}.sc small{display:block;color:#94a3b8}.sc details.fold{width:100%;max-width:none}.sc .banner.diff{background:#78350f;border-color:#f59e0b;color:#fef3c7}.sc .tw-t.lots{min-width:0}.sc .row{display:flex;flex-wrap:wrap;gap:8px;align-items:end}.sc .row .f{flex:1 1 180px;min-width:0}.sc .stack{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
@media (max-width:600px){.sc .ln{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.sc .ln>:first-child,.sc .ln>:last-child{grid-column:1/-1}.sc .lots thead{display:none}.sc .lots tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);border-top:1px solid #1e293b;padding:6px 0}.sc .lots td{border:0}.sc .lots td:last-child{grid-column:1/-1}.sc .lots select{width:100%}}
@media print{.sc>:not(.ml-sheet){display:none!important}}`;
const num = (v) => Number(v).toLocaleString('tr-TR', { maximumFractionDigits: 3 });
const signed = (v) => `${v > 0 ? '+' : ''}${num(v)}`;
const ST = { OPEN: ['Sayılıyor', 'info'], SUBMITTED: ['Karar bekliyor', 'warn'], CLOSED: ['Kapandı', 'ok'], CANCELLED: ['İptal', 'off'] };
const DEC = { MATCH: ['tutuyor', 'ok'], APPROVED: ['düzeltildi', 'ok'], REJECTED: ['reddedildi', 'off'] };
const btn = (testid, cls, text, onClick, x = {}) => h('button', { type: 'button', class: cls, 'data-testid': testid, onClick, ...x }, text);
const f = (label, input) => h('label', { class: 'f' }, h('span', { class: 'lbl' }, label), input);
const inp = (testid, x = {}) => h('input', { type: 'text', 'data-testid': testid, autocomplete: 'off', ...x });

export async function renderStockCountScreen(container, api, opts = {}) {
    let d, place = normBin(opts.place) ?? '', busy = false;
    const banner = h('div', { 'data-testid': 'sc-banner', class: 'banner', role: 'status', hidden: true });
    const say = (kind, text) => { banner.hidden = !text; banner.className = `banner ${kind === 'error' ? 'bad' : kind === 'diff' ? 'diff' : 'ok'}`; banner.textContent = text ?? ''; if (text) banner.scrollIntoView?.({ block: 'nearest' }); };
    const body = h('div', { class: 'stack' }), sheet = h('div', { class: 'ml-sheet', 'data-testid': 'ml-sheet' });
    const root = h('div', { class: 'kx sc', 'data-testid': 'sc-root' }, h('style', {}, KX_CSS + CSS + SHEET_PRINT), h('h1', {}, 'Raf ve sayım'), h('div', { class: 'mut' }, 'Hammadde ve bitmiş ürün lotlarının rafı, kullanım sırası ve sayımı. Bakım deposu ayrıdır.'), banner, body, sheet);
    // Hata olursa yazılanlar yerinde kalır; yalnız başarıda sayfa yenilenir. Yenilenirken diğer satırlara yazılmış ama kaydedilmemiş sayılar korunur.
    async function act(fn, ok) {
        if (busy)
            return;
        busy = true;
        try {
            const r = await fn();
            const keep = new Map([...body.querySelectorAll('[data-draft]')].map((e) => [e.getAttribute('data-draft'), e.value]));
            d = await api.overview();
            draw(keep);
            say(r?.diff || r?.diffs ? 'diff' : 'ok', typeof ok === 'function' ? ok(r) : ok);
        }
        catch (e) {
            say('error', errorText(e));
        }
        finally {
            busy = false;
        }
    }
    const placeSelect = (testid, empty, value = '') => { const s = h('select', { 'data-testid': testid }, h('option', { value: '' }, empty), ...d.places.filter((p) => p.active || p.code === value).map((p) => h('option', { value: p.code }, p.name ? `${p.code} · ${p.name}` : p.code))); s.value = value; return s; };
    function countLine(c, l, keep) {
        const who = h('div', {}, h('b', {}, l.lotNo ?? '—'), h('small', {}, `${l.kind === 'RAW' ? 'Hammadde' : 'Ürün'} · ${l.item}${l.place ? ` · raf ${l.place}` : ' · rafı yok'}`));
        const diff = lineDiff(l), res = diff == null ? null : diff === 0 ? chip('tutuyor', 'ok') : chip(`fark ${signed(diff)} (kayıt ${num(l.expected)}, sayılan ${num(l.counted)})`, 'warn');
        if (c.status === 'OPEN' && d.canWrite) {
            const q = inp('sc-qty', { inputmode: 'decimal', placeholder: 'sayılan', 'aria-label': `${l.lotNo} sayılan adet`, 'data-draft': `q${l.id}` }), n = inp('sc-note', { maxlength: '300', placeholder: 'fark varsa açıklama', 'aria-label': `${l.lotNo} açıklama`, 'data-draft': `n${l.id}` });
            q.value = l.counted == null ? keep.get(`q${l.id}`) ?? '' : String(l.counted).replace('.', ',');
            n.value = l.counted == null ? keep.get(`n${l.id}`) ?? '' : l.note ?? '';
            return h('div', { class: 'ln', 'data-testid': 'sc-line' }, h('div', {}, who, res), q, n, btn('sc-save', l.counted == null ? 'primary' : 'ghost', l.counted == null ? 'Kaydet' : 'Yeniden yaz', () => {
                const v = parseQty(q.value);
                if (v == null || Number.isNaN(v))
                    return say('error', v == null ? 'Sayılan adedi yazın. Rafta yoksa 0 yazın.' : 'Adet anlaşılamadı. Binlik ayırıcı kullanmadan yazın (ör. 1234 veya 12,5).');
                void act(() => api.enter(l.id, v, n.value.trim()), (r) => (r.diff === 0 ? `${l.lotNo}: tutuyor.` : `${l.lotNo}: fark ${signed(r.diff)}. Yeniden sayın; fark doğruysa açıklama yazıp kaydedin.`));
            }));
        }
        const st = DEC[l.decision], can = c.status === 'SUBMITTED' && !l.decision && d.canDecide, mine = can && isCounter(c, l, d.me);
        const why = inp('sc-why', { maxlength: '300', placeholder: 'karar gerekçesi', 'aria-label': `${l.lotNo} karar gerekçesi`, 'data-draft': `w${l.id}` });
        why.value = keep.get(`w${l.id}`) ?? '';
        const decide = (yes) => () => {
            if (why.value.trim().length < 5)
                return say('error', 'Karar gerekçesini yazın (en az 5 karakter).');
            void act(() => api.decide(l.id, yes, why.value.trim()), yes ? `${l.lotNo}: stok düzeltildi.` : `${l.lotNo}: fark reddedildi, stok değişmedi.`);
        };
        return h('div', { style: 'border-top:1px solid #1e293b;padding:10px 0', 'data-testid': 'sc-line' }, who, res, st && l.decision !== 'MATCH' ? chip(st[0], st[1]) : null, l.note ? h('div', { class: 'mut' }, `Açıklama: ${l.note}`) : null, l.decisionReason ? h('div', { class: 'mut' }, `Karar: ${l.decisionReason}`) : null,
            mine ? h('div', { class: 'mut', 'data-testid': 'sc-mine' }, 'Bu sayımda siz yer aldınız; farka başka bir yetkili karar verir.') : can ? h('div', { class: 'row' }, f('Gerekçe', why), btn('sc-approve', 'primary', diff < 0 && Number(l.counted) === 0 ? 'Onayla: rafta yok' : 'Onayla: stoku düzelt', decide(true)), btn('sc-reject', 'ghost', 'Reddet', decide(false))) : null);
    }
    function countCard(c, keep) {
        const st = ST[c.status], title = `${c.countNo} · ${c.place ? `raf ${c.place}` : 'tüm depo'}`, why = inp('sc-cancel-why', { placeholder: 'iptal gerekçesi', maxlength: '300' });
        const lines = c.lines.map((l) => countLine(c, l, keep));
        if (c.status === 'CLOSED' || c.status === 'CANCELLED')
            return fold(`${title} · ${st[0]}${c.closeReason ? ` · ${c.closeReason}` : ''}`, lines, false, 'sc-old');
        const left = c.lines.filter((l) => l.counted == null).length;
        return card({ title, testid: 'sc-count', attrs: { 'data-no': c.countNo }, chip: chip(c.status === 'OPEN' ? `${c.lines.length - left}/${c.lines.length} sayıldı` : st[0], st[1]) }, h('div', { class: 'mut' }, c.status === 'OPEN' ? 'Kayıttaki adet, siz sayıp kaydedene kadar gösterilmez.' : 'Stok, yalnız onaylanan satırlarda değişir.'), ...lines,
            c.status === 'OPEN' && d.canWrite ? h('div', { class: 'stack', style: 'margin-top:12px' }, h('div', {}, btn('sc-submit', 'primary', 'Sayımı bitir', () => {
                const b = submitBlock(c);
                if (b)
                    return say('error', b);
                void act(() => api.submit(c.id), (r) => (r.diffs ? `${r.diffs} fark ikinci kişinin kararını bekliyor. Stok henüz değişmedi.` : 'Bütün lotlar tuttu; sayım kapandı.'));
            })), fold('Sayımı iptal et', [h('div', { class: 'row' }, f('Gerekçe', why), btn('sc-cancel', 'ghost', 'İptal et', () => void act(() => api.cancel(c.id, why.value.trim()), 'Sayım iptal edildi; stok değişmedi.')))], false, 'sc-cancel-fold')) : null);
    }
    function newCount() {
        const s = placeSelect('sc-new-place', 'Tüm depo', d.places.some((p) => p.code === place) ? place : '');
        return card({ title: 'Yeni sayım', testid: 'sc-new' }, h('div', { class: 'row' }, f('Nerede sayılacak?', s), btn('sc-open', 'primary', 'Sayımı başlat', () => void act(() => api.open(s.value), (r) => `${r.countNo} açıldı: ${r.lines} lot sayılacak.`))));
    }
    function lotsCard() {
        const first = fifoFirst(d.lots), rows = d.lots.filter((l) => !place || l.place === place), sel = placeSelect('sc-filter', 'Tüm raflar', place);
        if (place && !d.places.some((p) => p.code === place))
            sel.append(h('option', { value: place, selected: 'selected' }, `${place} (tanımsız)`));
        sel.addEventListener('change', () => { place = sel.value; draw(); });
        const lot = (l) => {
            const s = placeSelect('sc-lot-place', '— raf seçin —', l.place ?? '');
            s.setAttribute('aria-label', `${l.lotNo} rafı`);
            s.addEventListener('change', () => { if (s.value) void act(() => api.place(l.id, s.value), `${l.lotNo} → raf ${s.value}`); else s.value = l.place ?? ''; });
            return h('tr', { 'data-testid': 'sc-lot' }, h('td', {}, h('b', {}, l.item), h('div', { class: 'mut' }, l.kind === 'RAW' ? 'Hammadde' : 'Ürün')), h('td', {}, l.lotNo ?? '—', l.heatNo ? h('div', { class: 'mut' }, `şarj ${l.heatNo}`) : null, first.has(l.id) ? h('div', {}, chip('önce bunu kullan', 'ok', { 'data-testid': 'sc-fifo' })) : null),
                h('td', {}, l.onHand == null ? 'sayılıyor' : num(l.onHand), l.reserved > 0 ? h('div', { class: 'mut' }, `${num(l.reserved)} ayrılmış`) : null), h('td', {}, STATE_TR[l.state] ?? l.state), h('td', {}, d.canWrite && d.places.some((p) => p.active) ? s : l.place ?? '—'));
        };
        return card({ title: 'Raftaki lotlar', testid: 'sc-lots', chip: chip(`${rows.length} lot`, 'info') }, h('div', { class: 'row' }, f('Raf', sel)), rows.length ? h('div', { class: 'tw-wrap', style: 'margin-top:10px' }, h('table', { class: 'tw-t lots' }, h('thead', {}, h('tr', {}, ...['Malzeme / ürün', 'Lot', 'Rafta', 'Durum', 'Raf'].map((x) => h('th', {}, x)))), h('tbody', {}, ...rows.map(lot)))) : emptyState(place ? `${place} rafında lot yok` : 'Depoda lot yok', place ? 'Lotu rafa koymak için “Tüm raflar” görünümünde rafını seçin.' : 'Mal kabul ve üretimden gelen lotlar burada görünür.', 'sc-empty'));
    }
    function placesCard() {
        const code = inp('sc-place-code', { maxlength: '20', placeholder: 'ör. A-01' }), name = inp('sc-place-name', { maxlength: '80', placeholder: 'ör. giriş, sol raf' });
        const labels = (codes) => { sheet.replaceChildren(...codes.map((b) => renderLabel({ qrPayload: depoPayload(b), labelCode: `DEPO-${b}`, logo: false, fields: [['Stok deposu', `Raf ${b}`]], printNo: 1 }, 'A4_SHEET'))); window.print(); };
        const active = d.places.filter((p) => p.active);
        return fold(`Raflar (${active.length})`, [h('div', { class: 'stack' }, d.canWrite ? h('div', { class: 'row' }, f('Raf kodu', code), f('Açıklama (isteğe bağlı)', name), btn('sc-place-add', 'primary', 'Raf ekle', () => {
                const b = normBin(code.value);
                if (!b)
                    return say('error', 'Raf kodunda yalnız harf (Türkçe karaktersiz), rakam ve tire olabilir; en çok 20 karakter.');
                if (active.some((p) => p.code === b))
                    return say('error', `${b} rafı zaten var.`);
                void act(() => api.savePlace(b, name.value.trim()), `${b} rafı eklendi.`);
            })) : null, ...active.map((p) => h('div', { class: 'row', 'data-testid': 'sc-place' }, h('b', {}, p.code), h('span', { class: 'mut' }, p.name ?? ''), btn('sc-place-label', 'ghost', 'Etiket', () => labels([p.code])), d.canWrite ? btn('sc-place-close', 'ghost', 'Kapat', () => void act(() => api.savePlace(p.code, p.name, false), `${p.code} rafı kapatıldı.`)) : null)),
            active.length > 1 ? h('div', {}, btn('sc-labels', 'ghost', 'Bütün raf etiketlerini yazdır', () => labels(active.map((p) => p.code)))) : null, h('div', { class: 'mut' }, 'Etikette yalnız raf kodu vardır. Okutunca o raf açılır; yetki vermez, işlem başlatmaz.'))], !active.length, 'sc-places');
    }
    function draw(keep = new Map()) {
        const live = d.counts.filter((c) => c.status === 'OPEN' || c.status === 'SUBMITTED'), old = d.counts.filter((c) => !live.includes(c));
        body.replaceChildren(...live.map((c) => countCard(c, keep)), lotsCard(), ...(d.canWrite ? [newCount()] : []), placesCard(), ...(old.length ? [card({ title: 'Geçmiş sayımlar', testid: 'sc-history' }, ...old.map((c) => countCard(c, keep)))] : []));
    }
    mount(container, root);
    try {
        d = await api.overview();
        draw();
    }
    catch (e) {
        body.replaceChildren(h('div', { class: 'banner bad', 'data-testid': 'sc-load-error' }, `Yüklenemedi: ${errorText(e)}`));
    }
}
