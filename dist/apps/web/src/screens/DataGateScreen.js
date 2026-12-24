// KMI r71, r78, r79 · Veri Kapısı (KMI-082.V6-01 / CP-10). Dosya → eşleme → denetim → başka bir yetkilinin onayı → kayıt. Onaysız satır kayda geçmez, var olan kayıt değişmez.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { humanError } from '../errorText.js';
import { FIELDS, MAX_ROWS, buildRows, guessHeader, guessMapping, readGateFile, valueOf } from '../dataGateFile.js';
const KIND = { CUSTOMER: 'Müşteri', SUPPLIER: 'Tedarikçi', PRODUCT: 'Ürün', PERSONNEL: 'Personel', EXPENSE: 'Gider' }, STATUS = { NEW: 'Yeni', EXISTS: 'Zaten var', DUPLICATE: 'Dosyada tekrar', ERROR: 'Hatalı' }, DECISION = { APPLIED: 'Kayda geçti', REJECTED: 'Reddedildi', UNDONE: 'Geri alındı' };
const ISSUE = { CODE_MISSING: 'Kod yok', NAME_MISSING: 'Ad yok', TOO_LONG: 'Metin çok uzun', NAME_AMBIGUOUS: 'Bu ad birden çok kayda uyuyor', CODE_NAME_CONFLICT: 'Kod bir kaydı, ad başka bir kaydı gösteriyor', NAME_DIFFERS: 'Kod aynı, ad farklı yazılmış', CODE_DIFFERS: 'Ad aynı, kod farklı',
    CODE_AMBIGUOUS: 'Bu kod birden çok ürüne uyuyor', CUSTOMER_UNKNOWN: 'Müşteri tanınmadı; önce müşteriyi açın ya da takma adını bağlayın', CUSTOMER_PART_TAKEN: 'Bu müşteri parça numarası başka bir üründe', EMPLOYEE_NO_USED: 'Bu sicil daha önce başka bir kişiye verilmiş', DEPARTMENT_MISSING: 'Bölüm yok', DEPARTMENT_UNKNOWN: 'Bölüm tanınmadı', ROLE_MISSING: 'Görev yok', ROLE_UNKNOWN: 'Görev tanınmadı', ROLE_RESTRICTED: 'Yönetim ve sistem yöneticisi görevi dosyadan verilmez',
    CATEGORY_MISSING: 'Gider türü yok', CATEGORY_UNKNOWN: 'Gider türü tanınmadı', CATEGORY_CAPITAL: 'Makine yatırımı gider değildir', AMOUNT_MISSING: 'Tutar yok', AMOUNT_BAD: 'Tutar okunamadı; en çok iki kuruş hanesi olmalı', AMOUNT_NOT_POSITIVE: 'Tutar sıfırdan büyük olmalı; iadeyi Maliyet ekranından girin', CURRENCY_MISSING: 'Para birimi yok', CURRENCY_BAD: 'Para birimi TRY, EUR, USD ya da GBP olmalı',
    PERIOD_MISSING: 'Dönem tarihi yok', PERIOD_BAD: 'Dönem tarihi okunamadı; GG.AA.YYYY yazın', PERIOD_ORDER: 'Dönem sonu, başından önce', PERIOD_CLOSED: 'Bu dönem kapalı', CENTER_UNKNOWN: 'Maliyet merkezi tanınmadı' };
