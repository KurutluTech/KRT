// KMI r32 — TEK kanonik fiziksel takım durumu metni. Takımhane, Takım Pasaportu, Makine Pasaportu, İş Emri ve galeri AYNI etiketi/konumu bu dosyadan alır.
export const TOOL_LOC_TR = { CABINET: 'Dolapta', MOUNTED: 'Makinede', ISSUED: 'Personelde', SCRAP: 'Hurda' };
export const TOOL_LOC_TONE = { CABINET: 'ok', MOUNTED: 'info', ISSUED: 'warn', SCRAP: 'bad' };
/** row: tool_state_v (camelCase) ya da tools satırı. Bilinmeyen bilgi UYDURULMAZ ("belirtilmedi"). */
export function toolWhere(row) {
    const loc = row?.location;
    const label = TOOL_LOC_TR[loc] ?? String(loc ?? 'Bilinmiyor');
    let where;
    if (loc === 'MOUNTED') where = `${row.machineCode ?? 'makine?'} · ${row.magazinePot ? `pot ${row.magazinePot}` : 'pot girilmedi'}`;
    else if (loc === 'ISSUED') where = row.personnelName ?? 'personel?';
    else if (loc === 'CABINET') where = row.cabinetCode ? `dolap ${row.cabinetCode}` : 'dolap belirtilmedi';
    else if (loc === 'SCRAP') where = 'hurda';
    else where = '—';
    return { loc, label, where, tone: TOOL_LOC_TONE[loc] ?? '', text: `${label} · ${where}` };
}
