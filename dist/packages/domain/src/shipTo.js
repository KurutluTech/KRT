// KMI r72 · Sevk adresi ve müşteri etiket profili: saf metin yardımcıları. Kararlar sunucudadır (ship_package_label_data, shipment_ship_to_set).
import { countryName } from './countries.js';
export const LABEL_FIELD_TR = { SUPPLIER_NO: 'Müşterideki tedarikçi numaramız', NAME_EN: 'İngilizce parça adı', ORIGIN: 'Menşe ülke', GROSS: 'Brüt ağırlık', ADDRESS: 'Sevk adresi' };
export const LABEL_LANG_TR = { TR: 'Türkçe', TR_EN: 'Türkçe + İngilizce' };
/** Adres satırları. Ülke adı yurt dışı taşıyıcı için İngilizce ve büyük harf. */
export function addressLines(a) {
    if (!a) return [];
    return [a.recipient, a.line1, a.line2, [a.postalCode, a.city].filter(Boolean).join(' '), a.countryCode ? countryName(a.countryCode, 'en').toLocaleUpperCase('en') : null].filter(Boolean);
}
export const addressText = (a) => addressLines(a).join(', ');
/** Öneri yalnız gösterilir; tek adres ya da öntanımlı adres bile kendiliğinden seçilmez. */
export const suggestedAddress = (options = []) => options.find((o) => o.isDefault) ?? (options.length === 1 ? options[0] : null);
