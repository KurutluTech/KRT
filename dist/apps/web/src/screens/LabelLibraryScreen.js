// KMI r76 · QR / BARKOD KÜTÜPHANESİ (#/etiket-kutuphanesi, ana menüde kendi kapısı). KMI'deki bütün QR / barkod türleri tek yerde: kategori, ne açar, basıldı mı, son okutma.
// "Erişim ve okutma" bölümü: her tür için kim görür / basar / yönetir ve okutunca rolüne göre ne açılır (label_scan_policy). Ayar yalnız daraltır.
// Etiket yalnız kimliktir: okutmak yetki vermez. Liste sunucudan (görünürlük nesne nesne denetlenir); baskı mevcut issue_label ile kaydedilir,
// ikinci baskı LABEL_REPRINT yetkisi + gerekçe ister. Raf etiketlerinin baskı kaydı yoktur (ekran bunu açıkça söyler).
import { h, mount } from '../../../../packages/ui/src/h.js';
import { DS_CSS, kpi, pill, stateBox } from '../ds.js';
import { errorText, isSetupPending } from '../errorText.js';
import { formatStamp } from '../../../../packages/domain/src/temporal.js';
import { ACTION_TR, BASE_TR, CATEGORY_BY_KEY, GROUPS, LAYOUT_TR, defaultPtouchCode, isPtouch, itemError, itemHref, onlyOptions, pageCss, historyHref, localLabel, mergeSummary, needsReprint, openHref, rowState, scanOpenOptions, scanOpenTr, scanPreview, totals } from '../../../../packages/domain/src/labelLibrary.js';
import { renderLabel } from './LabelScreen.js';
const CSS = `${DS_CSS}.ll{max-width:1100px;margin:0 auto}
.ll .cats{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,230px),1fr));gap:8px}
.ll .cat{display:flex;flex-direction:column;align-items:stretch;gap:4px;text-align:left;justify-content:flex-start;background:rgba(2,6,23,.45);border:1px solid #1e293b;color:#e2e8f0;padding:10px 12px;min-height:84px}
.ll .cat[aria-pressed=true]{border-color:#3b82f6;background:#172554}.ll .cat .t{font-weight:800;color:#fff;font-size:14px}.ll .cat .s{font-size:12px;color:#94a3b8;font-weight:500}
.ll .codes{display:flex;gap:4px;flex-wrap:wrap}.ll .codes span{font-size:10px;font-weight:700;padding:1px 6px;border-radius:6px;background:#1e293b;color:#cbd5e1}
.ll .ctl{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.ll .ctl input[type=search]{flex:1 1 220px}
.ll .list{max-height:56vh;overflow:auto;border:1px solid #1e293b;border-radius:12px;margin-top:10px}
.ll .tabs{display:flex;gap:6px;flex-wrap:wrap}.ll .tabs button[aria-pressed=true]{border-color:#3b82f6;background:#172554;color:#fff}
.ll .pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:8px;margin-top:10px}
.ll .prole{border:1px solid #1e293b;border-radius:12px;padding:10px 12px;background:rgba(2,6,23,.45);display:flex;flex-direction:column;gap:6px;min-width:0}
.ll .prole .rt{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.ll .prole .rt b{color:#fff;font-size:14px}
.ll .prole label{display:flex;gap:8px;align-items:center;min-height:32px;font-size:13px;color:#e2e8f0}.ll .prole label input{width:22px;min-height:22px}
.ll .prole select{width:100%}.ll .prole .pv{font-size:12px;color:#cbd5e1;min-height:32px;overflow-wrap:anywhere}
.ll .row{display:grid;grid-template-columns:32px minmax(0,1.1fr) minmax(0,1.6fr) auto;gap:8px;align-items:center;padding:8px 10px;border-top:1px solid #1e293b;min-height:44px}
.ll .row:first-child{border-top:0}.ll .row input[type=checkbox]{width:22px;min-height:22px}.ll .row .c{font-weight:800;color:#fff;overflow-wrap:anywhere}.ll .row .n{font-size:12px;color:#cbd5e1;overflow-wrap:anywhere}
.ll .row .a{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.ll .row .a a{font-size:12px;color:#67e8f9}
.ll .msg{min-height:22px;font-size:13px}.ll .msg.err{color:#fca5a5}.ll .msg.ok{color:#86efac}
@media (max-width:700px){.ll .row{grid-template-columns:32px minmax(0,1fr);}.ll .row .n,.ll .row .a{grid-column:2}.ll .row .a{justify-content:flex-start}}
.ll-sheet{display:flex;flex-wrap:wrap;gap:2mm}.ll-sheet>*{break-inside:avoid;max-width:100%}
#ll-print-root{display:none}
@media print{html.ll-print,html.ll-print body{background:white!important;color-scheme:light!important;margin:0!important;padding:0!important;min-height:0!important;height:auto!important}html.ll-print body>:not(#ll-print-root){display:none!important}html.ll-print #ll-print-root{display:block!important}}`;
// r77: son seçilen yazıcı bu cihazda hatırlanır (DYMO / P-touch / A4).
const LS_LAYOUT = 'kmi.ll.layout', LS_CODE = 'kmi.ll.ptcode';
const lsGet = (k) => { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } };
const lsSet = (k, v) => { try { globalThis.localStorage?.setItem(k, v); } catch { /* özel pencere: hatırlanmaz */ } };
// Yazdırırken yalnız etiketler sayfa üretsin: kopyası body'nin doğrudan çocuğu olur, uygulamanın geri kalanı display:none.
export function printSheet(sheet, win = window) {
    const doc = win.document;
    doc.getElementById('ll-print-root')?.remove();
    const host = doc.createElement('div'); host.id = 'll-print-root';
    host.append(sheet.cloneNode(true)); doc.body.append(host);
    doc.documentElement.classList.add('ll-print');
    const done = () => { host.remove(); doc.documentElement.classList.remove('ll-print'); };
    win.addEventListener('afterprint', done, { once: true });
    win.print();
    return host;
}
const reqId = () => `ui-llib-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export async function renderLabelLibraryScreen(container, api, opts = {}) {
    const root = h('div', { class: 'kd ll', 'data-testid': 'll' });
    mount(container, root);
    let sum;
    try {
        sum = await api.summary();
    }
    catch (e) {
        root.append(h('style', {}, CSS), h('h1', {}, 'QR / Barkod Kütüphanesi'), isSetupPending(e) ? stateBox('unknown', 'Kurulum bekleniyor', 'Kütüphanenin veritabanı kısmı henüz kurulmadı. Etiket basma yine eski yerlerinden yapılabilir.', 'll-pending') : stateBox('error', 'Kütüphane açılamadı', errorText(e), 'll-error'));
        return;
    }
    const cats = mergeSummary(sum);
    const cats0 = cats;
    const st = { sel: opts.type && CATEGORY_BY_KEY[opts.type] && cats.some((c) => c.key === opts.type) ? opts.type : null, q: '', only: opts.only === 'NEVER' ? 'NEVER' : '', layout: LAYOUT_TR[lsGet(LS_LAYOUT)] ? lsGet(LS_LAYOUT) : 'A4_SHEET', code: lsGet(LS_CODE) === 'BARKOD' ? 'BARKOD' : lsGet(LS_CODE) === 'QR' ? 'QR' : null, data: null, err: null, checked: new Set(), loading: false };
    const ids = new Map(); // satır → istek no: aynı ekranda yeniden denenirse baskı iki kez sayılmaz
    const msg = h('div', { class: 'msg', 'data-testid': 'll-msg', 'aria-live': 'polite' });
    const sheet = h('div', { class: 'll-sheet', 'data-testid': 'll-sheet' });
    const pageStyle = h('style', {}, pageCss(st.layout));
    if (opts.q) st.q = String(opts.q).slice(0, 80);
    const listHost = h('div', { 'data-testid': 'll-detail' });
    const say = (text, kind = '') => { msg.className = `msg ${kind}`; msg.textContent = text; };
    const head = h('div', { class: 'head' }, h('h1', { class: 'grow' }, 'QR / Barkod Kütüphanesi'), h('a', { class: 'btn ghost', href: '#/tara', 'data-testid': 'll-scan' }, 'QR okut'));
    const intro = h('p', { class: 'mut', style: 'margin:0' }, 'Etikette yalnız nesnenin kimliği (KMI adresi) vardır; şifre ya da yetki yoktur. Okutan kişi kendi hesabıyla girer, yetkisini KMI denetler. Basılan her etiket kaydedilir; ikinci baskı yetki ve gerekçe ister.');
    const kpis = h('div', { class: 'kpis', 'data-testid': 'll-kpis' });
    const drawKpis = () => { const t = totals(cats); kpis.replaceChildren(kpi('Etiketlenebilir nesne', String(t.total), 'll-k-total'), kpi('Etiketi basılmış', String(t.printed), 'll-k-printed'), kpi('Hiç basılmamış', String(t.never), 'll-k-never'), kpi(sum.scansAll ? 'Son okutma (herkes)' : 'Son okutmanız', t.lastScanAt ? formatStamp(t.lastScanAt, false) : '—', 'll-k-scan')); };
    const catBtn = (c) => {
        const s = c.stat;
        const line = c.group === 'EKRAN' ? `Basıldığı yer: ${c.where}` : s?.tracked ? `${s.total} nesne · ${s.printed} basılı · ${s.never} basılmamış` : `${s?.total ?? 0} raf · baskı kaydı tutulmaz`;
        const b = h('button', { type: 'button', class: 'cat', 'data-testid': 'll-cat', 'data-type': c.key, 'aria-pressed': String(st.sel === c.key), onClick: () => { if (c.group === 'EKRAN') { location.hash = c.href; return; } void pick(c.key); } },
            h('span', { class: 't' }, c.title), h('span', { class: 'codes' }, ...c.codes.map((x) => h('span', {}, x))), h('span', { class: 's', 'data-testid': 'll-cat-line' }, line),
            c.group !== 'EKRAN' && s?.tracked && s.never > 0 ? h('span', { 'data-testid': 'll-cat-never' }, pill(`${s.never} etiketsiz`, 'warn')) : null);
        return b;
    };
    const groups = h('div', { 'data-testid': 'll-groups', style: 'display:flex;flex-direction:column;gap:12px' });
    const drawCats = () => { drawKpis(); groups.replaceChildren(...GROUPS.map(([g, title]) => { const list = cats.filter((c) => c.group === g); return list.length ? h('section', { class: 'panel', 'data-testid': `ll-group-${g}` }, h('h2', {}, title), h('div', { class: 'cats' }, ...list.map(catBtn))) : null; }).filter(Boolean)); };
    async function load() {
        const c = CATEGORY_BY_KEY[st.sel];
        st.loading = true; drawList();
        try {
            st.data = await api.rows(st.sel, st.q, c.print === 'SERVER' ? st.only : '', 300);
            st.err = null;
        }
        catch (e) {
            st.data = null; st.err = errorText(e);
        }
        st.loading = false;
        const keys = new Set((st.data?.rows ?? []).map(key));
        for (const k of [...st.checked]) if (!keys.has(k)) st.checked.delete(k);
        drawList();
    }
    const key = (r) => r.id ?? `code:${r.code}`;
    async function pick(type) {
        if (st.sel !== type) { st.sel = type; st.q = ''; st.only = ''; itemForm = false; st.checked.clear(); sheet.replaceChildren(); say(''); }
        drawCats();
        await load();
        listHost.scrollIntoView?.({ block: 'start' });
    }
    function drawList() {
        const c = CATEGORY_BY_KEY[st.sel];
        if (!c) { listHost.replaceChildren(h('div', { class: 'state', 'data-testid': 'll-hint' }, h('div', {}, h('b', {}, 'Bir kategori seçin'), 'Seçtiğiniz türün bütün nesneleri listelenir; işaretleyip tek seferde basabilirsiniz.'))); return; }
        const tracked = c.print === 'SERVER', rows = st.data?.rows ?? [], canRe = !!sum.canReprint;
        const search = h('input', { type: 'search', value: st.q, placeholder: 'Ara: kod, ad, etiket no', 'data-testid': 'll-q', 'aria-label': 'Ara' });
        let tmr; search.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { st.q = search.value.trim(); void load(); }, 300); });
        const only = tracked ? h('select', { 'data-testid': 'll-only', 'aria-label': 'Süzgeç', onChange: (e) => { st.only = e.target.value; void load(); } }, ...Object.entries(onlyOptions(st.sel)).map(([v, l]) => h('option', { value: v, ...(st.only === v ? { selected: 'selected' } : {}) }, l))) : null;
        const layout = h('select', { 'data-testid': 'll-layout', 'aria-label': 'Etiket ölçüsü', onChange: (e) => { st.layout = e.target.value; lsSet(LS_LAYOUT, st.layout); pageStyle.textContent = pageCss(st.layout); sheet.replaceChildren(); printBtn.disabled = true; drawList(); } }, ...Object.entries(LAYOUT_TR).map(([v, l]) => h('option', { value: v, ...(st.layout === v ? { selected: 'selected' } : {}) }, l)));
        const ptCode = st.code ?? defaultPtouchCode(st.layout);
        const codeSel = isPtouch(st.layout) ? h('select', { 'data-testid': 'll-ptcode', 'aria-label': 'Bantta kod', onChange: (e) => { st.code = e.target.value; lsSet(LS_CODE, st.code); sheet.replaceChildren(); printBtn.disabled = true; drawList(); } },
            h('option', { value: 'QR', ...(ptCode === 'QR' ? { selected: 'selected' } : {}) }, 'QR kod'), h('option', { value: 'BARKOD', ...(ptCode === 'BARKOD' ? { selected: 'selected' } : {}) }, 'Barkod (Code128)')) : null;
        const ptNote = isPtouch(st.layout) ? h('div', { class: 'mut', 'data-testid': 'll-ptnote', style: 'flex-basis:100%;font-size:12px' }, st.layout === 'PTOUCH_12' && ptCode === 'QR' ? '12 mm bantta QR yalnız etiket kodunu taşır: telefonun kendi kamerası açmaz, KMI içindeki "QR okut" ile okutun. Telefon kamerası için 18 ya da 24 mm bant seçin.' : 'Yazdır penceresinde yazıcı olarak Brother PT-P750W, kâğıt olarak takılı bant genişliğini seçin.') : st.layout === 'DYMO_54x101' ? h('div', { class: 'mut', 'data-testid': 'll-dymonote', style: 'flex-basis:100%;font-size:12px' }, 'Yazdır penceresinde DYMO LabelWriter 450 ve 54×101 mm etiketi, yönü yatay seçin.') : null;
        const mayPrint = cats.find((x) => x.key === st.sel)?.stat?.canPrint !== false; // ayar: bu türü basma izni (sunucu ayrıca denetler)
        const selectable = (r) => mayPrint && (!tracked || !needsReprint(r) || canRe);
        const rowEl = (r) => {
            const k = key(r), s = rowState(r, tracked), open = openHref(st.sel, r), hist = tracked ? historyHref(st.sel, r) : null;
            const box = h('input', { type: 'checkbox', 'data-testid': 'll-check', 'aria-label': `${c.title} ${r.code} seç`, checked: st.checked.has(k), disabled: !selectable(r), onChange: (e) => { e.target.checked ? st.checked.add(k) : st.checked.delete(k); foot(); } });
            const badge = s === 'PRINTED' ? pill(`Basılı${Number(r.prints) > 1 ? ` · ${r.prints} baskı` : ''}`, 'ok') : s === 'VOIDED' ? pill('Baskısı iptal', 'warn') : s === 'NEVER' ? pill('Hiç basılmamış', 'warn') : pill('Kayıt tutulmaz', 'unknown');
            return h('div', { class: 'row', 'data-testid': 'll-row', 'data-code': r.code ?? '', 'data-state': s },
                box,
                h('div', {}, h('div', { class: 'c' }, r.code ?? '—'), r.labelCode ? h('div', { class: 'mut' }, r.labelCode) : null),
                h('div', { class: 'n' }, r.title || '', h('div', { style: 'margin-top:3px;display:flex;gap:6px;flex-wrap:wrap;align-items:center' }, badge,
                    tracked ? h('span', { class: 'mut', 'data-testid': 'll-row-scan' }, r.lastScanAt ? `Son okutma: ${formatStamp(r.lastScanAt, false)}` : 'Okutulmadı') : null,
                    mayPrint && tracked && needsReprint(r) && !canRe ? h('span', { class: 'mut', 'data-testid': 'll-row-noreprint' }, 'Yeniden basma yetkiniz yok') : null)),
                h('div', { class: 'a' }, open ? h('a', { href: open, 'data-testid': 'll-open' }, 'Aç') : null, hist ? h('a', { href: hist, 'data-testid': 'll-hist' }, 'Geçmiş') : null));
        };
        const all = h('button', { type: 'button', class: 'ghost', 'data-testid': 'll-all', onClick: () => { for (const r of rows) if (selectable(r)) st.checked.add(key(r)); drawList(); } }, 'Tümünü seç');
        const none = h('button', { type: 'button', class: 'ghost', 'data-testid': 'll-none', onClick: () => { st.checked.clear(); drawList(); } }, 'Seçimi kaldır');
        const reason = h('input', { type: 'text', 'data-testid': 'll-reason', placeholder: 'Yeniden baskı gerekçesi (en az 5 harf)', style: 'flex:1 1 260px' });
        const goBtn = h('button', { type: 'button', class: 'primary', 'data-testid': 'll-go', onClick: () => void prepare(c, rows, reason) }, 'Etiketleri hazırla');
        const footer = h('div', { class: 'ctl', 'data-testid': 'll-foot', style: 'margin-top:10px' });
        function foot() {
            const sel = rows.filter((r) => st.checked.has(key(r)));
            const re = tracked && sel.some(needsReprint);
            goBtn.textContent = `Etiketleri hazırla (${sel.length})`; goBtn.disabled = !sel.length;
            footer.replaceChildren(...(mayPrint ? [all, none, ...(re ? [reason] : []), goBtn, printBtn] : [h('span', { class: 'mut', 'data-testid': 'll-noprint' }, 'Rolünüz bu türün etiketini basamaz (QR / Barkod Kütüphanesi ayarı). Listeyi görebilirsiniz.')]));
        }
        const addBtn = st.sel === 'ITEM' && sum.canCreateItem && !itemForm ? h('button', { type: 'button', class: 'primary', 'data-testid': 'll-item-add', onClick: () => { itemForm = true; drawList(); } }, '+ Yeni nesne') : null;
        const more = st.data && st.data.total > rows.length ? h('div', { class: 'mut', 'data-testid': 'll-more', style: 'padding:8px 10px' }, `İlk ${rows.length} gösteriliyor (toplam ${st.data.total}). Aramayla daraltın.`) : null;
        const body = st.loading && !st.data ? stateBox('loading', 'Yükleniyor', '', 'll-loading') : st.err ? stateBox('error', 'Liste alınamadı', st.err, 'll-list-error') : !rows.length ? h('div', { class: 'empty', 'data-testid': 'll-empty', style: 'padding:12px' }, st.q || st.only ? 'Bu aramaya uyan kayıt yok.' : 'Bu türde henüz kayıt yok.') : h('div', { class: 'list', 'data-testid': 'll-list' }, ...rows.map(rowEl), more);
        listHost.replaceChildren(h('section', { class: 'panel', 'data-testid': 'll-panel', 'data-type': st.sel },
            h('h2', {}, c.title), h('div', { class: 'mut', style: 'margin:-4px 0 10px', 'data-testid': 'll-opens' }, `Siz okutunca açılan: ${sum.scanOpen?.[st.sel] && sum.scanOpen[st.sel] !== 'OZET' ? scanOpenTr(st.sel, sum.scanOpen[st.sel]) : c.opens}.`, tracked ? '' : ' Bu etiketlerin baskı kaydı tutulmaz; kod değişmediği sürece istediğiniz kadar basabilirsiniz.'),
            itemForm ? itemFormEl() : null, h('div', { class: 'ctl' }, search, only, layout, codeSel, addBtn, ptNote), body, footer));
        foot();
    }
    // ---- r77 serbest nesne ekleme (yalnız "nesne ekler / düzenler" izni olan rol; sunucu ayrıca denetler) ----
    let itemForm = false, itemReq = reqId();
    function itemFormEl() {
        const cats = [...new Set((st.data?.rows ?? []).map((r) => r.fields?.[2]?.[1]).filter(Boolean))];
        const f = { name: h('input', { type: 'text', maxlength: '120', 'data-testid': 'll-item-name', placeholder: 'Ad (ör. Şarjlı matkap Makita 18V)' }),
            category: h('input', { type: 'text', maxlength: '60', list: 'll-item-cats', 'data-testid': 'll-item-cat', placeholder: 'Tür (ör. El aleti)' }),
            location: h('input', { type: 'text', maxlength: '120', 'data-testid': 'll-item-loc', placeholder: 'Yer (isteğe bağlı, ör. Bakım dolabı)' }),
            note: h('textarea', { maxlength: '500', rows: '2', 'data-testid': 'll-item-note', placeholder: 'Not (isteğe bağlı)' }) };
        const err = h('div', { class: 'msg err', 'data-testid': 'll-item-err' });
        const save = h('button', { type: 'button', class: 'primary', 'data-testid': 'll-item-save', onClick: async () => {
                const v = { name: f.name.value, category: f.category.value, location: f.location.value, note: f.note.value };
                const bad = itemError(v);
                if (bad) { err.textContent = bad; return; }
                save.disabled = true; err.textContent = '';
                try {
                    const r = await api.itemSave(null, v, true, itemReq);
                    itemReq = reqId(); itemForm = false;
                    say(`${r.code} · ${r.name} eklendi. Listeden işaretleyip etiketini basabilirsiniz.`, 'ok');
                    st.q = ''; await load();
                    try { const s2 = await api.summary(); const fresh = mergeSummary(s2); for (const x of cats0) x.stat = fresh.find((y) => y.key === x.key)?.stat ?? x.stat; drawCats(); } catch { /* sayılar sonra tazelenir */ }
                }
                catch (e) { err.textContent = errorText(e); save.disabled = false; }
            } }, 'Kaydet');
        return h('div', { class: 'panel', 'data-testid': 'll-item-form', style: 'display:grid;gap:8px;margin-bottom:10px;background:rgba(2,6,23,.45)' }, h('b', {}, 'Yeni serbest nesne'), h('datalist', { id: 'll-item-cats' }, ...cats.map((x) => h('option', { value: x }))),
            f.name, f.category, f.location, f.note, h('div', { class: 'mut', style: 'font-size:12px' }, 'Nesneye NS-00001 gibi bir kod verilir. Ekleme ve her değişiklik denetim kaydına geçer.'), err,
            h('div', { class: 'ctl' }, h('button', { type: 'button', class: 'ghost', 'data-testid': 'll-item-cancel', onClick: () => { itemForm = false; drawList(); } }, 'Vazgeç'), save));
    }
    const printBtn = h('button', { type: 'button', class: 'okb', 'data-testid': 'll-print', disabled: true, onClick: () => printSheet(sheet) }, 'Yazdır');
    async function prepare(c, rows, reasonEl) {
        const sel = rows.filter((r) => st.checked.has(key(r)));
        if (!sel.length) return;
        const why = reasonEl.value.trim() || null;
        if (c.print === 'SERVER' && sel.some(needsReprint) && (!why || why.length < 5)) { say('Daha önce basılmış etiket seçtiniz: yeniden baskı gerekçesini yazın (en az 5 harf).', 'err'); reasonEl.focus?.(); return; }
        sheet.replaceChildren(); printBtn.disabled = true;
        const big = c.fixed && st.layout === 'A4_SHEET' ? { ecc: 'H', qrMm: 46 } : {}; // tezgâh/raf başında kirlenir: en yüksek hata düzeltme, büyük QR
        const bad = []; let n = 0;
        for (const r of sel) {
            say(`Hazırlanıyor… ${r.code}`);
            try {
                if (c.print === 'LOCAL') sheet.append(renderLabel({ ...localLabel(st.sel, r), ...big }, st.layout, { code: st.code ?? undefined }));
                else {
                    if (!ids.has(key(r) + st.layout)) ids.set(key(r) + st.layout, reqId());
                    const lab = await api.issue(st.sel, r.id, st.layout, needsReprint(r) ? why : null, ids.get(key(r) + st.layout));
                    sheet.append(renderLabel({ ...lab, ...big }, st.layout, { code: st.code ?? undefined }));
                }
                n++;
            }
            catch (e) { bad.push(`${r.code}: ${errorText(e)}`); }
        }
        printBtn.disabled = !n;
        say(`${n} etiket hazır${n ? '; aşağıda önizleme var, "Yazdır"a basın' : ''}.${bad.length ? ` Hazırlanamayan: ${bad.join(' · ')}` : ''}`, bad.length ? 'err' : 'ok');
        if (c.print === 'SERVER' && n) { // baskı kaydı düştü: sayıları tazele, seçimi koru
            try { const s2 = await api.summary(); const fresh = mergeSummary(s2); for (const x of cats) x.stat = fresh.find((y) => y.key === x.key)?.stat ?? x.stat; drawCats(); } catch { /* sayılar bir sonraki açılışta tazelenir */ }
            await load();
        }
    }
    // ---- Erişim ve okutma (yalnız en az bir türü yönetebilene) ----
    const manage = Array.isArray(sum.manage) ? sum.manage.filter((t) => CATEGORY_BY_KEY[t]) : [];
    const labelsView = h('div', { 'data-testid': 'll-view-labels', style: 'display:flex;flex-direction:column;gap:12px' });
    const accessView = h('div', { 'data-testid': 'll-view-access' });
    const pol = { type: manage.includes(opts.ptype) ? opts.ptype : manage[0] ?? null, data: null, draft: null, err: null, busy: false };
    let tab = opts.tab === 'erisim' && manage.length ? 'access' : 'labels';
    const tabBtn = (id, text, tid) => h('button', { type: 'button', class: 'ghost', 'data-testid': tid, 'aria-pressed': String(tab === id), onClick: () => { tab = id; drawTabs(); if (id === 'access' && !pol.data && !pol.busy) void loadPol(); } }, text);
    const tabs = h('div', { class: 'tabs', 'data-testid': 'll-tabs' });
    function drawTabs() {
        tabs.replaceChildren(tabBtn('labels', 'Etiketler', 'll-tab-labels'), tabBtn('access', 'Erişim ve okutma', 'll-tab-access'));
        labelsView.style.display = tab === 'labels' ? 'flex' : 'none'; accessView.style.display = tab === 'access' ? 'block' : 'none';
        if (tab === 'access') drawPol();
    }
    const pmsg = h('div', { class: 'msg', 'data-testid': 'll-pmsg', 'aria-live': 'polite' });
    const psay = (text, kind = '') => { pmsg.className = `msg ${kind}`; pmsg.textContent = text; };
    const clone = (rows) => rows.map((r) => ({ ...r }));
    const dirty = () => !!pol.data && JSON.stringify(pol.draft.map((r) => [r.canView, r.canPrint, r.canManage, r.scanOpen, !!r.canCreate])) !== JSON.stringify(pol.data.rows.map((r) => [r.canView, r.canPrint, r.canManage, r.scanOpen, !!r.canCreate]));
    async function loadPol() {
        pol.busy = true; pol.err = null; drawPol();
        try { pol.data = await api.policy(pol.type); pol.draft = clone(pol.data.rows ?? []); }
        catch (e) { pol.data = null; pol.err = errorText(e); }
        pol.busy = false; drawPol();
    }
    function drawPol() {
        if (!pol.type) { accessView.replaceChildren(); return; }
        const typeBtns = h('div', { class: 'cats', 'data-testid': 'll-ptypes', style: 'grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr))' }, ...manage.map((t) => h('button', { type: 'button', class: 'cat', style: 'min-height:44px', 'data-testid': 'll-ptype', 'data-type': t, 'aria-pressed': String(pol.type === t),
            onClick: () => { if (pol.type === t) return; pol.type = t; pol.data = null; psay(''); void loadPol(); } }, h('span', { class: 't' }, CATEGORY_BY_KEY[t].title))));
        const c = CATEGORY_BY_KEY[pol.type];
        const card = (r) => {
            const upd = (k, v) => { r[k] = v; drawPol(); };
            const chk = (k, text, tid, dis = false) => h('label', {}, h('input', { type: 'checkbox', 'data-testid': tid, checked: !!r[k], disabled: dis, onChange: (e) => upd(k, e.target.checked) }), text);
            const sel = h('select', { 'data-testid': 'll-popen', 'aria-label': `${r.name} okutunca açılan`, onChange: (e) => upd('scanOpen', e.target.value) }, ...scanOpenOptions(pol.type).map((o) => h('option', { value: o, ...(r.scanOpen === o ? { selected: 'selected' } : {}) }, scanOpenTr(pol.type, o))));
            const acts = (r.actions ?? []).map((a) => ACTION_TR[a] ?? a);
            return h('div', { class: 'prole', 'data-testid': 'll-prole', 'data-role': r.role },
                h('div', { class: 'rt' }, h('b', {}, r.name || r.role), pill(BASE_TR[r.base] ?? r.base, r.base === 'YES' ? 'ok' : r.base === 'NO' ? 'bad' : 'warn')),
                chk('canView', 'Kütüphanede görür', 'll-pview'), chk('canPrint', 'Etiketini basar', 'll-pprint'), chk('canManage', r.role === 'ADMIN' ? 'Ayarı yönetir (Sistem yöneticisi her zaman)' : 'Ayarı yönetir', 'll-pmanage', r.role === 'ADMIN'),
                pol.data?.hasCreate ? chk('canCreate', r.role === 'ADMIN' ? 'Nesne ekler / düzenler (Sistem yöneticisi her zaman)' : 'Nesne ekler / düzenler', 'll-pcreate', r.role === 'ADMIN') : null,
                h('div', { class: 'mut', style: 'font-size:12px' }, 'Okutunca açılan'), sel,
                h('div', { class: 'pv', 'data-testid': 'll-ppreview' }, `Okutunca: ${scanPreview(pol.type, r)}`),
                h('div', { class: 'mut', style: 'font-size:11px', 'data-testid': 'll-pacts' }, acts.length ? `Yapabilecekleri (KMI yetkisi): ${acts.join(', ')}` : 'Bu türle ilgili özel KMI yetkisi yok; sayfada yalnız herkese açık işlemler'));
        };
        const save = h('button', { type: 'button', class: 'primary', 'data-testid': 'll-psave', disabled: pol.busy || !dirty(), onClick: () => void savePol() }, 'Kaydet');
        const undo = h('button', { type: 'button', class: 'ghost', 'data-testid': 'll-pundo', disabled: pol.busy || !dirty(), onClick: () => { pol.draft = clone(pol.data.rows); psay(''); drawPol(); } }, 'Vazgeç');
        const body = pol.busy && !pol.data ? stateBox('loading', 'Yükleniyor', '', 'll-ploading') : pol.err ? stateBox('error', 'Ayar okunamadı', pol.err, 'll-perror')
            : h('div', { class: 'pgrid', 'data-testid': 'll-pgrid' }, ...(pol.draft ?? []).map(card));
        accessView.replaceChildren(h('section', { class: 'panel', 'data-testid': 'll-access', 'data-type': pol.type },
            h('h2', {}, 'Erişim ve okutma'),
            h('p', { class: 'mut', style: 'margin:-4px 0 10px' }, 'Her rol için: kütüphanede görür mü, etiketini basar mı, bu ayarı yönetir mi ve etiketi okutunca ne açılır. Bu ayar yalnız daraltır: KMI kuralının izin vermediğini açmaz. QR okutmak tek başına yetki vermez; açılan sayfa kişinin yetkisini yine denetler. "Yapabilecekleri" KMI yetkileridir; ',
                h('a', { href: '#/yetki-yonetimi', 'data-testid': 'll-perm-link' }, 'Yetki Yönetimi'), "'nden değişir."),
            typeBtns, h('h3', { style: 'margin:12px 0 0' }, c.title), body,
            h('div', { class: 'ctl', style: 'margin-top:10px' }, undo, save, pmsg)));
    }
    async function savePol() {
        if (!dirty()) return;
        pol.busy = true; drawPol(); psay('Kaydediliyor…');
        try {
            const r = await api.savePolicy(pol.type, pol.draft);
            pol.data = r; pol.draft = clone(r.rows ?? []);
            psay(r.changed ? 'Kaydedildi. Değişiklik denetim kaydına geçti.' : 'Değişiklik yoktu.', 'ok');
            try { const s2 = await api.summary(); Object.assign(sum, s2); const fresh = mergeSummary(s2); cats.splice(0, cats.length, ...fresh); if (st.sel && !cats.some((x) => x.key === st.sel)) st.sel = null; drawCats(); drawList(); } catch { /* kendi görünümünüz bir sonraki açılışta tazelenir */ }
        }
        catch (e) { psay(errorText(e), 'err'); }
        pol.busy = false; drawPol();
    }
    drawCats();
    labelsView.append(kpis, groups, listHost, msg, sheet);
    root.append(h('style', {}, CSS), pageStyle, head, intro, ...(manage.length ? [tabs] : []), labelsView, accessView);
    drawTabs();
    if (tab === 'access') void loadPol();
    if (st.sel) await load(); else drawList();
}