// Ürün ve kişide "kod" başka ad taşır; aynı neden o türün diliyle yazılır.
const KIND_ISSUE = { PRODUCT: { CODE_DIFFERS: 'Bu ürün var, kod farklı yazılmış' }, PERSONNEL: { CODE_NAME_CONFLICT: 'Sicil bir kişiyi, ad başka bir kişiyi gösteriyor', NAME_DIFFERS: 'Sicil aynı, ad farklı yazılmış', CODE_DIFFERS: 'Ad aynı, sicil farklı ya da eksik' } };
const issueText = (kind, issue) => KIND_ISSUE[kind]?.[issue] ?? ISSUE[issue];
const HINT = { PRODUCT: 'Ürün koduyla tanınır. Müşteri yazılıysa KMI’de kayıtlı olmalı. Revizyon, reçete ve rota bu ekrandan açılmaz.',
    PERSONNEL: 'Bölüm: Üretim, Ofis, Kalite, CAM, Bakım, Tesviye, Aşçı. Görev: Operatör, Kalite, Bakım, Satın alma, Muhasebe, Sevkiyat, CAM. Giriş hesabı açılmaz. Ücret sütunu gönderilmez.' };
HINT.EXPENSE = 'Gider türü KMI’deki kod ya da adla yazılır (KIRA, Elektrik). Tutar KDV hariçtir. Dosyayı muhasebe yükler, ekonomik sahip onaylar.';
const dmy = (s) => /^\d{4}-\d\d-\d\d$/.test(s ?? '') ? s.split('-').reverse().join('.') : null, para = (n) => Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Çözülemeyen değer dosyadaki yazılışıyla görünür.
const rowText = (kind, vals) => {
    const v = (k) => valueOf(vals, k); if (kind !== 'EXPENSE') return FIELDS[kind].map((f) => v(f[0])).filter(Boolean).join(' · ');
    const t = (k) => dmy(v(k)) ?? v(k) ?? v(`${k}_text`), a = v('amount'), tutar = a === undefined ? v('amount_text') : /^-?\d+(\.\d{1,2})?$/.test(a) ? para(a) : a;
    return [v('category'), [tutar, v('currency')].filter(Boolean).join(' '), [t('period_start'), t('period_end')].filter(Boolean).join(' – '), v('document_ref'), v('cost_center'), v('description')].filter(Boolean).join(' · ');
};
const KIND_REFUSAL = { EXPENSE: { GATE_RECORD_CHANGED: 'Bu gider sonradan düzeltilmiş ya da iptal edilmiş. Maliyet ekranından yönetin.', GATE_IN_USE: 'Bu gider maliyet merkezlerine dağıtılmış; buradan geri alınamaz. Maliyet ekranından iptal edin.' } };
const OLDER = { MASTER: 'Ana veri', PERSONNEL: 'Personel', COST: 'Gider' };
const REFUSAL = { 'FORBIDDEN: ECONOMIC_OWNER_ONLY': 'Gider listesine yalnız ekonomik sahip karar verir.', 'FORBIDDEN: DATA_GATE': 'Bu listeyi içe alma yetkiniz yok.', FOUR_EYES_REQUIRED: 'Dosyayı siz yüklediniz; kayda geçmesini başka bir yetkili onaylamalı.', REASON_REQUIRED: 'Açıklama yazın (en az 5 karakter).', GATE_NO_SELECTION: 'En az bir satır seçin.',
    GATE_FILE_ALREADY: 'Bu dosyanın bu sekmesi daha önce yüklenmiş. Aşağıdaki listeden açın.', GATE_NO_ROWS: 'Dosyada okunacak satır bulunamadı.', GATE_TOO_MANY_ROWS: `Bir seferde en çok ${MAX_ROWS} satır alınır. Dosyayı bölün.`, GATE_ROWS_INVALID: 'Satırlar okunamadı. Dosyayı ve başlık satırını kontrol edin.', GATE_SOURCE_REQUIRED: 'Dosya bilgisi eksik. Dosyayı yeniden seçin.',
    GATE_STATE_CHANGED: 'Bu satırlar için az önce karar verilmiş. Liste yenilendi.', GATE_WITHDRAWN: 'Bu dosya geri çekilmiş.', GATE_HAS_APPLIED: 'Kayda geçmiş satır var. Önce onları geri alın.', GATE_RECORD_CHANGED: 'Kayıt sonradan değiştirilmiş; geri alınamaz. Kaydı kendi ekranından yönetin.', GATE_IN_USE: 'Kayıt kullanılmaya başlanmış; geri alınamaz. Gerekirse pasife alın.',
    GATE_BATCH_NOT_FOUND: 'Bu dosya bulunamadı ya da görme yetkiniz yok.', GATE_ROW_NOT_FOUND: 'Satır bulunamadı.', GATE_FILE_TYPE: 'Yalnız .xlsx ve .csv dosyası okunur.', GATE_FILE_TOO_BIG: 'Dosya 20 MB’tan büyük.', GATE_CSV_BROKEN: 'CSV dosyasında kapanmamış tırnak var.' };
