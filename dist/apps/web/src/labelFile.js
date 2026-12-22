// KMI r67 · Etiket dosyası (KMI-081): baskılar, baskı iptali, okutma geçmişi, okutulan etiketin geçerliliği.
// Yalnız gösterir; kimin ne göreceğine ve iptal yetkisine sunucu karar verir (label_file, label_void, label_scan_state, scan_recent).
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
export const LAYOUT_TR = { THERMAL_62x40: 'Etiket yazıcısı', A4_SHEET: 'A4', TABLET: 'Ekran', DYMO_54x101: 'DYMO 54×101', PTOUCH_24: 'P-touch 24 mm', PTOUCH_18: 'P-touch 18 mm', PTOUCH_12: 'P-touch 12 mm' };
export const SOURCE_TR = { CAMERA: 'kamera', SCANNER: 'okuyucu', MANUAL: 'elle', NFC: 'NFC' };
export const TYPE_TR = { OP: 'Operasyon', WO: 'İş emri', LOT: 'Stok lotu', TOOL: 'Takım', MACHINE: 'Makine', SHIP: 'Sevkiyat', PO: 'Satınalma siparişi', ASSET: 'Varlık', HOLD: 'Kalite bloğu', PERSON: 'Personel kartı', ITEM: 'Serbest nesne' };
const RES_TR = { RESOLVED: 'bulundu', NOT_FOUND: 'bulunamadı', LEGACY_UNRESOLVED: 'tanınmayan kod' };
export const when = (t) => { const d = new Date(t ?? NaN); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };

/** Okutulan etiket için uyarılar: [{ tone: 'bad'|'warn', text }]. Boş liste = söylenecek bir şey yok. */
export function scanWarnings(s) {
    const out = [];
    if (!s) return out;
    if (s.hold?.status === 'OPEN') out.push({ tone: 'bad', text: `BEKLETMEDE · kullanmayın. Neden: ${s.hold.reason}` });
    else if (s.hold) out.push(s.hold.otherOpen
        ? { tone: 'bad', text: 'Bu etiketteki blok kaldırılmış, ama aynı iş emrinde açık başka bir blok var. Kullanmayın; yeni etiketi basın.' }
        : { tone: 'warn', text: `Bu blok kaldırılmış (${when(s.hold.releasedAt)}). Etiketi sökün.` });
    if (s.allVoid) out.push({ tone: 'warn', text: 'Bu kaydın bütün etiket baskıları iptal edilmiş. Elinizdeki etiketi kullanmayın; yenisini bastırın.' });
    return out;
}

