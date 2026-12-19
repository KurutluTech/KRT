// KMI r47 · Excel'den yapıştırılan parça listesi (sekme ya da noktalı virgülle ayrılmış). Başlık satırı varsa sütunlar ada göre, yoksa sabit sıraya göre okunur.
export const PART_COLS = [['part_no', 'Parça no'], ['name', 'Parça adı'], ['group_name', 'Grup'], ['position', 'Konum'], ['brand', 'Marka'], ['qty', 'Adet'], ['note', 'Not']];
export const PARTS_MAX = 2000;
const HEAD = [['part_no', /^(par[cç]a|stok|[uü]r[uü]n)?\s*(no|numaras[ıi]|kodu?)\.?$|^part\s*(no|number)\.?$/], ['name', /^(par[cç]a\s*)?(ad[ıi]|tan[ıi]m[ıi]?)$|^(name|description)$|^a[cç][ıi]klama$/], ['group_name', /^(grup|montaj( grubu)?|b[oö]l[uü]m|group|unit)$/], ['position', /^(konum|yer[ıi]?|poz(isyon)?|position|item)$/], ['brand', /^(marka|[uü]retici|brand|maker)$/], ['qty', /^(adet|miktar|qty|quantity)$/], ['note', /^(notu?|note|remarks?)$/]];
export function parsePartsPaste(text) {
    const lines = String(text ?? '').split(/\r?\n/).filter((l) => l.trim() !== '');
    if (!lines.length)
        return { rows: [], errors: [], header: false };
    const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : '\t';
    const cells = lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"')));
    const keys = cells[0].map((c) => HEAD.find(([, re]) => re.test(c.toLocaleLowerCase('tr-TR')))?.[0] ?? null);
    const header = keys.includes('name') && keys.filter(Boolean).length >= Math.min(2, cells[0].length);
    const map = header ? keys : PART_COLS.map(([k]) => k);
    const rows = [], errors = [];
    cells.slice(header ? 1 : 0).forEach((c, i) => {
        const line = i + (header ? 2 : 1);
        const r = {};
        map.forEach((k, j) => { if (k && c[j])
            r[k] = c[j]; });
        if (!r.name || r.name.length < 2)
            return errors.push(`${line}. satır: parça adı yok`);
        if (r.qty !== undefined && !(Number(r.qty.replace(',', '.')) > 0))
            return errors.push(`${line}. satır: adet sayı değil (${r.qty})`);
        rows.push(r);
    });
    if (rows.length > PARTS_MAX)
        errors.push(`En çok ${PARTS_MAX} satır aktarılabilir; ${rows.length} satır var.`);
    return { rows, errors, header };
}
