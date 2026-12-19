// KMI r26 · NFC etiket yazma. Etikete YALNIZ bir adres yazılır; etiket yetki vermez, adres açılınca KMI oturum ve yetkiyi her seferinde sunucuda denetler.
import { h } from '../../../../packages/ui/src/h.js';
import { absoluteUrl } from './cameraModel.js';

/** host: kapsayıcı; opts: { title, hash }  (hash = '#/kameralar?kamera=…' ya da makine adresi) */
export function renderNfcPanel(host, { title, hash, url: fixed, loc = globalThis.location, nav = globalThis.navigator, NDEF = globalThis.NDEFReader }) {
    const url = fixed ?? absoluteUrl(hash, loc);
    const msg = h('div', { 'data-testid': 'nfc-msg', style: 'font-size:12px;margin-top:6px;color:#2563eb;min-height:16px' });
    const input = h('input', { readonly: true, value: url, 'data-testid': 'nfc-url', style: 'width:100%;font-size:12px', onFocus: (e) => e.target.select() });
    const copy = h('button', { type: 'button', 'data-testid': 'nfc-copy', onClick: async () => { try { await nav.clipboard.writeText(url); msg.textContent = 'Adres kopyalandı.'; } catch { input.select(); msg.textContent = 'Seçildi: Ctrl/Cmd+C ile kopyalayın.'; } } }, 'Adresi kopyala');
    const canWrite = typeof NDEF === 'function';
    const write = h('button', { type: 'button', 'data-testid': 'nfc-write', ...(canWrite ? {} : { disabled: true }), onClick: async () => {
        msg.textContent = 'Etiketi telefonun arkasına yaklaştırın…';
        try { const r = new NDEF(); await r.write({ records: [{ recordType: 'url', data: url }] }); msg.textContent = 'Etikete yazıldı. Etiketi okutarak deneyin.'; }
        catch (e) { msg.textContent = e?.name === 'NotAllowedError' ? 'NFC izni verilmedi.' : e?.name === 'NotSupportedError' ? 'Bu cihazda NFC yok.' : 'Yazılamadı; etiketi tekrar yaklaştırın.'; } } }, 'Etikete yaz');
    host.append(h('div', { class: 'cam-nfc', 'data-testid': 'nfc-panel', style: 'margin-top:12px;padding:10px;border:1px solid #cbd5e1;border-radius:8px' },
        h('b', {}, `NFC etiketi · ${title}`), h('div', { style: 'font-size:12px;color:#64748b;margin:4px 0 6px' }, 'Etikete yalnız bu adres yazılır; şifre/yetki yazılmaz. Okutan kişinin yetkisi her seferinde KMI’de denetlenir.'), input,
        h('div', { style: 'display:flex;gap:8px;margin-top:8px' }, copy, write),
        h('div', { 'data-testid': 'nfc-hint', style: 'font-size:12px;color:#64748b;margin-top:6px' }, canWrite ? 'Android + Chrome: “Etikete yaz”a basıp etiketi yaklaştırın.' : 'Bu tarayıcıda doğrudan yazma yok (iPhone/Mac/Windows): adresi kopyalayıp “NFC Tools” gibi bir uygulamayla etikete URL olarak yazın, ya da Android telefondan bu ekranı açın.'), msg));
}