/** Baskılar + okutmalar. onVoid(print) iptal kaydolduktan sonra çağrılır. */
export function labelFilePanel({ file, api, onVoid }) {
    const row = (p) => {
        const form = h('div', { hidden: '' }), msg = h('div', { role: 'alert', class: 'lf-err', 'data-testid': 'lf-error' });
        const why = h('input', { type: 'text', maxlength: '300', 'aria-label': 'İptal nedeni', placeholder: 'Neden iptal? (ör. yırtıldı, yanlış yere yapıştı)', 'data-testid': 'lf-void-reason' });
        const request = `ui-void-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        const go = h('button', { type: 'button', 'data-testid': 'lf-void-ok', onClick: async () => {
                if (why.value.trim().length < 5) { msg.textContent = 'İptal nedenini yazın (en az 5 karakter).'; return; }
                go.disabled = true; msg.textContent = '';
                try { await api.voidPrint(p.id, why.value.trim(), request); await onVoid(p); }
                catch (e) { msg.textContent = errorText(e); go.disabled = false; }
            } }, 'Baskıyı iptal et');
        form.append(why, go, msg);
        const ask = file.canVoid && !p.voidedAt ? h('button', { type: 'button', 'data-testid': 'lf-void', 'aria-expanded': 'false', onClick: () => { form.hidden = !form.hidden; ask.setAttribute('aria-expanded', String(!form.hidden)); if (!form.hidden) why.focus(); } }, 'İptal et') : null;
        return h('li', { 'data-testid': 'label-history-row', 'data-void': String(!!p.voidedAt) },
            h('div', { class: 'lf-top' }, h('b', {}, `Baskı ${p.printNo}`), h('span', {}, `${when(p.printedAt)} · ${p.printedBy ?? 'adı kayıtlı değil'} · ${LAYOUT_TR[p.layout] ?? p.layout}`), ask),
            p.reason ? h('div', { class: 'lf-mut' }, `Tekrar baskı nedeni: ${p.reason}`) : null,
            p.voidedAt ? h('div', { class: 'lf-void', 'data-testid': 'lf-voided' }, `İptal edildi: ${when(p.voidedAt)} · ${p.voidedBy ?? 'adı kayıtlı değil'} · ${p.voidReason}`) : null, form);
    };
    return h('div', { class: 'label-history', 'data-testid': 'label-file' },
        h('h2', {}, 'Baskılar'), file.prints.length ? h('ul', { 'data-testid': 'label-history-table' }, ...file.prints.map(row)) : h('p', { class: 'lf-mut' }, 'Bu kayıt için henüz etiket basılmadı.'),
        h('h2', {}, file.scansAll ? 'Okutmalar' : 'Sizin okutmalarınız'),
        file.scans.length ? h('ul', { 'data-testid': 'lf-scans' }, ...file.scans.map((s) => h('li', { 'data-testid': 'lf-scan' }, `${when(s.at)} · ${s.by ?? 'adı kayıtlı değil'} · ${SOURCE_TR[s.source] ?? s.source}`))) : h('p', { class: 'lf-mut', 'data-testid': 'lf-noscan' }, file.scansAll ? 'Bu etiket henüz okutulmadı.' : 'Bu etiketi siz henüz okutmadınız.'));
}

/** QR / Barkod ekranının altındaki liste. Okunamazsa bunu söyler; boş liste gibi göstermez. */
export function recentScans(api) {
    const el = h('section', { class: 'lf-recent', 'data-testid': 'scan-recent' });
    let all = false, seq = 0;
    const load = async () => {
        const mine = ++seq;
        let d;
        try { d = await api.recent(all); }
        catch (e) { if (mine === seq) el.replaceChildren(h('h2', {}, 'Son okutmalar'), h('p', { role: 'alert', 'data-testid': 'scan-recent-error' }, `Okunamadı: ${errorText(e)}`)); return; }
        if (mine !== seq) return; // geç gelen eski cevap yenisinin üstüne yazılmaz
        const tick = d.canAll ? h('input', { type: 'checkbox', 'data-testid': 'scan-recent-all', checked: all, onChange: (e) => { all = e.target.checked; void load(); } }) : null;
        el.replaceChildren(...[h('h2', {}, d.all ? 'Son okutmalar (herkes)' : 'Son okutmalarınız'), tick ? h('label', { class: 'lf-all' }, tick, 'Herkesin okutmaları') : null,
            d.rows.length ? h('ul', {}, ...d.rows.map((r) => h('li', { 'data-testid': 'scan-recent-row', 'data-res': r.resolution }, h('b', {}, `${TYPE_TR[r.type] ?? 'Kod'} · ${RES_TR[r.resolution] ?? r.resolution}`), ` ${when(r.at)}${d.all ? ` · ${r.by ?? 'adı kayıtlı değil'}` : ''} · ${SOURCE_TR[r.source] ?? r.source}`, r.resolution === 'RESOLVED' ? null : h('div', { class: 'lf-mut' }, r.raw)))) : h('p', { class: 'lf-mut' }, 'Henüz okutma yok.')].filter(Boolean));
    };
    void load();
    return el;
}
export const LABEL_FILE_CSS = `.label-history ul,.lf-recent ul{list-style:none;margin:0;padding:0;max-width:720px}.label-history li,.lf-recent li{padding:10px 0;border-bottom:1px solid #64748b55;overflow-wrap:anywhere}.lf-top{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center}.lf-top span{flex:1 1 200px}.lf-mut{opacity:.8}.lf-void,.lf-err{color:#f59e0b}.lf-err:empty{display:none}.label-history li button,.label-history li input{min-height:44px}.label-history li input{width:100%;max-width:420px;box-sizing:border-box;margin:8px 8px 8px 0}.label-history [data-void="true"] .lf-top{opacity:.65}.lf-all{display:inline-flex;align-items:center;gap:8px;min-height:44px}`;
