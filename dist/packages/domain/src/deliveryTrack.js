// KMI r61 · 064 teslimat takibi (saf hesap). Adetler sunucudan gelir (delivery_obligations); burada yalnız sınıflama ve sıradaki iş.
import { daysBetween } from './deliveryForecast.js';
export const NOTICE_KIND_TR = { DELAY: 'Gecikme bildirildi', NEW_DATE: 'Yeni tarih verildi', PARTIAL: 'Kısmi sevk konuşuldu', INFO: 'Bilgi verildi' };
export const CHANNEL_TR = { PHONE: 'Telefon', EMAIL: 'E-posta', MEETING: 'Yüz yüze', OTHER: 'Diğer' };
export const PURPOSE_TR = { CUSTOMER: 'Müşteri istiyor', LEGAL: 'Yasal zorunluluk', OPERATION: 'Operasyon için (açıklama yazın)' };
export const SHIP_TR = { DRAFT: 'Hazırlanıyor', DISPATCHED: 'Yolda', DELIVERED: 'Teslim edildi', CANCELLED: 'İptal' };
export const CONFIRM_TR = { CUSTOMER_SIGNATURE: 'Müşteri imzası', CARRIER_POD: 'Taşıyıcı teslim belgesi', CUSTOMER_EMAIL: 'Müşteri e-postası', OTHER: 'Diğer' };
const n = (v) => Number(v) || 0;
/** Kalemin durumu. Tamamı sevk edilmiş kalem gecikmiş sayılmaz; teslim teyidi bekler. */
export function stateOf(i, today) {
    if (n(i.remaining) <= 0)
        return { key: 'CONFIRM', days: null };
    const d = daysBetween(i.dueDate, today);
    return ({ key: d > 0 ? 'LATE' : d >= -7 ? 'SOON' : 'OPEN', days: Math.abs(d) });
}
export const isPartial = (i) => n(i.shipped) > 0 && n(i.remaining) > 0;
/** Müşteriye söylenen son tarih: en yeni bildirimdeki tarih. */
export const promisedDate = (i) => i.notices.find((x) => x.toldDate)?.toldDate ?? null;
/** Geciken kalemde müşteri bilgisi: NONE = söylenmedi, EXPIRED = söylenen tarih de geçti, OK = geçerli, null = gerekmez. */
export function noticeNeed(i, today) {
    if (stateOf(i, today).key !== 'LATE')
        return null;
    if (!i.notices.some((x) => x.kind === 'DELAY' || x.kind === 'NEW_DATE'))
        return 'NONE';
    const p = promisedDate(i);
    return p && p < today ? 'EXPIRED' : 'OK';
}
/** Sıradaki iş: kanonik adetlerden. Sevk kararı ve kapılar ilgili ekranlardadır. */
export function nextStep(i) {
    const rem = n(i.remaining), ready = Math.min(n(i.ready), rem), draft = n(i.inDraft);
    if (rem <= 0)
        return { text: 'Teslim teyidi girilmeli.', href: '#/sevkiyat', link: 'Sevkiyat' };
    if (draft > 0)
        return { text: `${draft} adetlik sevkiyat hazırlanıyor; tamamlanmalı.`, href: '#/sevkiyat-belgeleri', link: 'Sevkiyat belgeleri' };
    if (ready > 0)
        return { text: ready >= rem ? 'Kalanın tamamı sevke hazır.' : `${ready} adet sevke hazır; kısmi sevk müşteriyle konuşulmalı.`, href: '#/sevkiyat-belgeleri', link: 'Sevkiyat aç' };
    if (!i.hasWorkOrder)
        return { text: 'İş emri yok.', href: `#/siparis-komuta?siparis=${i.orderId}`, link: 'Siparişi aç' };
    if (n(i.onHold) > 0)
        return { text: `${n(i.onHold)} adet kalite beklemesinde.`, href: '#/kalite', link: 'Kalite' };
    return { text: 'Sevke hazır adet yok; üretim sürüyor.', href: `#/siparis-komuta?siparis=${i.orderId}`, link: 'Siparişi aç' };
}
/** Sevkiyat termine göre kaç gün geç çıktı (çıkmadıysa ya da zamanındaysa 0). */
export const shippedLate = (s, due) => (s.dispatchedAt ? Math.max(0, daysBetween(due, localDay(s.dispatchedAt))) : 0);
/** Sunucu zaman damgası UTC gelir; gün İstanbul'a göre okunur. */
export const localDay = (ts) => new Date(new Date(ts).getTime() + 3 * 3600e3).toISOString().slice(0, 10);
export const FILTERS = {
    all: ['Hepsi', () => true],
    late: ['Geciken', (i, t) => stateOf(i, t).key === 'LATE'],
    soon: ['7 gün içinde', (i, t) => stateOf(i, t).key === 'SOON'],
    partial: ['Kısmi sevk', (i) => isPartial(i)],
    tell: ['Müşteriye söylenmeli', (i, t) => ['NONE', 'EXPIRED'].includes(noticeNeed(i, t))],
    confirm: ['Teslim teyidi bekleyen', (i, t) => stateOf(i, t).key === 'CONFIRM'],
};
