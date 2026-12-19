// KMI r47 · Tezgâh etiketi (QR ve NFC aynı adres): https://<kmi>/?scan=KMI:MACHINE:103  — yalnız KİMLİK; yetki her açılışta oturumdan denetlenir.
import { parseScan } from './scan.js';
/** Etikete yazılan adres. via='nfc' yalnız okutma kaydında kaynağı ayırmak içindir. */
export function scanUrl(payload, loc = globalThis.location, via) {
    return `${loc.origin}${loc.pathname}?scan=${encodeURIComponent(payload).replace(/%3A/g, ':')}${via === 'nfc' ? '&k=nfc' : ''}`;
}
export const machinePayload = (code) => `KMI:MACHINE:${code}`;
/** Açılış adresindeki ?scan=… → uygulama içi hedef (hash). Makine → tezgâh sayfası, diğer her şey → okutma ekranı. Yoksa null. */
export function scanTarget(search) {
    const q = new URLSearchParams(search ?? '');
    const raw = q.get('scan')?.trim();
    if (!raw || raw.length > 200)
        return null;
    const p = parseScan(raw);
    q.delete('scan');
    const nfc = q.get('k') === 'nfc';
    q.delete('k');
    const rest = q.toString();
    const hash = p.kind === 'KMI' && p.type === 'MACHINE' ? stationHref(p.ref, nfc ? 'NFC' : 'CAMERA') : `#/tara?kod=${encodeURIComponent(raw)}`;
    return { hash, search: rest ? `?${rest}` : '' };
}
export const stationHref = (codeOrId, via) => `#/tezgah?kod=${encodeURIComponent(codeOrId)}${via ? `&okut=${via}` : ''}`;
