// KMI-024.05 — STOK (nerede, kaç adet) ile KULLANIM (ömür dk) ayrı hesaplanır. Ömrü tanımsız takım için kalan süre UYDURULMAZ.
export const LOCATIONS = ['CABINET', 'MOUNTED', 'ISSUED', 'SCRAP'];
/** tools: [{toolType, location, lifeMinutesUsed, lifeMinutesRated}] → takım tipine göre stok adedi + kullanım toplamı. SCRAP stoğa dahil değil, ayrı sayılır. */
export function toolStockUsage(tools = []) {
    const m = new Map();
    for (const t of tools) {
        const key = (t.toolType ?? '').trim() || '(tip yok)';
        const r = m.get(key) ?? { toolType: key, cabinet: 0, mounted: 0, issued: 0, scrap: 0, inStock: 0, usedMin: 0, ratedMin: 0, undefinedLife: 0, exhausted: 0 };
        const loc = t.location;
        if (loc === 'CABINET') r.cabinet++;
        else if (loc === 'MOUNTED') r.mounted++;
        else if (loc === 'ISSUED') r.issued++;
        else if (loc === 'SCRAP') r.scrap++;
        if (loc !== 'SCRAP') {
            r.inStock++;
            const rated = Number(t.lifeMinutesRated), used = Number(t.lifeMinutesUsed ?? 0);
            if (!(rated > 0)) r.undefinedLife++;
            else { r.ratedMin += rated; r.usedMin += Math.min(used, rated); if (used >= rated) r.exhausted++; }
        }
        m.set(key, r);
    }
    return [...m.values()].map((r) => ({ ...r, remainingMin: r.ratedMin - r.usedMin })).sort((a, b) => a.toolType.localeCompare(b.toolType, 'tr'));
}
