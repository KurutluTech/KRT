// KMI r71, r78, r79 · Veri Kapısı dosya okuma ve sütun eşleme. Dosya tarayıcıda açılır; sunucuya yalnız eşlenen sütunlar gider.
import { openXlsx, sha256Hex } from './xlsxReader.js';
import { fold } from './screens/AliasesScreen.js';
import { parseDateStrict, parseLocaleNumber } from '../../../packages/domain/src/costImport.js';
export const MAX_ROWS = 2000, MAX_BYTES = 20_000_000;
/** [alan, görünen ad, zorunlu mu, dosyada geçen başlıklar] */
export const FIELDS = {
    CUSTOMER: [['code', 'Müşteri kodu', true, ['musterikodu', 'musterino', 'carikod', 'carikodu', 'kod', 'kodu', 'customercode', 'code']], ['name', 'Müşteri adı', true, ['musteriadi', 'musteri', 'cariadi', 'cariunvan', 'unvan', 'unvani', 'firma', 'firmaadi', 'ad', 'adi', 'customer', 'customername', 'name']], ['country', 'Ülke', false, ['ulke', 'ulkekodu', 'country']]],
    SUPPLIER: [['name', 'Tedarikçi adı', true, ['tedarikciadi', 'tedarikci', 'cariadi', 'cariunvan', 'unvan', 'unvani', 'firma', 'firmaadi', 'ad', 'adi', 'supplier', 'suppliername', 'name']], ['contact_info', 'İletişim', false, ['iletisim', 'iletisimbilgisi', 'telefon', 'tel', 'eposta', 'email', 'contact']]],
    // r78: ürün ve personel. Bu alanların dışındaki sütun (maliyet, ücret, TC kimlik no …) sunucuya gitmez.
    PRODUCT: [['code', 'Ürün kodu', true, ['urunkodu', 'urunno', 'stokkodu', 'parcakodu', 'parcano', 'kod', 'kodu', 'productcode', 'partno', 'partnumber', 'code']], ['name', 'Ürün adı', true, ['urunadi', 'urun', 'stokadi', 'parcaadi', 'ad', 'adi', 'tanim', 'productname', 'description', 'name']], ['customer', 'Müşteri', false, ['musteri', 'musteriadi', 'musterikodu', 'firma', 'customer']], ['customer_part_no', 'Müşteri parça no', false, ['musteriparcano', 'musteriparcanumarasi', 'musteriurunkodu', 'customerpartno', 'customerpartnumber']], ['material', 'Malzeme', false, ['malzeme', 'hammadde', 'malzemecinsi', 'material']]],
    PERSONNEL: [['employee_no', 'Sicil no', false, ['sicilno', 'sicil', 'sicilnumarasi', 'personelno', 'employeeno']], ['name', 'Ad soyad', true, ['adsoyad', 'adisoyadi', 'adivesoyadi', 'personel', 'personeladi', 'isim', 'name', 'fullname', 'ad', 'adi']], ['surname', 'Soyad (ayrı sütundaysa)', false, ['soyad', 'soyadi', 'surname', 'lastname']], ['department', 'Bölüm', true, ['bolum', 'bolumu', 'departman', 'birim', 'department']], ['role', 'Görev', true, ['gorev', 'gorevi', 'rol', 'unvan', 'unvani', 'pozisyon', 'role']]],
    // r79: gider. "KDV dahil" başlığı bilerek tanınmaz; tutar KDV hariç yazılır.
    EXPENSE: [['category', 'Gider türü', true, ['giderturu', 'giderkategorisi', 'giderkodu', 'gidertipi', 'kategori', 'kategorikodu', 'category']], ['amount', 'Tutar (KDV hariç)', true, ['kdvharictutar', 'tutarkdvharic', 'nettutar', 'tutar', 'tutari', 'bedel', 'amount']], ['currency', 'Para birimi', true, ['parabirimi', 'para', 'doviz', 'dovizcinsi', 'currency']], ['period_start', 'Dönem başı', true, ['donembasi', 'donembaslangici', 'baslangic', 'baslangictarihi', 'hizmetdonemibasi', 'periodstart']], ['period_end', 'Dönem sonu', true, ['donemsonu', 'donembitisi', 'bitis', 'bitistarihi', 'hizmetdonemisonu', 'periodend']], ['document_ref', 'Belge no', false, ['belgeno', 'faturano', 'belge', 'fisno', 'evrakno', 'documentref']], ['cost_center', 'Maliyet merkezi', false, ['maliyetmerkezi', 'masrafmerkezi', 'costcenter']], ['description', 'Açıklama', false, ['aciklama', 'description']]],
};
/** Tutar ve tarih: dosyadaki yazılış (…_text) hep gider, çözülen değer yalnız kesinse eklenir. Excel tarihi gün sayısı olarak saklar; 1904 takvimli dosyada başlangıç 1462 gün sonradır. */
const money = (v, locale) => { const n = typeof v === 'number' ? v : parseLocaleNumber(String(v), locale); if (n === null || !Number.isFinite(n)) return null; const r = Math.round(n * 100) / 100; return Math.abs(n - r) < 1e-6 ? r.toFixed(2) : String(n); };
const day = (v, date1904) => { if (typeof v !== 'number') return parseDateStrict(String(v)); const n = Math.floor(v) + (date1904 ? 1462 : 0); return n >= 36526 && n <= 73050 ? new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().slice(0, 10) : null; };
function expenseRaw(raw, src, opts) {
    for (const [k, fn] of [['amount', (v) => money(v, opts.locale ?? 'TR')], ['period_start', (v) => day(v, opts.date1904)], ['period_end', (v) => day(v, opts.date1904)]]) { if (raw[k] === undefined) continue; raw[`${k}_text`] = raw[k]; const v = fn(src(k)); if (v === null) delete raw[k]; else raw[k] = v; }
}
/** Sunucudan satır değerleri camelCase gelebilir. */
export const valueOf = (vals, key) => vals[key] ?? vals[key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())];
const cell = (v) => (v === null || v === undefined ? '' : String(v));
/** Ayraç ilk dolu satırdan bulunur; tırnak içindeki ayraç ve satır sonu korunur. Satır numarası dosyadaki kayıt sırasıdır. */
export function parseCsv(text) {
    const t = text.replace(/^\uFEFF/, ''), first = t.split(/\r?\n/).find((x) => x.trim()) ?? '', n = (c) => first.split(c).length, sep = [';', '\t', ','].reduce((a, c) => (n(c) > n(a) ? c : a), ';');
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < t.length; i++) {
        const c = t[i];
        if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
        else if (c === '"' && cur === '') q = true;
        else if (c === sep) { row.push(cur); cur = ''; }
        else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
        else cur += c;
    }
    if (q) throw new Error('GATE_CSV_BROKEN');
    if (cur !== '' || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
    return rows;
}
export async function readGateFile(file) {
    const ext = (/\.([a-z0-9]+)$/i.exec(file.name)?.[1] ?? '').toLowerCase();
    if (!['xlsx', 'csv'].includes(ext)) throw new Error('GATE_FILE_TYPE');
    if (file.size > MAX_BYTES) throw new Error('GATE_FILE_TOO_BIG');
    const buf = await file.arrayBuffer(), sha256 = await sha256Hex(buf);
    if (ext === 'xlsx') { const x = await openXlsx(buf); if (!x.sheetNames.length) throw new Error('GATE_NO_ROWS'); return { fileName: file.name, sha256, sheetNames: x.sheetNames, date1904: x.date1904, sheet: (n) => x.readSheet(n) }; }
    let text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { text = new TextDecoder('windows-1254').decode(buf); }
    const rows = parseCsv(text); return { fileName: file.name, sha256, sheetNames: ['CSV'], sheet: async () => rows };
}
export function guessMapping(kind, header) {
    const used = new Set(), map = {}, cols = Array.from(header, (c) => fold(c));
    for (const [key, , , names] of FIELDS[kind]) { const at = names.map((n) => cols.findIndex((c, i) => !used.has(i) && c === n)).find((i) => i >= 0); if (at !== undefined) { map[key] = at; used.add(at); } }
    return map;
}
/** Başlık satırı: ilk 20 satırda en çok tanınan başlığı taşıyan; hiçbiri tanınmazsa ilk dolu satır. */
export function guessHeader(kind, rows) {
    const all = FIELDS[kind].flatMap((f) => f[3]); let best = -1, score = 0;
    rows.slice(0, 20).forEach((r, i) => { const n = Array.from(r).filter((c) => all.includes(fold(c))).length; if (n > score) { score = n; best = i; } });
    return best >= 0 ? best : Math.max(0, rows.findIndex((r) => Array.from(r).some((c) => cell(c).trim())));
}
export function buildRows(kind, rows, header, map, opts = {}) {
    const keys = FIELDS[kind].map((f) => f[0]).filter((k) => Number.isInteger(map[k])), out = [];
    for (let i = header + 1; i < rows.length; i++) { const raw = {}; for (const k of keys) { const v = cell(rows[i]?.[map[k]]); if (v !== '') raw[k] = v; } if (raw.surname !== undefined) { raw.name = [raw.name, raw.surname].filter(Boolean).join(' '); delete raw.surname; } if (kind === 'EXPENSE') expenseRaw(raw, (k) => rows[i][map[k]], opts); if (Object.values(raw).some((v) => v.trim())) out.push({ row_no: i + 1, raw }); }
    return out;
}
