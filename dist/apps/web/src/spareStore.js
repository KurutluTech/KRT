// KMI r51 · Bakım deposu ortak parçaları: arıza kaydında kullanılan parça + özet. Adedi ve yetkiyi sunucu belirler; aynı istek iki kez yazılmaz.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { pill } from './ds.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
export const numTr = (v) => String(Number(v)).replace('.', ',');
export const requestId = () => `ui-yedek-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
export const KIND_TR = { IN: 'Giriş', OUT: 'Çıkış', COUNT: 'Sayım', VOID: 'Geri alma' };
export const stockPill = (s) => (s ? pill(`Depoda ${numTr(s.onHand)} ${s.unit}${s.bin ? ` · Raf ${s.bin}` : ''}`, Number(s.onHand) === 0 ? 'bad' : s.low ? 'warn' : 'ok') : null);
/** Defter satırı; geri alma gerekçeyle, ters kayıt olarak. */
export function moveRow(r, { api, onDone, showPart }) {
    const err = h('div', {}), host = h('span', {});
    if (r.canVoid)
        host.append(h('button', { type: 'button', class: 'ghost', 'data-testid': 'sp-void', onClick: () => {
                const why = h('input', { type: 'text', maxlength: '300', 'data-testid': 'sp-void-why', placeholder: 'Neden geri alınıyor? (en az 5 karakter)' });
                const ok = h('button', { type: 'button', class: 'danger', 'data-testid': 'sp-void-ok', onClick: async () => {
                        ok.disabled = true;
                        try {
                            await api.spareVoid(r.id, why.value.trim());
                            await onDone();
                        }
                        catch (e) {
                            ok.disabled = false;
                            err.className = 'banner error';
                            err.textContent = errorText(e);
                        }
                    } }, 'Geri al');
                host.replaceChildren(why, ok);
            } }, 'Yanlış kayıt'));
    const d = Number(r.delta);
    const amount = showPart ? `${numTr(Math.abs(d))} ${r.unit}${r.kind === 'OUT' ? '' : ` · ${KIND_TR[r.kind].toLocaleLowerCase('tr-TR')}`}` : `${d > 0 ? '+' : ''}${numTr(d)} → ${numTr(r.balance)} ${r.unit}`;
    return h('div', { 'data-testid': 'sp-move', 'data-kind': r.kind, style: `border-top:1px solid #1e293b;padding:8px 0;display:grid;gap:4px;font-size:13px${r.voided ? ';opacity:.6' : ''}` },
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, h('b', {}, showPart ? r.name : KIND_TR[r.kind]), showPart && r.partNo ? h('code', { style: 'color:#f5d98a' }, r.partNo) : null, pill(amount, r.kind === 'COUNT' && d !== 0 ? 'warn' : ''), r.voided ? pill('Geri alındı') : null, !showPart && r.machineCode ? h('span', {}, `Tezgâh ${r.machineCode}`) : null, host),
        h('div', { class: 'mut' }, [formatStamp(r.createdAt), r.by, r.note].filter(Boolean).join(' · ')), err);
}
/** Arıza/bakım kaydında kullanılan parçalar: ara, adet yaz, düş. */
export function createTicketParts({ api, ticketId }) {
    const list = h('div', { 'data-testid': 'tp-list', 'aria-live': 'polite' }, 'Okunuyor…'), add = h('div', {}), msg = h('div', { 'data-testid': 'tp-msg', 'aria-live': 'polite' });
    async function load() {
        try {
            const r = await api.spareHistory(null, ticketId);
            list.replaceChildren(...(r.rows.length ? r.rows.map((x) => moveRow(x, { api, onDone: load, showPart: true })) : [h('div', { class: 'mut' }, 'Bu kayda depodan parça yazılmamış.')]));
            if (r.canAdd && !add.childElementCount)
                add.append(picker());
            if (!r.canAdd)
                add.replaceChildren();
        }
        catch (e) {
            list.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
        }
    }
    function picker() {
        const q = h('input', { type: 'search', maxlength: '100', 'data-testid': 'tp-q', placeholder: 'Kullanılan parçayı ara: ad, numara, raf…', 'aria-label': 'Depoda parça ara', style: 'width:100%' }), out = h('div', {});
        let seq = 0, timer;
        async function find() {
            const t = q.value.trim(), my = ++seq;
            if (t.length < 2)
                return out.replaceChildren();
            try {
                const r = await api.spares(t, null, false, 8);
                if (my !== seq)
                    return;
                out.replaceChildren(...(r.rows.length ? r.rows.map(hit) : [h('div', { class: 'mut', 'data-testid': 'tp-none' }, 'Depoda böyle bir parça kartı yok.')]));
            }
            catch (e) {
                if (my === seq)
                    out.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
            }
        }
        function hit(i) {
            const req = requestId(), n = h('input', { type: 'text', inputmode: 'decimal', value: '1', 'data-testid': 'tp-qty', 'aria-label': 'Adet', style: 'width:70px' });
            const use = h('button', { type: 'button', class: 'okb', 'data-testid': 'tp-use', disabled: Number(i.onHand) === 0, onClick: async () => {
                    use.disabled = true;
                    try {
                        const left = await api.spareMove(i.id, 'OUT', n.value.trim(), null, ticketId, null, req);
                        msg.className = 'banner info';
                        msg.textContent = `${i.name}: ${n.value.trim()} ${i.unit} kullanıldı, depoda ${numTr(left)} kaldı.`;
                        q.value = '';
                        out.replaceChildren();
                        await load();
                    }
                    catch (e) {
                        use.disabled = false;
                        msg.className = 'banner error';
                        msg.textContent = errorText(e);
                    }
                } }, 'Kullan');
            return h('div', { 'data-testid': 'tp-hit', style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-top:1px solid #1e293b;padding:8px 0' }, h('b', {}, i.name), i.partNo ? h('code', { style: 'color:#f5d98a' }, i.partNo) : null, stockPill(i), n, use);
        }
        q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => void find(), 250); });
        return h('div', { style: 'margin-top:8px' }, q, out);
    }
    void load();
    return { el: h('div', { 'data-testid': 'tp', style: 'display:grid;gap:6px' }, msg, list, add), load };
}
/** Bakım ekranındaki tek satırlık depo özeti. */
export function createSpareSummary({ api }) {
    const out = h('span', { 'data-testid': 'sp-sum' }, 'Okunuyor…');
    void api.spares(null, null, true, 1).then((r) => out.replaceChildren(r.lowTotal ? pill(`${r.lowTotal} parça asgari adedin altında`, 'warn') : pill('Asgari adedin altında parça yok', 'ok'), ' ', r.criticalMissing.length ? pill(`${r.criticalMissing.length} kritik yedek depoda yok`, 'bad') : ''), (e) => out.replaceChildren(h('span', { class: 'mut' }, errorText(e))));
    return h('div', { class: 'panel', 'data-testid': 'sp-panel', style: 'display:flex;gap:10px;flex-wrap:wrap;align-items:center' }, h('h2', { style: 'margin:0' }, 'Bakım deposu'), out, h('a', { href: '#/bakim-depo', class: 'btn ghost', 'data-testid': 'sp-open' }, 'Depoyu aç →'));
}
