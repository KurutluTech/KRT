// KMI r60 · 059 Üretime çıkış ve ara stok: hangi iş emrinin malzemesi ayrıldı, çıktı, harcandı; parçalar hangi operasyonda bekliyor.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { STATE_TR, parseQty } from '../../../../packages/domain/src/stockCount.js';
import { WO_TR, hasShortage, inProduction, lotMoves, usageGap, wipOf, woNo } from '../../../../packages/domain/src/wip.js';
import { errorText } from '../errorText.js';
import { KX_CSS, card, chip, emptyState, fold } from '../kx.js';
const CSS = `.wip{--l:1px solid #1e293b}.wip small{display:block;color:#94a3b8}.wip .stack{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}.wip .blk{border-top:var(--l);padding:10px 0}.wip .nums{display:flex;flex-wrap:wrap;gap:6px 18px;margin:4px 0}.wip .nums b{color:#fff}.wip .nums .bad{color:#fca5a5}
.wip .row{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin-top:8px}.wip .row .f{flex:1 1 110px;min-width:0;max-width:160px}.wip .row .f.w{flex:2 1 220px;max-width:420px}.wip .tabs{display:flex;flex-wrap:wrap;gap:8px}.wip details.fold{width:100%;max-width:none}.wip details.fold>summary{flex-wrap:wrap}.wip summary .ttl{flex:1 1 220px;min-width:0}.wip .op{display:grid;gap:2px 12px;grid-template-columns:minmax(0,1fr) auto;border-top:var(--l);padding:8px 0}.wip .op .s{grid-column:1/-1;color:#cbd5e1}`;
const num = (v) => Number(v).toLocaleString('tr-TR', { maximumFractionDigits: 3 });
const btn = (testid, cls, text, onClick, x = {}) => h('button', { type: 'button', class: cls, 'data-testid': testid, onClick, ...x }, text);
const f = (label, input, wide) => h('label', { class: `f${wide ? ' w' : ''}` }, h('span', { class: 'lbl' }, label), input);
const MOVE = { ISSUE: ['Üretime çıkar', 'primary', 'üretime çıktı'], UNRESERVE: ['Ayırmayı bırak', 'ghost', 'ayırması bırakıldı'], CONSUME: ['Harcandı yaz', 'primary', 'harcandı yazıldı'], RETURN: ['Depoya iade', 'ghost', 'depoya iade edildi'] };
const reqId = () => `wip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export async function renderWipScreen(container, api, opts = {}) {
    let d, view = 'all', only = opts.wo ? String(opts.wo).toLowerCase() : null, busy = false;
    const opened = new Set(only ? [only] : []);
    const banner = h('div', { 'data-testid': 'wip-banner', class: 'banner', role: 'status', hidden: true });
    const say = (kind, text) => { banner.hidden = !text; banner.className = `banner ${kind === 'error' ? 'bad' : 'ok'}`; banner.textContent = text ?? ''; if (text) banner.scrollIntoView?.({ block: 'nearest' }); };
    const body = h('div', { class: 'stack' });
    const root = h('div', { class: 'kx wip', 'data-testid': 'wip-root' }, h('style', {}, KX_CSS + CSS), h('h1', {}, 'Üretime çıkış ve ara stok'), h('div', { class: 'mut' }, 'Malzeme: ayır → üretime çıkar → harcandı yaz ya da iade et. Parça adetleri operasyon beyanlarından gelir; burada değiştirilmez.'), banner, body);
    async function act(fn, ok) {
        if (busy)
            return;
        busy = true;
        try {
            const r = await fn();
            d = await api.overview();
            draw();
            const t = typeof ok === 'function' ? ok(r) : { text: ok };
            say(t.error ? 'error' : 'ok', t.text);
        }
        catch (e) {
            say('error', errorText(e));
        }
        finally {
            busy = false;
        }
    }
    const qtyInput = (testid, label, max) => { const i = h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-testid': testid, 'aria-label': label }); i.value = String(max).replace('.', ','); return i; };
    function readQty(input, max, limitText) {
        const v = parseQty(input.value);
        if (v == null || Number.isNaN(v) || v <= 0)
            return say('error', 'Miktarı yazın. Binlik ayırıcı kullanmayın (ör. 1234 veya 12,5).'), null;
        if (v > max)
            return say('error', `${limitText}: en çok ${num(max)}.`), null;
        return v;
    }
    function heldRow(w, x) {
        const moves = d.canMove ? lotMoves(x, w.closed) : [], blocked = Number(x.reserved) > 0 && x.state !== 'AVAILABLE';
        const part = (label, kinds, max) => {
            const ms = moves.filter((m) => kinds.includes(m.kind));
            if (!ms.length)
                return null;
            const q = qtyInput(`wip-q-${kinds[0].toLowerCase()}`, `${x.lotNo} ${label} miktarı`, max), id = reqId(); // çift tıklama ikinci hareket yazmaz
            return h('div', { class: 'row' }, f(label, q), ...ms.map((m) => btn(`wip-${m.kind.toLowerCase()}`, MOVE[m.kind][1], MOVE[m.kind][0], () => { const v = readQty(q, m.max, label); if (v != null) void act(() => api.move(w.id, x.lotId, m.kind, v, `${id}-${m.kind}`), `${x.lotNo}: ${num(v)} ${MOVE[m.kind][2]}.`); })));
        };
        return h('div', { class: 'blk', 'data-testid': 'wip-held' }, h('b', {}, x.lotNo ?? '—'), h('small', {}, `${x.item}${x.place ? ` · raf ${x.place}` : ''} · ayrılan ${num(x.reserved)} · üretimde ${num(x.issued)}`), blocked ? h('div', {}, chip(`${STATE_TR[x.state] ?? x.state}: üretime çıkarılamaz`, 'bad')) : null, part('Ayrılan', ['ISSUE', 'UNRESERVE'], Number(x.reserved)), part('Üretimde', ['CONSUME', 'RETURN'], Number(x.issued)));
    }
    function materialRow(w, m) {
        const gap = usageGap(m), short = Number(m.shortage), lots = d.freeLots.filter((l) => l.item === m.item);
        const n = (label, v, bad) => h('span', { class: bad ? 'bad' : '' }, `${label} `, h('b', {}, num(v)));
        let pick = null;
        if (d.canMove && short > 0 && !w.closed && lots.length) {
            const s = h('select', { 'data-testid': 'wip-lot', 'aria-label': `${m.item} lotu` }, ...lots.map((l, i) => h('option', { value: l.lotId }, `${l.lotNo ?? '—'} · boşta ${num(l.free)}${l.place ? ` · raf ${l.place}` : ''}${i === 0 ? ' · en eski' : ''}`)));
            const cur = () => lots.find((l) => l.lotId === s.value) ?? lots[0], q = qtyInput('wip-q-reserve', `${m.item} ayrılacak miktar`, Math.min(short, Number(lots[0].free))), id = reqId();
            s.addEventListener('change', () => { q.value = String(Math.min(short, Number(cur().free))).replace('.', ','); });
            pick = h('div', { class: 'row' }, f('Lot (eskiden yeniye)', s, true), f('Miktar', q), btn('wip-reserve', 'primary', 'Ayır', () => { const l = cur(), v = readQty(q, Number(l.free), 'Lotta boşta olan'); if (v != null) void act(() => api.move(w.id, l.lotId, 'RESERVE', v, `${id}-${l.lotId.slice(0, 8)}`), `${l.lotNo}: ${num(v)} ayrıldı.`); }));
        }
        return h('div', { class: 'blk', 'data-testid': 'wip-mat' }, h('b', {}, m.item), h('div', { class: 'nums' }, n('Gereken', m.required), n('Ayrılan', m.reserved), n('Üretimde', m.issued), n('Harcanan', m.consumed), short > 0 ? n('Eksik', short, true) : null),
            gap == null ? null : h('small', { 'data-testid': 'wip-gap' }, `İşlenen adede göre beklenen harcama ${num(m.standard)} · fark ${gap > 0 ? '+' : ''}${num(gap)}`), pick, d.canMove && short > 0 && !w.closed && !lots.length ? h('small', {}, 'Boşta lot görünmüyor. Satınalma talebi ya da giriş kalite durumuna bakın.') : null);
    }
    function opRow(o) {
        const s = [[o.first ? 'başlanacak' : 'bekleyen', o.waiting], ['kalite serbest bırakacak', o.unreleased], ['sonraki operasyona geçecek', o.moving], ['düzeltmede', o.rework], ['kısa kapatıldı, hesabı yok', o.short]].filter(([, v]) => Number(v) > 0);
        return h('div', { class: 'op', 'data-testid': 'wip-op' }, h('b', {}, `Op ${o.opNo} · ${o.name ?? ''}`), h('span', { class: 'mut' }, `sağlam ${num(o.good)} · fire ${num(o.scrap)}`), s.length ? h('span', { class: 's' }, s.map(([k, v]) => `${num(v)} ${k}`).join(' · ')) : null);
    }
    function woCard(w) {
        const t = wipOf(w.ops), short = hasShortage(w), open = opened.has(w.id);
        const head = h('summary', {}, h('span', { class: 'ttl' }, `${woNo(w.id)} · ${w.product ?? '—'} · ${num(w.planned)} adet`), chip(WO_TR[w.status] ?? w.status, w.closed ? 'off' : 'info'), short ? chip('malzeme eksik', 'bad') : null, w.closed ? chip('kapalı işte malzeme kalmış', 'warn') : null, t.total > 0 ? chip(`ara stok ${num(t.total)}`, 'ok') : null);
        const el = h('details', { class: 'fold', 'data-testid': 'wip-wo', 'data-id': w.id, ...(open ? { open: 'open' } : {}) }, head, h('div', { class: 'in' },
            h('h3', {}, 'Malzeme'), !w.hasBom ? h('div', { class: 'mut' }, 'Bu iş emrine ürün revizyonu bağlı değil; gereken malzeme hesaplanamıyor.') : w.materials.length ? null : h('div', { class: 'mut' }, 'Ürün reçetesinde malzeme yok.'), ...w.materials.map((m) => materialRow(w, m)),
            d.canReserve && short && d.canMove ? h('div', { class: 'row' }, btn('wip-auto', 'ghost', 'Eksikleri en eski lotlardan ayır', () => void act(() => api.autoReserve(w.id), (r) => (r.complete ? { text: 'Bütün eksikler ayrıldı.' } : { error: true, text: `Boştaki stok yetmedi. Kalan eksik: ${r.shortage.map((x) => `${x.materialCode} ${num(x.missing)}`).join(', ')}` })))) : null,
            w.held.length ? h('h3', {}, 'Bu işteki lotlar') : null, ...w.held.map((x) => heldRow(w, x)), h('h3', {}, 'Operasyonlar'), ...(w.ops.length ? w.ops.map(opRow) : [h('div', { class: 'mut' }, 'Rota operasyonu yok; ara stok izlenemiyor.')]), h('div', { class: 'row' }, h('a', { href: `#/nesne?t=WORK_ORDER&id=${w.id}` }, 'İş emri kartı'))));
        el.addEventListener('toggle', () => { if (el.open) opened.add(w.id); else opened.delete(w.id); });
        return el;
    }
    function draw() {
        const V = { all: ['Hepsi', () => true], short: ['Malzemesi eksik', hasShortage], prod: ['Malzemesi üretimde', inProduction], wip: ['Ara stoku olan', (w) => wipOf(w.ops).total > 0] };
        const base = only ? d.workOrders.filter((w) => w.id === only) : d.workOrders, rows = base.filter(V[view][1]);
        body.replaceChildren(only ? h('div', { class: 'row' }, h('span', { class: 'mut' }, `Yalnız ${woNo(only)} gösteriliyor.`), btn('wip-all', 'ghost', 'Bütün işler', () => { only = null; draw(); })) : h('div', { class: 'tabs', role: 'group', 'aria-label': 'Süz' }, ...Object.entries(V).map(([k, [label, fn]]) => btn(`wip-v-${k}`, k === view ? 'primary' : 'ghost', `${label} (${d.workOrders.filter(fn).length})`, () => { view = k; draw(); }, { 'aria-pressed': String(k === view) }))),
            card({ title: 'İş emirleri', testid: 'wip-list', chip: chip(`${rows.length}`, 'info') }, rows.length ? h('div', { class: 'stack' }, ...rows.map(woCard)) : emptyState('Burada iş emri yok', only ? 'İş emri kapanmış ya da size açık olmayabilir.' : 'Süzgeci değiştirin.', 'wip-empty')));
    }
    mount(container, root);
    try {
        d = await api.overview();
        draw();
    }
    catch (e) {
        body.replaceChildren(h('div', { class: 'banner bad', 'data-testid': 'wip-load-error' }, `Yüklenemedi: ${errorText(e)}`));
    }
}
