// KMI r76 · QR / Barkod Kütüphanesi — saf (DOM'suz) katalog. Hangi nesnenin QR'ı/barkodu var, ne açar, nerede basılır.
// Etiket yalnız KİMLİKTİR: okutmak yetki vermez, işlem başlatmaz. Görünürlük ve sayılar sunucudan (label_library_summary / label_library_rows).
import { binHref, depoHref, stationHref, scanTarget, binFromScan, depoFromScan } from './stationLink.js';
import { parseScan } from './scan.js';
/** group: SABIT = bir yere sabitlenen etiket; KIMLIK = nesnenin kimlik/pasaport etiketi; EKRAN = kendi ekranından basılır (kütüphane yalnız yol gösterir).
 *  print: 'SERVER' = issue_label (kayıtlı, yeniden baskı yetki + gerekçe), 'LOCAL' = kayıt tutulmayan raf etiketi, null = kendi ekranında. */
export const CATEGORIES = [
    { key: 'MACHINE', group: 'SABIT', title: 'Tezgâh', codes: ['QR', 'Code128', 'NFC'], print: 'SERVER', fixed: true, opens: 'Tezgâh sayfası: arıza bildir, bakım, parça, belgeler' },
    { key: 'ASSET', group: 'SABIT', title: 'Varlık (demirbaş)', codes: ['QR', 'Code128'], print: 'SERVER', fixed: true, opens: 'Varlık pasaportu: zimmet, yer, geçmiş' },
    { key: 'RAF', group: 'SABIT', title: 'Bakım deposu rafı', codes: ['QR'], print: 'LOCAL', fixed: true, opens: 'Bakım deposunda o rafın parçaları' },
    { key: 'DEPO', group: 'SABIT', title: 'Stok rafı', codes: ['QR'], print: 'LOCAL', fixed: true, opens: 'Raf ve Sayım ekranında o raf' },
    { key: 'WO', group: 'KIMLIK', title: 'İş emri', codes: ['QR', 'Code128'], print: 'SERVER', opens: 'İş emri pasaportu' },
    { key: 'LOT', group: 'KIMLIK', title: 'Malzeme / ürün lotu', codes: ['QR', 'Code128'], print: 'SERVER', opens: 'Lot pasaportu (ilk parça onayı yoksa etiket basılmaz)' },
    { key: 'TOOL', group: 'KIMLIK', title: 'Takım', codes: ['QR', 'Code128'], print: 'SERVER', opens: 'Takım pasaportu: yer, ömür, tezgâh' },
    { key: 'HOLD', group: 'KIMLIK', title: 'Kalite bloğu (HOLD)', codes: ['QR', 'Code128'], print: 'SERVER', opens: 'Bloğun kaydı; okutmak bloğu kaldırmaz' },
    { key: 'PO', group: 'KIMLIK', title: 'Satınalma siparişi', codes: ['QR', 'Code128'], print: 'SERVER', opens: 'Satınalma kaydı; okutmak sipariş başlatmaz' },
    { key: 'SHIP', group: 'KIMLIK', title: 'Sevkiyat', codes: ['QR', 'Code128'], print: 'SERVER', opens: 'Sevkiyat pasaportu' },
    { key: 'PERSON', group: 'KIMLIK', title: 'Personel kartı', codes: ['QR', 'Code128'], print: 'SERVER', opens: 'Personel pasaportu (okutanın yetkisine göre; yetkisiz kişi yalnız kendi kartını açar)' },
    { key: 'ITEM', group: 'NESNE', title: 'Serbest nesne', codes: ['QR', 'Code128'], print: 'SERVER', opens: 'Nesne kartı: ad, tür, yer, not, okutma geçmişi' },
    { key: 'PKG', group: 'EKRAN', title: 'Koli / palet', codes: ['QR', 'Code128'], href: '#/paketleme', where: 'Paketleme (koli / palet)', opens: 'Koli içeriği ve sevkiyat kontrolü' },
    { key: 'OP', group: 'EKRAN', title: 'Operasyon / iş kartı', codes: ['QR'], href: '#/is-emirleri', where: 'İş Emirleri › iş kartı (A4/A5 yol kartı)', opens: 'Operasyonun iş kartı' },
    { key: 'ASM', group: 'EKRAN', title: 'Takım montajı', codes: ['QR'], href: '#/takimhane-montaj', where: 'Takımhane › Holder ve Montaj', opens: 'Montaj pasaportu: takım, holder, ön ayar' },
    { key: 'FIXTURE', group: 'EKRAN', title: 'Fikstür', codes: ['QR'], href: '#/fikstur-setup', where: 'CAM › Fikstür ve Setup', opens: 'Fikstür: bakım ve uygunluk geçmişi' },
    { key: 'PRG', group: 'EKRAN', title: 'NC programı', codes: ['QR'], href: '#/cam-kokpiti', where: 'CAM › CAM Hazırlık Kokpiti', opens: 'Program ve revizyonu; yanlış revizyon engellenir' },
    { key: 'TICKET', group: 'EKRAN', title: 'Bakım kaydı', codes: ['QR'], href: '#/bakim?b=kayitlar', where: 'Bakım › Kayıtlar (iş emri kartı)', opens: 'Bakım kaydının pasaportu' },
    { key: 'RFQ', group: 'EKRAN', title: 'Teklif isteği belgesi', codes: ['QR'], href: '#/tedarikci-teklif', where: 'Satınalma › Tedarikçi Teklifleri', opens: 'Teklif isteği; okutmak sipariş başlatmaz' },
    { key: 'PRODUCT', group: 'EKRAN', title: 'Ürün künyesi', codes: ['QR'], href: '#/urun-master', where: 'CAM › Ürün Kartları', opens: 'Ürün ve revizyon pasaportu' },
    { key: 'STATION', group: 'EKRAN', title: 'Eğitim istasyonu', codes: ['QR'], href: '#/ik-yonetim', where: 'İK Yönetimi › istasyonlar', opens: 'İlgili eğitim (Academy); yetki vermez' },
];
export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));
export const GROUPS = [['SABIT', 'Sabit yerler'], ['KIMLIK', 'Kimlik ve pasaport'], ['NESNE', 'Serbest nesneler (matkap, el aleti, dolap …)'], ['EKRAN', 'Kendi ekranından basılanlar']];
/** Sunucu özetiyle birleştir: sunucunun döndürmediği SERVER/LOCAL tür görünmez (görme yetkisi yok); EKRAN türleri her zaman yol gösterir. */
export function mergeSummary(summary) {
    const byType = new Map((summary?.categories ?? []).map((c) => [c.type, c]));
    return CATEGORIES.filter((c) => c.group === 'EKRAN' || byType.has(c.key)).map((c) => ({ ...c, stat: byType.get(c.key) ?? null }));
}
/** Üst kutular: yalnız kaydı tutulan türler sayılır (raf etiketlerinin baskı kaydı yok). */
export function totals(cats) {
    const t = cats.filter((c) => c.stat?.tracked);
    const sum = (k) => t.reduce((a, c) => a + (Number(c.stat[k]) || 0), 0);
    const scans = t.map((c) => c.stat.lastScanAt).filter(Boolean).sort();
    return { total: sum('total'), printed: sum('printed'), never: sum('never'), lastScanAt: scans.length ? scans[scans.length - 1] : null };
}
/** Satırın durumu: kaydı tutulmayan tür → 'UNTRACKED'; geçerli baskı varsa 'PRINTED'; baskı olmuş ama hepsi iptal → 'VOIDED'; hiç yok → 'NEVER'. */
export function rowState(row, tracked) {
    if (!tracked)
        return 'UNTRACKED';
    if (Number(row.live) > 0)
        return 'PRINTED';
    return Number(row.prints) > 0 ? 'VOIDED' : 'NEVER';
}
/** İkinci ve sonraki baskı yeniden baskıdır: LABEL_REPRINT yetkisi + gerekçe ister (sunucu kuralı; iptal edilmiş baskı da sayılır). */
export const needsReprint = (row) => Number(row.prints) > 0;
/** Nesneyi açan bağlantı. Okutma kaydı yazmaz (tezgâh bağlantısı "okut" bilgisi taşımaz). Pasaportu olmayan türde null. */
export function openHref(type, row) {
    if (type === 'MACHINE')
        return stationHref(row.code);
    if (type === 'RAF')
        return binHref(row.code);
    if (type === 'DEPO')
        return depoHref(row.code);
    if (type === 'ITEM')
        return row.code ? itemHref(row.code) : null;
    if (!row.id)
        return null;
    const id = encodeURIComponent(row.id);
    return { PERSON: `#/kart?t=PERSONNEL&id=${id}`, WO: `#/kart?t=WORK_ORDER&id=${id}`, LOT: `#/kart?t=STOCK_LOT&id=${id}`, TOOL: `#/kart?t=TOOL&id=${id}`, SHIP: `#/kart?t=SHIPMENT&id=${id}`, ASSET: `#/varlik?id=${id}` }[type] ?? null;
}
/** Tek etiketin baskı geçmişi / iptal ekranı (mevcut #/etiket). Yalnız kaydı tutulan türde. */
export const historyHref = (type, row) => (row.id ? `#/etiket?tip=${type}&id=${encodeURIComponent(row.id)}&baslik=${encodeURIComponent(`${CATEGORY_BY_KEY[type]?.title ?? type} ${row.code ?? ''}`.trim())}` : null);
/** Kayıt tutulmayan raf etiketi: Bakım Deposu (r51) ve Raf ve Sayım (r59) ekranlarının bastığıyla birebir aynı şablon. */
export function localLabel(type, row) {
    return type === 'RAF' ? { qrPayload: row.payload, labelCode: `RAF-${row.code}`, fields: [['Bakım deposu', `Raf ${row.code}`]], printNo: 1 }
        : { qrPayload: row.payload, labelCode: `DEPO-${row.code}`, logo: false, fields: [['Stok deposu', `Raf ${row.code}`]], printNo: 1 };
}
export const ONLY_TR = { '': 'Hepsi', NEVER: 'Hiç basılmamış', PRINTED: 'Basılmış' };
/** r77: serbest nesnede arşivdekiler de süzülebilir. */
export const onlyOptions = (type) => (type === 'ITEM' ? { ...ONLY_TR, ARCHIVED: 'Arşivdekiler' } : ONLY_TR);
export const LAYOUT_TR = { A4_SHEET: 'A4 yazıcı (99×57 mm, sayfada 10)', THERMAL_62x40: 'Etiket yazıcısı 62×40 mm', DYMO_54x101: 'DYMO LabelWriter 54×101 mm', PTOUCH_24: 'Brother PT-P750W · 24 mm bant', PTOUCH_18: 'Brother PT-P750W · 18 mm bant', PTOUCH_12: 'Brother PT-P750W · 12 mm bant' };
/** r77 · Brother PT-P750W bant profilleri (TZe; 24 mm bantta basılabilir yükseklik ~18 mm). QR kenarı ve etiket boyu mm. 12 mm'de QR çok küçük kalır: varsayılan barkod. */
export const PTOUCH = { PTOUCH_24: { tape: 24, qr: 16, len: 70, bar: 9 }, PTOUCH_18: { tape: 18, qr: 13, len: 62, bar: 8 }, PTOUCH_12: { tape: 12, qr: 8, len: 60, bar: 6 } };
export const isPtouch = (layout) => Object.prototype.hasOwnProperty.call(PTOUCH, layout);
/** Bantta hangi kod: 'QR' ya da 'BARKOD' (Code128, etiket kodu). 12 mm'de varsayılan barkod. */
export const defaultPtouchCode = (layout) => (layout === 'PTOUCH_12' ? 'BARKOD' : 'QR');
/** Yazdırma sayfası: yazıcının kâğıdıyla aynı ölçü (her etiket ayrı sayfa). */
export function pageCss(layout) {
    if (layout === 'A4_SHEET')
        return '@media print{@page{size:A4;margin:4mm}#ll-print-root .ll-sheet{width:201mm}}';
    const one = (w, hh) => `@media print{@page{size:${w}mm ${hh}mm;margin:0}#ll-print-root .ll-sheet{width:${w}mm!important;display:block!important}#ll-print-root .ll-sheet>*{break-after:page;border:none!important}#ll-print-root .ll-sheet>:last-child{break-after:auto}}`;
    if (layout === 'THERMAL_62x40')
        return one(62, 40);
    if (layout === 'DYMO_54x101')
        return one(101, 54);
    if (isPtouch(layout))
        return one(PTOUCH[layout].len, PTOUCH[layout].tape);
    return '';
}
/** Serbest nesne kartı adresi. */
export const itemHref = (code) => `#/nesne-etiketi?kod=${encodeURIComponent(code)}`;
/** Nesne formu: istemci tarafı denetim (sunucu aynısını yine yapar). Hata metni ya da null. */
export function itemError(f) {
    const name = String(f.name ?? '').trim(), cat = String(f.category ?? '').trim();
    if (name.length < 2)
        return 'Nesnenin adını yazın (en az 2 harf).';
    if (cat.length < 2)
        return 'Türünü yazın (ör. El aleti, Ölçüm aleti).';
    if (name.length > 120 || cat.length > 60 || String(f.location ?? '').trim().length > 120 || String(f.note ?? '').trim().length > 500)
        return 'Metin çok uzun (ad 120, tür 60, yer 120, not 500 harf).';
    return null;
}