const errText = (e, kind) => { const m = e instanceof Error ? e.message : String(e), n = /^GATE_ROW_NOT_NEW: (\d+)/.exec(m); return n ? `Satır ${n[1]} artık yeni değil. Hiçbir satır kaydedilmedi; liste yenilendi.` : m.startsWith('XLSX_') ? 'Excel dosyası okunamadı. Dosyayı .xlsx olarak yeniden kaydedip deneyin.' : KIND_REFUSAL[kind]?.[m] ?? REFUSAL[m] ?? humanError(m, e?.code); };
const stamp = (t) => { const d = new Date(t ?? NaN); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const CSS = `
.vk{max-width:980px;margin:0 auto;color:#e8eefc;padding:0 2px}.vk h1{font-size:20px;margin:0 0 4px;color:#fff}.vk h2{font-size:16px;margin:20px 0 8px;color:#fff;overflow-wrap:anywhere}.vk .mut{color:#9fb0cf;font-size:13px;margin:4px 0;overflow-wrap:anywhere}
.vk .c{border:1px solid #243452;border-radius:14px;background:#0f1a30;padding:12px 14px;margin:10px 0}.vk .row{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin-top:8px}.vk label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:#cbd5e1;flex:1 1 200px;min-width:0}
.vk input,.vk select{min-height:44px;min-width:0;width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0b1222;color:#fff;padding:8px 10px;font-size:16px}
.vk button{min-height:44px;box-sizing:border-box;padding:8px 16px;border-radius:10px;border:0;background:#1d4ed8;color:#fff;font-weight:800;font-size:14px;cursor:pointer;text-align:left;max-width:100%;overflow-wrap:anywhere}.vk button.sec{background:#1e293b;color:#e2e8f0}.vk button:disabled{opacity:.5}.vk button[aria-pressed=true]{background:#1d4ed8;color:#fff}
.vk ul{list-style:none;margin:0;padding:0}.vk li{border-top:1px solid #1e2c48;padding:10px 0;font-size:14px;overflow-wrap:anywhere}.vk li b{color:#fff}.vk li label{flex-direction:row;align-items:center;gap:10px;min-height:44px;font-size:14px;color:#e8eefc}.vk li input[type=checkbox]{width:24px;height:24px;min-height:24px;flex:none}
.vk .tag{display:inline-block;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700;background:#334155;color:#e2e8f0}.vk .tag.NEW,.vk .tag.APPLIED{background:#14532d;color:#dcfce7}.vk .tag.ERROR{background:#7f1d1d;color:#fee2e2}.vk .tag.DUPLICATE{background:#78350f;color:#fef3c7}
.vk .msg{border-radius:12px;padding:10px 14px;margin:10px 0;font-weight:700;background:#14532d;color:#dcfce7}.vk .msg.bad{background:#7f1d1d;color:#fee2e2}`;
const PAGE = 100;
export async function renderDataGateScreen(container, api, state = {}, read = readGateFile) {
    const head = () => [h('style', {}, CSS), h('h1', { 'data-testid': 'vk-heading' }, 'Veri Kapısı'), h('p', { class: 'mut' }, 'Excel ya da CSV listesinden müşteri, tedarikçi, ürün, personel ve gider alın. Onaylanmayan satır kayda geçmez, var olan kayıt değişmez.')];
    if (!state.notice && !state.error) mount(container, h('div', { class: 'vk' }, ...head(), h('p', { class: 'mut' }, 'Yükleniyor…')));
    let c;
    try { c = await api.center(state.batch ?? null); }
    catch (e) { mount(container, h('div', { class: 'vk', 'data-testid': 'vk-root' }, ...head(), h('div', { class: 'msg bad', role: 'alert', 'data-testid': 'vk-load-error' }, `Liste okunamadı. ${errText(e)}`), state.batch ? h('button', { type: 'button', onClick: () => void renderDataGateScreen(container, api, {}, read) }, 'Dosya listesine dön') : null)); return; }
    const go = (next) => renderDataGateScreen(container, api, next, read);
    const msg = h('div', { class: `msg${state.error ? ' bad' : ''}`, role: state.error ? 'alert' : 'status', 'data-testid': 'vk-message', ...(state.notice || state.error ? {} : { hidden: '' }) }, state.error ?? state.notice ?? '');
    const fail = (e) => { msg.className = 'msg bad'; msg.setAttribute('role', 'alert'); msg.textContent = errText(e, c.batch?.kind); msg.hidden = false; msg.scrollIntoView?.({ block: 'center' }); };
    let busy = false;
    const run = async (fn, next) => {
        if (busy) return; busy = true;
        try { const r = await fn(); await go(next(r)); }
        catch (e) { if (/^GATE_(STATE_CHANGED|WITHDRAWN|ROW_NOT_NEW)/.test(e?.message ?? '')) await go({ batch: state.batch, error: errText(e) }); else fail(e); }
        finally { busy = false; }
    };
    const x = { api, run, go, fail, read, clear: () => { msg.hidden = true; } };
    mount(container, h('div', { class: 'vk', 'data-testid': 'vk-root' }, ...head(), msg, ...(c.batch ? detail(c.batch, x) : home(c, x))));
}
function home(c, x) {
    return [uploader(c, x), h('h2', {}, `Yüklenen dosyalar · ${c.batches.length}`),
        c.batches.length ? h('ul', {}, ...c.batches.map((b) => h('li', { 'data-testid': 'vk-batch' }, h('b', {}, b.fileName), h('div', { class: 'mut' }, `${KIND[b.kind]} · ${b.sheetName} · ${b.rowCount} satır · ${[b.by, stamp(b.stagedAt)].filter(Boolean).join(', ')}`),
            h('div', { class: 'mut' }, b.withdrawn ? 'Geri çekildi' : [`${b.open} karar bekliyor`, b.applied ? `${b.applied} kayda geçti` : null, b.rejected ? `${b.rejected} reddedildi` : null, b.undone ? `${b.undone} geri alındı` : null].filter(Boolean).join(' · ')),
            h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-open', onClick: () => void x.go({ batch: b.id }) }, 'Aç')))) : h('p', { class: 'mut', 'data-testid': 'vk-empty' }, 'Henüz dosya yüklenmedi.'),
        c.older.length ? h('div', { 'data-testid': 'vk-older' }, h('h2', {}, 'Önceki içe aktarmalar'), h('ul', {}, ...c.older.map((o) => h('li', {}, h('b', {}, o.label), h('div', { class: 'mut' }, `${OLDER[o.source] ?? o.source} · ${o.rows} satır · ${stamp(o.at)}`))))) : null];
}
function uploader(c, x) {
    const box = h('div', {}), hint = h('p', { class: 'mut', 'data-testid': 'vk-hint' }), file = h('input', { type: 'file', accept: '.xlsx,.csv', 'data-testid': 'vk-file' }), kind = h('select', { 'data-testid': 'vk-kind' }, ...c.kinds.map((k) => h('option', { value: k }, KIND[k])));
    const tell = () => { hint.textContent = HINT[kind.value] ?? ''; hint.hidden = !hint.textContent; }; tell();
    let src = null, locale = 'TR', seq = 0;      // seq: geç biten eski okuma, yeni seçilen dosyanın üstüne yazmaz
    const load = async () => { const f = file.files?.[0], n = ++seq; src = null; box.replaceChildren(); x.clear(); if (!f) return; try { const s = await x.read(f); if (n === seq) { src = s; await pick(s.sheetNames[0]); } } catch (e) { if (n === seq) x.fail(e); } };
    const pick = async (name) => { const n = ++seq; let rows; try { rows = await src.sheet(name); } catch (e) { if (n === seq) x.fail(e); return; } if (n === seq) draw(name, rows, guessHeader(kind.value, rows)); };
    const draw = (name, rows, header) => {
        const k = kind.value, top = rows[header] ?? [], map = guessMapping(k, top), cols = Array.from({ length: top.length }, (_, i) => i).filter((i) => String(top[i] ?? '').trim());
        const sheet = h('select', { 'data-testid': 'vk-sheet' }, ...src.sheetNames.map((s) => h('option', { value: s }, s))); sheet.value = name; sheet.addEventListener('change', () => void pick(sheet.value));
        const line = h('input', { type: 'number', min: 1, max: Math.max(1, rows.length), value: header + 1, 'data-testid': 'vk-header' }); line.addEventListener('change', () => { const v = Math.trunc(Number(line.value)); if (v >= 1 && v <= rows.length) draw(name, rows, v - 1); else line.value = String(header + 1); });
        const info = h('p', { class: 'mut', 'data-testid': 'vk-preview' }), send = h('button', { type: 'button', 'data-testid': 'vk-stage' }, 'Denetime gönder');
        const now = () => {
            const out = buildRows(k, rows, header, map, { locale, date1904: src.date1904 }), missing = FIELDS[k].filter((f) => f[2] && !Number.isInteger(map[f[0]])).map((f) => f[1]);
            info.textContent = missing.length ? `Eşlenmesi gereken sütun: ${missing.join(', ')}` : !out.length ? REFUSAL.GATE_NO_ROWS : out.length > MAX_ROWS ? REFUSAL.GATE_TOO_MANY_ROWS : `${out.length} satır okundu. İlk satır: ${rowText(k, out[0].raw)}`;
            send.disabled = missing.length > 0 || !out.length || out.length > MAX_ROWS; return out;
        };
        const sel = FIELDS[k].map(([key, ad, must]) => { const s = h('select', { 'data-testid': `vk-map-${key}` }, h('option', { value: '' }, must ? 'Seçin' : 'Kullanma'), ...cols.map((i) => h('option', { value: String(i) }, String(top[i])))); s.value = map[key] === undefined ? '' : String(map[key]); s.addEventListener('change', () => { if (s.value === '') delete map[key]; else map[key] = Number(s.value); now(); }); return h('label', {}, must ? `${ad} (zorunlu)` : ad, s); });
        send.addEventListener('click', () => { const s = src, out = now(); void x.run(() => x.api.stage({ kind: k, fileName: s.fileName, sha256: s.sha256, sheet: name, mapping: { header_row: header + 1, ...(k === 'EXPENSE' ? { number_format: locale } : {}), columns: Object.fromEntries(Object.entries(map).map(([a, i]) => [a, String(top[i]).slice(0, 200)])) }, rows: out }), (r) => ({ batch: r.id, notice: `${r.rows} satır denetlendi. Henüz kayda geçmedi.` })); });
        const bicim = k !== 'EXPENSE' ? null : h('select', { 'data-testid': 'vk-locale' }, h('option', { value: 'TR' }, '1.234,56'), h('option', { value: 'EN' }, '1,234.56'));
        if (bicim) { bicim.value = locale; bicim.addEventListener('change', () => { locale = bicim.value; now(); }); }
        now(); box.replaceChildren(h('div', { class: 'row' }, h('label', {}, 'Sekme', sheet), h('label', {}, 'Başlık satırı', line), bicim ? h('label', {}, 'Tutar yazılışı', bicim) : null), h('div', { class: 'row' }, ...sel), info, send);
    };
    file.addEventListener('change', () => void load()); kind.addEventListener('change', () => { tell(); if (src) void pick(box.querySelector('[data-testid="vk-sheet"]')?.value ?? src.sheetNames[0]); });
    return h('section', { class: 'c', 'data-testid': 'vk-upload' }, h('b', {}, 'Yeni dosya'), h('div', { class: 'row' }, h('label', {}, 'Liste türü', kind), h('label', {}, 'Dosya (.xlsx ya da .csv)', file)), hint, box);
}
function detail(b, x) {
    const may = b.canDecide !== false;      // r79: gider kararını yalnız ekonomik sahip verir
    const chosen = new Set(), cls = (r) => r.decision ?? r.status, open = b.rows.filter((r) => !r.decision), list = h('ul', { 'data-testid': 'vk-rows' }), pick = h('p', { class: 'mut', 'data-testid': 'vk-chosen' });
    const note = h('input', { type: 'text', maxlength: 500, 'data-testid': 'vk-note', placeholder: 'En az 5 karakter' }), order = ['NEW', 'ERROR', 'DUPLICATE', 'EXISTS', 'APPLIED', 'REJECTED', 'UNDONE'].filter((k) => b.rows.some((r) => cls(r) === k));
    let show = order[0], limit = PAGE;
    const decide = (action, done) => void x.run(() => x.api.decide(b.id, [...chosen], action, note.value.trim()), (r) => ({ batch: b.id, notice: `${r.rows} satır ${done}.` }));
    const apply = h('button', { type: 'button', 'data-testid': 'vk-apply', onClick: () => decide('APPLY', 'kayda geçti') }, 'Seçilenleri kayda geçir'), reject = h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-reject', onClick: () => decide('REJECT', 'reddedildi') }, 'Seçilenleri reddet');
    const sums = () => { const t = {}; for (const r of open) if (chosen.has(r.id)) { const c = { TL: 'TRY', '₺': 'TRY', '€': 'EUR', $: 'USD', '£': 'GBP' }[String(valueOf(r.vals, 'currency')).toUpperCase()] ?? String(valueOf(r.vals, 'currency')).toUpperCase(); t[c] = (t[c] ?? 0) + Math.round(Number(valueOf(r.vals, 'amount')) * 100); } return Object.entries(t).map(([c, n]) => `${para(n / 100)} ${c}`).join(' + '); };
    // Yalnız "Yeni" satır kayda geçer; seçimde başkası varsa düğme kapanır ve nedeni yazar.
    const count = () => { const other = open.filter((r) => chosen.has(r.id) && r.status !== 'NEW').length; pick.textContent = `${chosen.size} satır seçili${other ? ` · ${other} tanesi yeni değil, kayda geçirilemez` : ''}${b.kind === 'EXPENSE' && chosen.size && !other ? ` · toplam ${sums()}` : ''}`; reject.disabled = !chosen.size; apply.disabled = !chosen.size || other > 0; };
    const ask = (box, testid, text, fn, done) => { box.querySelector('.row')?.remove(); const why = h('input', { type: 'text', maxlength: 500, 'data-testid': `${testid}-reason`, 'aria-label': 'Neden', placeholder: 'Neden (en az 5 karakter)' }), slot = h('div', { class: 'row' }, why, h('button', { type: 'button', 'data-testid': `${testid}-ok`, onClick: () => void x.run(() => fn(why.value.trim()), () => ({ batch: b.id, notice: done })) }, text), h('button', { type: 'button', class: 'sec', onClick: () => slot.remove() }, 'Vazgeç')); box.append(slot); why.focus(); };
    const line = (r) => {
        const text = rowText(b.kind, r.vals) || 'Boş satır', k = cls(r), tik = !r.decision && !b.withdrawn && may ? h('input', { type: 'checkbox', 'data-testid': 'vk-tick' }) : null;
        if (tik) { tik.checked = chosen.has(r.id); tik.addEventListener('change', () => { if (tik.checked) chosen.add(r.id); else chosen.delete(r.id); count(); }); }
        const li = h('li', { 'data-testid': 'vk-row', 'data-status': k }, h(tik ? 'label' : 'div', {}, tik, h('span', {}, h('b', {}, text), ' ', h('span', { class: `tag ${k}` }, DECISION[k] ?? STATUS[k] ?? k))),
            h('div', { class: 'mut' }, [`Satır ${r.rowNo}`, r.decision ? null : issueText(b.kind, r.issue), !r.decision && r.match ? `Kayıt: ${r.match}` : null, r.decision ? [r.by, r.note].filter(Boolean).join(': ') : null, r.undoReason ? `Geri alma nedeni: ${r.undoReason}` : null].filter(Boolean).join(' · ')));
        if (r.decision === 'APPLIED') li.append(h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-undo', onClick: () => ask(li, 'vk-undo', b.kind === 'EXPENSE' ? 'Ters kayıtla iptal et' : 'Kaydı geri al', (why) => x.api.undo(r.id, why), b.kind === 'EXPENSE' ? 'Gider ters kayıtla iptal edildi.' : 'Kayıt geri alındı.') }, 'Geri al'));
        return li;
    };
    const tabs = h('div', { class: 'row', role: 'group', 'aria-label': 'Satır durumu' });
    const draw = () => {
        const rows = b.rows.filter((r) => cls(r) === show);
        tabs.replaceChildren(...order.map((k) => h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-tab', 'data-status': k, 'aria-pressed': String(k === show), onClick: () => { show = k; limit = PAGE; draw(); } }, `${DECISION[k] ?? STATUS[k]} · ${b.rows.filter((r) => cls(r) === k).length}`)));
        list.replaceChildren(...rows.slice(0, limit).map(line), ...(rows.length > limit ? [h('li', {}, h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-more', onClick: () => { limit += PAGE; draw(); } }, `Kalan ${rows.length - limit} satırı göster`))] : [])); count();
    };
    const all = h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-all', onClick: () => { for (const r of open) if (cls(r) === show) chosen.add(r.id); draw(); } }, 'Bu bölümün tümünü seç'), clear = h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-clear', onClick: () => { chosen.clear(); draw(); } }, 'Seçimi temizle');
    const geri = h('div', {}, h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-withdraw', onClick: () => ask(geri, 'vk-withdraw', 'Dosyayı geri çek', (why) => x.api.withdraw(b.id, why), 'Dosya geri çekildi.') }, 'Yanlış dosya, geri çek'));
    draw();
    return [h('button', { type: 'button', class: 'sec', 'data-testid': 'vk-back', onClick: () => void x.go({}) }, 'Dosya listesine dön'), h('h2', { 'data-testid': 'vk-title' }, b.fileName),
        h('p', { class: 'mut' }, `${KIND[b.kind]} · sekme ${b.sheetName} · ${b.rows.length} satır · yükleyen ${b.by ?? 'bilinmiyor'}, ${stamp(b.stagedAt)}`), b.withdrawn ? h('div', { class: 'c', 'data-testid': 'vk-withdrawn' }, `Bu dosya geri çekildi: ${b.withdrawReason ?? ''}`) : null, tabs, list,
        open.length && !b.withdrawn && !may ? h('p', { class: 'c', 'data-testid': 'vk-owner-only' }, REFUSAL['FORBIDDEN: ECONOMIC_OWNER_ONLY']) : null,
        open.length && !b.withdrawn && may ? h('section', { class: 'c', 'data-testid': 'vk-decide' }, h('div', { class: 'row' }, all, clear), pick, h('label', {}, 'Açıklama', note), b.mine ? h('p', { class: 'mut', 'data-testid': 'vk-mine' }, REFUSAL.FOUR_EYES_REQUIRED) : null, h('div', { class: 'row' }, b.mine ? null : apply, reject)) : null,
        !b.withdrawn && !b.rows.some((r) => r.decision === 'APPLIED') ? geri : null];
}
