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
    const hash = p.kind === 'KMI' && p.type === 'MACHINE' ? stationHref(p.ref, nfc ? 'NFC' : 'CAMERA') : binFromScan(raw) ? binHref(binFromScan(raw)) : ticketFromScan(raw) ? ticketHref(ticketFromScan(raw)) : rfqFromScan(raw) ? rfqHref(rfqFromScan(raw)) : depoFromScan(raw) ? depoHref(depoFromScan(raw)) : `#/tara?kod=${encodeURIComponent(raw)}`;
    return { hash, search: rest ? `?${rest}` : '' };
}
// r51 · bakım deposu raf etiketi: KMI:RAF:A-03 (barkodu RAF-A-03). Yalnız raf kodu; yetki vermez.
export const normBin = (v) => { const b = String(v ?? '').trim().toUpperCase().replace(/\s+/g, '-'); return /^[A-Z0-9-]{1,20}$/.test(b) ? b : null; };
export const binPayload = (bin) => `KMI:RAF:${bin}`;
export const binHref = (bin) => `#/bakim-depo?raf=${encodeURIComponent(bin)}`;
export const binFromScan = (raw) => { const m = /^(?:KMI:RAF:|RAF-)(.+)$/.exec(String(raw ?? '').trim()); return m ? normBin(m[1]) : null; };
// r54 · bakım iş emri etiketi: KMI:TICKET:<kayıt kimliği>. Yalnız kaydı açar; yetki vermez, işlem başlatmaz.
export const ticketPayload = (id) => `KMI:TICKET:${id}`;
export const ticketFromScan = (raw) => /^KMI:TICKET:([0-9a-f-]{36})$/i.exec(String(raw ?? '').trim())?.[1].toLowerCase() ?? null;
export const ticketHref = (id) => `#/nesne?t=MAINTENANCE_TICKET&id=${id}`;
// r58 · teklif isteği belgesi: KMI:RFQ:TKL-261219-001. Yalnız kaydı açar; satınalma yetkisi vermez, sipariş başlatmaz.
export const rfqPayload = (no) => `KMI:RFQ:${no}`;
export const rfqFromScan = (raw) => /^KMI:RFQ:(TKL-\d{6}-\d{3,6})$/i.exec(String(raw ?? '').trim())?.[1].toUpperCase() ?? null;
export const rfqHref = (no) => `#/tedarikci-teklif?no=${encodeURIComponent(no)}`;
// r59 · stok deposu raf etiketi: KMI:DEPO:A-01 (bakım deposunun KMI:RAF etiketinden ayrıdır). Yalnız rafı açar; yetki vermez, işlem başlatmaz.
export const depoPayload = (code) => `KMI:DEPO:${code}`;
export const depoFromScan = (raw) => { const m = /^(?:KMI:DEPO:|DEPO-)(.+)$/i.exec(String(raw ?? '').trim()); return m ? normBin(m[1]) : null; };
export const depoHref = (code) => `#/stok-sayim?raf=${encodeURIComponent(code)}`;
export const stationHref = (codeOrId, via) => `#/tezgah?kod=${encodeURIComponent(codeOrId)}${via ? `&okut=${via}` : ''}`;