// ===== r76 erişim ve okutma ayarı (sunucu: label_scan_policy). Ayar yalnız DARALTIR; okutmak yetki vermez. =====
/** Ayarı yapılan türler (sunucu listesiyle aynı sıra). */
export const POLICY_TYPES = ['MACHINE', 'ASSET', 'RAF', 'DEPO', 'WO', 'LOT', 'TOOL', 'HOLD', 'PO', 'SHIP', 'PERSON', 'ITEM'];
/** Okutunca açılan: tezgâhta sayfanın bir bölümü de seçilebilir; diğer türlerde sayfa / yalnız kimlik / açmaz. */
export const scanOpenOptions = (type) => (type === 'MACHINE' ? ['OZET', 'ARIZA', 'IS', 'PARCA', 'KIMLIK', 'YOK'] : ['OZET', 'KIMLIK', 'YOK']);
export function scanOpenTr(type, open) {
    const page = { MACHINE: 'Tezgâh sayfası', ASSET: 'Varlık pasaportu', RAF: 'Bakım deposunda raf', DEPO: 'Raf ve Sayım ekranında raf', WO: 'İş emri pasaportu', LOT: 'Lot pasaportu', TOOL: 'Takım pasaportu', HOLD: 'Kalite bloğu kaydı', PO: 'Satınalma kaydı', SHIP: 'Sevkiyat pasaportu', PERSON: 'Personel pasaportu', ITEM: 'Nesne kartı' }[type] ?? 'Kaydın sayfası';
    return { OZET: page, ARIZA: 'Tezgâh sayfası, arıza bildir formu açık', IS: 'Tezgâh sayfası, sıradaki işler', PARCA: 'Tezgâh sayfası, parça listesi', KIMLIK: 'Yalnız kimlik kartı (işlem yok)', YOK: 'Açmaz ("açma izniniz yok")' }[open] ?? page;
}
/** Türle ilgili KMI yetkileri: yalnız gösterilir; Yetki Yönetimi'nden değişir. */
export const ACTION_TR = {
    MACHINE_HOLD_SET: 'Tezgâhı durdurma', MAINTENANCE_TEST_RELEASE: 'Bakım sonrası test ve teslim', MAINTENANCE_MANAGE: 'Bakım yönetimi', LABEL_REPRINT: 'Etiketi yeniden basma',
    ASSET_MANAGE: 'Demirbaş yönetimi', ASSET_TRANSFER_INITIATE: 'Demirbaş transferi başlatma', WAREHOUSE_RECORD: 'Depo kaydı (giriş, çıkış, sayım)', PRODUCTION_CORRECTION: 'Sayım farkına karar',
    QUALITY_HOLD_OPEN: 'Kalite bloğu açma', QUALITY_HOLD_RELEASE: 'Kalite bloğunu kaldırma', QUALITY_REJECT: 'Ret kararı', TOOL_RECORD: 'Takım kaydı', TOOL_EVENT_REPORT: 'Takım olayı bildirme',
    TOOL_MASTER_CREATE: 'Yeni takım tanımlama', PURCHASE_ORDER_MANAGE: 'Satınalma siparişi yönetimi', SHIPMENT_MANAGE: 'Sevkiyat yönetimi', SHIPPING_READINESS_RECORD: 'Sevke hazırlık kaydı',
};
export const BASE_TR = { YES: 'KMI kuralı: görebilir', NO: 'KMI kuralı: göremez', RECORD: 'KMI kuralı: yalnız görebildiği iş emirlerininki' };
/** Bir rol bu türün etiketini okutunca ne olur (ayar + KMI kuralı birlikte). */
export function scanPreview(type, row) {
    if (row.base === 'NO')
        return 'Okutsa da açılmaz: KMI kuralı gereği bu kaydı göremez.';
    const o = row.scanOpen ?? 'OZET';
    if (o === 'YOK')
        return '"Bu etiketi açma izniniz yok" yazar.';
    if (o === 'KIMLIK')
        return 'Yalnız etiketin türünü ve kodunu görür; işlem yapamaz.';
    return `Açılan: ${scanOpenTr(type, o)}${row.base === 'RECORD' ? ' (yalnız görebildiği kayıtlarda)' : ''}. Sayfadaki işlemler kişinin KMI yetkisine bağlı.`;
}
/** Okutulan içerikten tür ve kod (ayarı olan türler). Ayarı olmayan (bakım kaydı, teklif, bilinmeyen) → null: doğrudan eski yoluna gider. */
export function scanKind(raw) {
    const r = String(raw ?? '').trim();
    const bin = binFromScan(r);
    if (bin)
        return { type: 'RAF', ref: bin };
    const depo = depoFromScan(r);
    if (depo)
        return { type: 'DEPO', ref: depo };
    const p = parseScan(r);
    return p.kind === 'KMI' && POLICY_TYPES.includes(p.type) ? { type: p.type, ref: p.ref } : null;
}
/** Telefon kamerası / NFC ile açılış (?scan=…): ayarı olan türler önce "okut-aç" adımından geçer. Hedef adres ASLA adresten alınmaz, okutulan içerikten yeniden hesaplanır. */
export function scanGate(search) {
    const t = scanTarget(search);
    if (!t)
        return null;
    const q = new URLSearchParams(search ?? '');
    const raw = q.get('scan')?.trim() ?? '';
    if (!scanKind(raw))
        return t;
    return { hash: `#/okut-ac?p=${encodeURIComponent(raw)}${q.get('k') === 'nfc' ? '&k=NFC' : ''}`, search: t.search };
}
/** Okut-aç adımının kararı: { go: adres } ya da { card: 'KIMLIK' | 'YOK' }. Ayar okunamazsa bugünkü sayfa (açılan sayfa kendi yetkisini yine denetler). */
export function gateDecision(raw, via, open) {
    const k = scanKind(raw);
    const dest = scanTarget(`?scan=${encodeURIComponent(raw)}${via === 'NFC' ? '&k=nfc' : ''}`)?.hash ?? '#/tara';
    if (!k)
        return { go: dest };
    if (open === 'KIMLIK' || open === 'YOK')
        return { card: open, kind: k };
    if (k.type === 'MACHINE' && ['ARIZA', 'IS', 'PARCA'].includes(open))
        return { go: `${dest}&ac=${{ ARIZA: 'ariza', IS: 'is', PARCA: 'parca' }[open]}` };
    return { go: dest };
}
