// KMI r47 · Arıza/bakım kaydının KENDİ fotoğrafları: telefondan çek → küçült → kaydın dosyasına yaz. Silme yok; yanlış fotoğraf gerekçeyle geri çekilir.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { fromBase64, toBase64 } from './kx.js';
import { PHASE_TR, phaseForStatus } from './maintenanceText.js';
const OK = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_EDGE = 1600;
/** Telefon fotoğrafı (3–8 MB) → en uzun kenar 1600 px JPEG. Tarayıcı çözemezse ve tür uygunsa özgün dosya gönderilir. */
export async function shrinkPhoto(file) {
    const name = (file.name || 'foto').replace(/\.[^.]+$/, '');
    try {
        const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
        const k = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas');
        c.width = Math.round(bmp.width * k);
        c.height = Math.round(bmp.height * k);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close?.();
        const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
        return { name: `${name}.jpg`, mime: 'image/jpeg', base64: toBase64(new Uint8Array(await blob.arrayBuffer())) };
    }
    catch {
        if (!OK.includes(file.type))
            throw new Error('Bu fotoğraf biçimi açılamadı; telefonun kamerasıyla yeniden çekin.');
        return { name: file.name || 'foto', mime: file.type, base64: toBase64(new Uint8Array(await file.arrayBuffer())) };
    }
}
export function createPhotoPanel({ api, ticketId, status, shrink = shrinkPhoto, onChange }) {
    const msg = h('div', { class: 'mut', 'data-testid': 'ph-msg', 'aria-live': 'polite' });
    const list = h('div', { 'data-testid': 'ph-list', style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin-top:8px' });
    const phase = h('select', { 'data-testid': 'ph-phase', 'aria-label': 'Fotoğraf aşaması' }, ...Object.entries(PHASE_TR).map(([v, t]) => h('option', v === phaseForStatus(status) ? { value: v, selected: 'selected' } : { value: v }, t)));
    let busy = false;
    const add = async (input) => {
        const files = [...input.files];
        if (busy || !files.length)
            return;
        busy = true;
        let done = 0, fail = '';
        for (const f of files) {
            msg.textContent = `Yükleniyor… ${done + 1}/${files.length}`;
            try {
                await api.photoAdd(ticketId, phase.value, await shrink(f));
                done++;
            }
            catch (e) {
                fail = errorText(e);
            }
        }
        input.value = '';
        busy = false;
        await load();
        msg.textContent = `${done ? `${done} fotoğraf bu kaydın dosyasına eklendi.` : ''}${fail ? ` Eklenemedi: ${fail}` : ''}`.trim();
        if (done)
            onChange?.(list.childElementCount);
    };
    const pick = (testid, label, extra) => {
        const input = h('input', { type: 'file', accept: 'image/*', 'data-testid': testid, style: 'position:absolute;width:1px;height:1px;opacity:0;min-height:0', ...extra });
        input.addEventListener('change', () => void add(input));
        return h('label', { class: 'st-file' }, label, input);
    };
    const bar = h('div', { 'data-testid': 'ph-add', hidden: true, style: 'display:none;gap:8px;flex-wrap:wrap;align-items:center' }, phase, pick('ph-camera', '📷 Fotoğraf çek', { capture: 'environment' }), pick('ph-gallery', 'Galeriden seç', { multiple: true }));
    async function load() {
        let r;
        try {
            r = await api.photos(ticketId);
        }
        catch (e) {
            msg.textContent = `Fotoğraflar okunamadı: ${errorText(e)}`;
            return;
        }
        bar.hidden = !r.canAdd;
        bar.style.display = r.canAdd ? 'flex' : 'none';
        list.replaceChildren(...(r.photos ?? []).map(tile));
        msg.textContent = r.photos?.length ? '' : 'Bu kayıtta fotoğraf yok.';
    }
    function tile(p) {
        const img = h('img', { alt: `${PHASE_TR[p.phase]} fotoğrafı`, loading: 'lazy', style: 'width:100%;height:100px;object-fit:cover;border-radius:8px;background:#1e293b;display:block' });
        const open = h('a', { target: '_blank', rel: 'noopener', 'data-testid': 'ph-open' }, img);
        void api.photoContent(p.versionId).then((c) => { const u = URL.createObjectURL(new Blob([fromBase64(c.contentBase64)], { type: c.mimeType })); img.src = u; open.href = u; }).catch(() => { img.alt = 'Fotoğraf açılamadı'; });
        const out = p.canWithdraw ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'ph-withdraw', style: 'min-height:30px;font-size:11px;padding:2px 8px', onClick: () => {
                const why = h('input', { placeholder: 'Neden geri çekiliyor?', 'data-testid': 'ph-why' });
                out.replaceWith(h('div', { style: 'display:grid;gap:4px' }, why, h('button', { type: 'button', class: 'danger', 'data-testid': 'ph-withdraw-ok', onClick: async () => { try {
                        await api.photoWithdraw(p.versionId, why.value);
                        await load();
                        msg.textContent = 'Fotoğraf geri çekildi.';
                        onChange?.(list.childElementCount);
                    }
                    catch (e) {
                        msg.textContent = errorText(e);
                    } } }, 'Geri çek')));
            } }, 'Geri çek') : null;
        return h('div', { 'data-testid': 'ph-tile', 'data-phase': p.phase, style: 'display:grid;gap:4px;font-size:11px' }, open, h('span', {}, h('b', {}, PHASE_TR[p.phase]), p.by ? ` · ${p.by}` : ''), h('span', { class: 'mut', style: 'font-size:11px' }, formatStamp(p.createdAt)), out);
    }
    void load();
    return h('div', { 'data-testid': 'ph-panel' }, h('style', {}, '.st-file{position:relative;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:10px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;font-size:14px}.st-file:focus-within{outline:3px solid #67e8f9}'), bar, msg, list);
}
