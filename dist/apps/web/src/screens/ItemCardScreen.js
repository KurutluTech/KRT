// KMI r77 · SERBEST NESNE KARTI (#/nesne-etiketi?kod=NS-00001). Kütüphaneden eklenen nesnenin (ör. şarjlı matkap) kartı:
// ad, tür, yer, not, etiket ve okutma geçmişi. Rolü olan herkes görür (okutunca açılan sayfa); düzenleme yalnız "nesne ekler / düzenler" izni olan rol.
// Okutmak yetki vermez. Her değişiklik sunucuda denetim kaydına geçer.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { DS_CSS, pill, stateBox } from '../ds.js';
import { errorText, isSetupPending } from '../errorText.js';
import { formatStamp } from '../../../../packages/domain/src/temporal.js';
import { itemError } from '../../../../packages/domain/src/labelLibrary.js';
const CSS = `${DS_CSS}.ic{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:12px}.ic .code{font-size:24px;font-weight:800;color:#fff}
.ic dl{display:grid;grid-template-columns:110px minmax(0,1fr);gap:6px 10px;margin:0}.ic dt{color:#94a3b8}.ic dd{margin:0;color:#e2e8f0;overflow-wrap:anywhere}
.ic .frm{display:grid;gap:8px}.ic .msg{min-height:22px;font-size:13px}.ic .msg.err{color:#fca5a5}.ic .msg.ok{color:#86efac}`;
const SOURCE_TR = { CAMERA: 'Kamera', SCANNER: 'Okuyucu', MANUAL: 'Elle', NFC: 'NFC' };
export async function renderItemCardScreen(container, api, opts = {}) {
    const code = String(opts.code ?? '').trim().slice(0, 60);
    const root = h('div', { class: 'kd ic', 'data-testid': 'ic' }, h('style', {}, CSS));
    mount(container, root);
    let d;
    try {
        if (!code)
            throw new Error('LABEL_ENTITY_NOT_FOUND');
        d = await api.item(code);
    }
    catch (e) {
        const nf = String(e?.message ?? '').includes('LABEL_ENTITY_NOT_FOUND');
        root.append(h('h1', {}, 'Nesne kartı'), isSetupPending(e) ? stateBox('unknown', 'Kurulum bekleniyor', 'Serbest nesnelerin veritabanı kısmı henüz kurulmadı.', 'ic-pending')
            : stateBox('error', nf ? 'Nesne bulunamadı' : 'Kart açılamadı', nf ? `${code || 'Kod'} KMI'de kayıtlı değil.` : errorText(e), 'ic-error'));
        return;
    }
    const msg = h('div', { class: 'msg', 'data-testid': 'ic-msg', 'aria-live': 'polite' });
    const say = (t, k = '') => { msg.className = `msg ${k}`; msg.textContent = t; };
    const info = h('section', { class: 'panel', 'data-testid': 'ic-info' },
        h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, h('span', { class: 'code', 'data-testid': 'ic-code' }, d.code), d.active ? pill('Kullanımda', 'ok') : pill('Arşivde', 'unknown')),
        h('h1', { 'data-testid': 'ic-name', style: 'margin:6px 0 10px' }, d.name),
        h('dl', {}, h('dt', {}, 'Tür'), h('dd', { 'data-testid': 'ic-cat' }, d.category), h('dt', {}, 'Yer'), h('dd', { 'data-testid': 'ic-loc' }, d.location || '—'),
            h('dt', {}, 'Not'), h('dd', { 'data-testid': 'ic-note' }, d.note || '—'), h('dt', {}, 'Ekleyen'), h('dd', {}, `${d.createdBy ?? 'Adı bulunamadı'} · ${formatStamp(d.createdAt)}`),
            h('dt', {}, 'Etiket'), h('dd', { 'data-testid': 'ic-label' }, d.labelCode ? `${d.labelCode} · ${d.live > 0 ? `geçerli baskı ${d.live}` : 'geçerli baskı yok'}` : 'Etiketi henüz basılmadı')),
        d.canPrint ? h('a', { class: 'btn ghost', style: 'margin-top:10px', href: `#/etiket-kutuphanesi?tur=ITEM&q=${encodeURIComponent(d.code)}`, 'data-testid': 'ic-print' }, 'Etiketini bas (QR / Barkod Kütüphanesi)') : null);
    let form = null;
    if (d.canEdit) {
        const f = { name: h('input', { type: 'text', maxlength: '120', value: d.name, 'data-testid': 'ic-f-name', 'aria-label': 'Ad' }), category: h('input', { type: 'text', maxlength: '60', value: d.category, 'data-testid': 'ic-f-cat', 'aria-label': 'Tür' }),
            location: h('input', { type: 'text', maxlength: '120', value: d.location ?? '', 'data-testid': 'ic-f-loc', 'aria-label': 'Yer' }), note: h('textarea', { maxlength: '500', rows: '3', 'data-testid': 'ic-f-note', 'aria-label': 'Not' }, d.note ?? '') };
        const run = (active) => async () => {
            const v = { name: f.name.value, category: f.category.value, location: f.location.value, note: f.note.value };
            const bad = itemError(v);
            if (bad) { say(bad, 'err'); return; }
            say('Kaydediliyor…');
            try {
                const r = await api.itemSave(d.id, v, active, null);
                await renderItemCardScreen(container, api, { code: r.code, banner: r.changed ? (active ? 'Kaydedildi. Değişiklik denetim kaydına geçti.' : 'Nesne arşive alındı.') : 'Değişiklik yoktu.' });
            }
            catch (e) { say(errorText(e), 'err'); }
        };
        form = h('section', { class: 'panel frm', 'data-testid': 'ic-edit' }, h('h2', {}, 'Düzenle'), f.name, f.category, f.location, f.note,
            h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, h('button', { type: 'button', class: 'primary', 'data-testid': 'ic-save', onClick: run(d.active) }, 'Kaydet'),
                d.active ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'ic-archive', onClick: run(false) }, 'Arşive al (kullanımdan kalktı)') : h('button', { type: 'button', class: 'ghost', 'data-testid': 'ic-restore', onClick: run(true) }, 'Arşivden çıkar')));
    }
    const scans = h('section', { class: 'panel', 'data-testid': 'ic-scans' }, h('h2', {}, d.scansAll ? 'Okutmalar (herkes)' : 'Okutmalarınız'),
        (d.scans ?? []).length ? h('div', {}, ...d.scans.map((s) => h('div', { 'data-testid': 'ic-scan', style: 'padding:4px 0;border-top:1px solid #1e293b' }, `${formatStamp(s.at)} · ${SOURCE_TR[s.source] ?? s.source}${d.scansAll ? ` · ${s.by ?? 'Adı bulunamadı'}` : ''}`)))
            : h('div', { class: 'mut' }, 'Okutma yok.'));
    if (opts.banner)
        say(opts.banner, 'ok');
    root.append(h('div', { class: 'head' }, h('a', { class: 'btn ghost', href: '#/tara', 'data-testid': 'ic-scan-again' }, 'QR okut'), h('a', { class: 'btn ghost', href: '#/etiket-kutuphanesi?tur=ITEM', 'data-testid': 'ic-lib' }, 'Serbest nesneler')),
        info, msg, form, scans, h('p', { class: 'mut', style: 'font-size:12px' }, 'Etiket yalnız kimliktir: okutmak yetki vermez.'));
}
