// KMI r51 · BAKIM DEPOSU — yedek parça kartı, raf/göz, giriş/çıkış, sayım, raf etiketi. Hammadde ve bitmiş ürün stokundan ayrıdır; fiyat göstermez.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { DS_CSS, pill } from '../ds.js';
import { errorText } from '../errorText.js';
import { dateTr } from '../../../../packages/domain/src/maintenancePlan.js';
import { SPARE_PASTE, parsePartsPaste } from '../../../../packages/domain/src/partsPaste.js';
import { binHref, binPayload, normBin, stationHref } from '../../../../packages/domain/src/stationLink.js';
import { moveRow, numTr, requestId, stockPill } from '../spareStore.js';
import { renderLabel } from './LabelScreen.js';
import { SHEET_PRINT } from './MachineLabelsScreen.js';
const CSS = `${DS_CSS}.sd{max-width:900px;margin:0 auto}.sd .frm{display:grid;gap:10px;border:1px solid #334155;border-radius:12px;padding:12px;margin:8px 0}.sd .frm label{display:grid;gap:4px;font-size:12px;color:#94a3b8}.sd .ln{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.sd .two{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.sd .row{border-top:1px solid #1e293b;padding:12px 0;display:grid;gap:6px}.sd a{color:#67e8f9}.sd button{min-height:44px}.sd textarea{width:100%;padding:10px}@media print{.sd>*:not(.ml-sheet){display:none}}`;
const FIELDS = [['name', 'name', 'Parça adı'], ['part_no', 'partNo', 'Parça no'], ['brand', 'brand', 'Marka'], ['bin', 'bin', 'Raf / göz (ör. A-03)'], ['min_qty', 'minQty', 'Asgari adet'], ['unit', 'unit', 'Birim'], ['note', 'note', 'Not']];
export async function renderSpareDepotScreen(container, api, { bin = null, query = '', create = null } = {}) {
    const btn = (testid, cls, label, onClick, extra) => h('button', { type: 'button', class: cls, 'data-testid': testid, onClick, ...extra }, label);
    const inp = (testid, extra) => h('input', { type: 'text', autocomplete: 'off', 'data-testid': testid, ...extra });
    const q = h('input', { type: 'search', maxlength: '100', value: query, 'data-testid': 'sd-q', placeholder: 'Parça adı, numarası, marka, raf…', 'aria-label': 'Depoda ara', style: 'width:100%' });
    const msg = h('div', { 'data-testid': 'sd-msg', 'aria-live': 'polite' }), tools = h('div', { class: 'ln' }), form = h('div', { 'data-testid': 'sd-form' }), filters = h('div', { class: 'ln', style: 'margin:10px 0' }), out = h('div', { 'data-testid': 'sd-list' }, 'Okunuyor…'), crit = h('div', {}), sheet = h('div', { class: 'ml-sheet', 'data-testid': 'ml-sheet' });
    let low = false, seq = 0, timer, d = null;
    const say = (kind, text) => { msg.className = `banner ${kind}`; msg.textContent = text; msg.scrollIntoView?.({ block: 'nearest' }); };
    /** Düğme tek basışta bir kez çalışır; hata olursa yazılanlar yerinde kalır. */
    const once = (testid, cls, label, fn) => {
        const b = btn(testid, cls, label, async () => {
            b.disabled = true;
            try {
                await fn();
            }
            catch (e) {
                say('error', errorText(e));
            }
            b.disabled = false;
        });
        return b;
    };
    mount(container, h('div', { class: 'kd sd', 'data-testid': 'sd' }, h('style', {}, CSS + SHEET_PRINT), h('h1', {}, 'Bakım deposu'), h('div', { class: 'mut' }, 'Tezgâh yedek parçaları. Hammadde ve bitmiş ürün stokundan ayrı tutulur.'), msg, h('div', { class: 'panel' }, q, filters, tools, form), h('div', { class: 'panel' }, out), crit, sheet));
    async function load() {
        const my = ++seq;
        try {
            const r = await api.spares(q.value.trim() || null, bin, low, 100);
            if (my !== seq)
                return;
            d = r;
            draw();
        }
        catch (e) {
            if (my === seq)
                out.replaceChildren(h('div', { class: 'banner error', 'data-testid': 'sd-error' }, errorText(e)));
        }
    }
    function draw() {
        filters.replaceChildren(bin ? pill(`Raf ${bin}`, 'info') : '', bin ? h('a', { href: '#/bakim-depo', class: 'btn ghost', 'data-testid': 'sd-allbins' }, 'Bütün raflar') : '',
            d.lowTotal || low ? btn('sd-low', low ? 'primary' : 'ghost', `Asgari adedin altında · ${d.lowTotal}`, () => { low = !low; void load(); }, { 'aria-pressed': String(low) }) : '',
            ...(bin ? [] : d.bins.slice(0, 60).map((b) => h('a', { href: binHref(b.bin), 'data-testid': 'sd-bin', style: 'padding:8px 6px' }, `${b.bin} (${b.items})`))));
        tools.replaceChildren(...(d.canEdit ? [btn('sd-add', 'okb', '＋ Yeni parça', () => card(null)), btn('sd-paste', 'ghost', "Excel'den yapıştır", paste), btn('sd-labels', 'ghost', 'Raf etiketi bas', labels)] : []));
        const none = q.value.trim() ? 'Aramaya uyan parça yok.' : low ? 'Asgari adedin altında parça yok.' : bin ? `${bin} rafında kayıtlı parça yok.` : 'Henüz parça kartı girilmedi.';
        out.replaceChildren(h('div', { class: 'mut', 'data-testid': 'sd-total' }, d.total ? `${d.total} parça${d.rows.length < d.total ? ` · ilk ${d.rows.length} gösteriliyor, aramayı daraltın` : ''}` : none), ...d.rows.map(row));
        crit.replaceChildren(d.criticalMissing.length && !bin ? h('details', { class: 'panel', 'data-testid': 'sd-critical' }, h('summary', { style: 'cursor:pointer;min-height:36px;font-weight:700' }, `Depoda olmayan kritik yedekler · ${d.criticalMissing.length}`), h('div', { class: 'mut' }, 'Tezgâh parça listesinde "kritik yedek" işaretli olup depoda hiç bulunmayanlar.'),
            ...d.criticalMissing.map((c) => h('div', { class: 'row', 'data-testid': 'sd-crit' }, h('div', { class: 'ln' }, h('a', { href: stationHref(c.machineCode) }, `Tezgâh ${c.machineCode}`), h('b', {}, c.name), c.partNo ? h('code', { style: 'color:#f5d98a' }, c.partNo) : null, c.hasCard ? pill('Stok sıfır', 'bad') : pill('Kartı yok', 'warn'), !c.hasCard && d.canEdit ? btn('sd-crit-add', 'ghost', 'Kart aç', () => card(null, { name: c.name, partNo: c.partNo })) : null)))) : '');
    }
    function row(i) {
        const host = h('div', {}), log = h('div', {});
        let shown = null;
        const toggle = (fn) => () => { shown = shown === fn ? null : fn; host.replaceChildren(...(shown ? [fn(i)] : [])); };
        const hist = h('details', { 'data-testid': 'sd-hist' }, h('summary', { style: 'cursor:pointer;min-height:36px;color:#67e8f9;font-size:13px' }, 'Hareketler'), log);
        const read = async () => {
            try {
                const r = await api.spareHistory(i.id, null);
                log.replaceChildren(...(r.rows.length ? r.rows.map((x) => moveRow(x, { api, onDone: load })) : [h('div', { class: 'mut' }, 'Hareket yok.')]));
            }
            catch (e) {
                log.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
            }
        };
        hist.addEventListener('toggle', () => { if (hist.open)
            void read(); });
        return h('div', { class: 'row', 'data-testid': 'sd-item', 'data-id': i.id }, h('div', { class: 'ln' }, h('b', {}, i.name), i.partNo ? h('code', { style: 'color:#f5d98a;user-select:all' }, i.partNo) : null, stockPill(i), i.low ? pill(`Asgari ${numTr(i.minQty)}`, 'warn') : null),
            h('div', { class: 'mut' }, [i.brand, i.machines && `Tezgâh: ${i.machines}`, i.note, i.lastCountedAt ? `Son sayım ${dateTr(i.lastCountedAt.slice(0, 10))}` : 'Hiç sayılmadı'].filter(Boolean).join(' · ')),
            d.canEdit ? h('div', { class: 'ln' }, btn('sd-out', 'primary', 'Çıkış', toggle(outForm), { disabled: Number(i.onHand) === 0 }), btn('sd-in', 'ghost', 'Giriş', toggle(inForm)), btn('sd-count', 'ghost', 'Say', toggle(countForm)), btn('sd-edit', 'ghost', 'Düzenle', () => card(i))) : null, host, hist);
    }
    const left = (i, n) => `${i.name}: depoda ${numTr(n)} ${i.unit}.`;
    function outForm(i) {
        const req = requestId(), n = inp('sd-qty', { inputmode: 'decimal', value: '1' }), m = h('select', { 'data-testid': 'sd-machine' }, h('option', { value: '' }, 'Tezgâh seçin')), note = inp('sd-note', { maxlength: '300' });
        void api.machines().then((rows) => m.append(...rows.map((x) => h('option', { value: x.id }, x.code))), (e) => say('error', errorText(e)));
        return h('div', { class: 'frm' }, h('div', { class: 'mut' }, 'Arıza için kullanılıyorsa çıkışı arıza kaydının içinden yapın; parça o kayda yazılır.'), h('div', { class: 'two' }, h('label', {}, `Adet (${i.unit})`, n), h('label', {}, 'Hangi tezgâha', m), h('label', {}, 'Not (tezgâh seçilmediyse zorunlu)', note)),
            once('sd-move', 'okb', 'Depodan çıkar', async () => { const v = await api.spareMove(i.id, 'OUT', n.value.trim(), m.value || null, null, note.value.trim() || null, req); say('info', left(i, v)); await load(); }));
    }
    function inForm(i) {
        const req = requestId(), n = inp('sd-qty', { inputmode: 'decimal' }), note = inp('sd-note', { maxlength: '300', placeholder: 'ör. satın alındı, sökülen sağlam parça' });
        return h('div', { class: 'frm' }, h('div', { class: 'two' }, h('label', {}, `Giren adet (${i.unit})`, n), h('label', {}, 'Not', note)),
            once('sd-move', 'okb', 'Depoya koy', async () => { const v = await api.spareMove(i.id, 'IN', n.value.trim(), null, null, note.value.trim() || null, req); say('info', left(i, v)); await load(); }));
    }
    function countForm(i) {
        const req = requestId(), n = inp('sd-qty', { inputmode: 'decimal' }), note = inp('sd-note', { maxlength: '300' }), have = `Kayıtta ${numTr(i.onHand)} ${i.unit} var.`, diff = h('div', { class: 'mut', 'data-testid': 'sd-diff' }, have);
        n.addEventListener('input', () => {
            const t = n.value.trim(), v = Number(t.replace(',', '.')), x = Math.round((v - Number(i.onHand)) * 100) / 100;
            diff.textContent = !t || !Number.isFinite(v) ? have : x === 0 ? 'Fark yok.' : `Fark: ${x > 0 ? '+' : ''}${numTr(x)}. Nedenini yazın.`;
        });
        return h('div', { class: 'frm' }, h('div', { class: 'two' }, h('label', {}, 'Rafta saydığınız adet', n), h('label', {}, 'Fark varsa nedeni', note)), diff,
            once('sd-move', 'okb', 'Sayımı kaydet', async () => { const v = await api.spareCount(i.id, n.value.trim(), i.onHand, note.value.trim() || null, req); say('info', `Sayım kaydedildi. ${left(i, v)}`); await load(); }));
    }
    function card(i, pre) {
        const first = (k, c) => (k === 'unit' ? i?.unit ?? 'adet' : k === 'min_qty' ? (i?.minQty != null ? numTr(i.minQty) : '') : k === 'bin' && !i ? bin ?? '' : (i ?? pre)?.[c] ?? '');
        const f = Object.fromEntries(FIELDS.map(([k, c]) => [k, inp(`sd-f-${k}`, { value: String(first(k, c)), ...(k === 'min_qty' ? { inputmode: 'decimal' } : {}) })]));
        const open = inp('sd-f-qty', { inputmode: 'decimal' });
        const body = (active) => ({ ...Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e.value.trim()])), ...(i ? { active } : { qty: open.value.trim() }) });
        const save = async (active) => { await api.spareSave(i?.id ?? null, body(active)); form.replaceChildren(); say('info', active ? 'Parça kartı kaydedildi.' : 'Parça kartı kapatıldı.'); await load(); };
        form.replaceChildren(h('div', { class: 'frm', 'data-testid': 'sd-card' }, h('b', {}, i ? 'Parça kartını düzenle' : 'Yeni parça kartı'), h('div', { class: 'two' }, ...FIELDS.map(([k, , t]) => h('label', {}, t, f[k])), i ? null : h('label', {}, 'Şu an eldeki adet', open)), i ? h('div', { class: 'mut' }, 'Eldeki adet buradan değişmez; giriş, çıkış ya da sayım kullanın.') : null,
            h('div', { class: 'ln' }, once('sd-save', 'okb', 'Kaydet', () => save(true)), i ? once('sd-off', 'danger', 'Kartı kapat', () => save(false)) : null, btn('sd-cancel', 'ghost', 'Vazgeç', () => form.replaceChildren()))));
        form.scrollIntoView?.({ block: 'nearest' });
        f.name.focus();
    }
    function paste() {
        const names = SPARE_PASTE.cols.map(([, n]) => n), t = h('textarea', { rows: '6', 'data-testid': 'sd-paste-text', placeholder: names.join('\t') });
        const info = h('div', { class: 'mut', 'data-testid': 'sd-paste-info', style: 'white-space:pre-line' }, `Excel'den satırları kopyalayıp yapıştırın. Sütun sırası: ${names.join(', ')}. Başlık satırı varsa sıra önemli değil. Zaten kartı olan parça atlanır, adedi değişmez.`);
        const go = btn('sd-paste-go', 'okb', 'Aktar', async () => {
            go.disabled = true;
            try {
                const r = await api.spareImport(parsePartsPaste(t.value, SPARE_PASTE).rows);
                form.replaceChildren();
                say('info', `${r.added} parça eklendi${r.skipped ? `, ${r.skipped} tanesinin kartı zaten vardı` : ''}.`);
                await load();
            }
            catch (e) {
                const m = /^IMPORT_ROW_(\d+): (.+)$/.exec(e?.message ?? '');
                say('error', `${m ? `${m[1]}. parça: ${errorText(new Error(m[2]))}` : errorText(e)} Hiçbir satır yazılmadı.`);
                go.disabled = false;
            }
        }, { disabled: true });
        t.addEventListener('input', () => { const r = parsePartsPaste(t.value, SPARE_PASTE); info.className = r.errors.length ? 'banner error' : 'mut'; info.textContent = r.errors.length ? r.errors.slice(0, 5).join('\n') + (r.errors.length > 5 ? `\n… ${r.errors.length - 5} hata daha` : '') : `${r.rows.length} satır aktarılmaya hazır.`; go.disabled = !r.rows.length || r.errors.length > 0; });
        form.replaceChildren(h('div', { class: 'frm' }, t, info, h('div', { class: 'ln' }, go, btn('sd-cancel', 'ghost', 'Vazgeç', () => form.replaceChildren()))));
    }
    function labels() {
        const t = h('textarea', { rows: '4', 'data-testid': 'sd-lab-text' }, bin ?? d.bins.map((b) => b.bin).join('\n')), print = btn('sd-lab-print', 'okb', 'Yazdır', () => window.print(), { disabled: true });
        const go = btn('sd-lab-go', 'primary', 'Etiketleri hazırla', () => {
            const raw = [...new Set(t.value.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean))], bad = raw.filter((x) => !normBin(x));
            sheet.replaceChildren();
            print.disabled = true;
            if (bad.length)
                return say('error', `Geçersiz raf kodu: ${bad.slice(0, 5).join(', ')}. Yalnız harf (Türkçe karaktersiz), rakam ve tire; en çok 20 karakter.`);
            if (!raw.length || raw.length > 200)
                return say('error', raw.length ? 'Tek seferde en çok 200 etiket.' : 'Raf kodu yazın.');
            const codes = [...new Set(raw.map(normBin))];
            sheet.append(...codes.map((b) => renderLabel({ qrPayload: binPayload(b), labelCode: `RAF-${b}`, fields: [['Bakım deposu', `Raf ${b}`]], printNo: 1 }, 'A4_SHEET')));
            print.disabled = false;
            say('info', `${codes.length} raf etiketi hazır.`);
        });
        form.replaceChildren(h('div', { class: 'frm' }, h('label', {}, 'Raf / göz kodları (her satıra bir kod; henüz boş raflar da yazılabilir)', t), h('div', { class: 'mut' }, 'Etikette yalnız raf kodu vardır. Okutunca o rafın parçaları açılır; işlem için yetki gerekir.'), h('div', { class: 'ln' }, go, print, btn('sd-cancel', 'ghost', 'Vazgeç', () => { form.replaceChildren(); sheet.replaceChildren(); }))));
    }
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => void load(), 250); });
    await load();
    if (create && d?.canEdit)
        card(null, create);
}
