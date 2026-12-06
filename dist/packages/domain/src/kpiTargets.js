// KMI 002.12 — Hedef–gerçekleşen, trend, veri zamanı ve BİLİNMİYOR durumu (SAF kural; veri kaynağı: management_kpi_snapshot + mgmt_kpis hedefleri).
// Kural: hedef yoksa hedef UYDURULMAZ ("Hedef tanımlı değil"); değer yoksa 0 gösterilmez ("BİLİNMİYOR"); trend için önceki dönem değeri gerekir.
export const KPI_METRICS = {
    OEE_TOTAL: { label: 'OEE', unit: '%', better: 'UP' },
    ON_TIME_DELIVERY_PCT: { label: 'Zamanında teslimat', unit: '%', better: 'UP' },
    SCRAP_RATE_PCT: { label: 'Hurda oranı', unit: '%', better: 'DOWN' },
    NCR_OPEN_COUNT: { label: 'Açık uygunsuzluk', unit: 'adet', better: 'DOWN' },
    OVERDUE_ORDER_ITEMS: { label: 'Geciken sipariş kalemi', unit: 'kalem', better: 'DOWN' },
};
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : typeof x === 'string' && x.trim() !== '' && Number.isFinite(Number(x)) ? Number(x) : null);
/** cur/prev: management_kpi_snapshot sonucu (metrics.<KEY>.value). targets: mgmt_kpis satırları [{systemMetric,targetValue,active}]. */
export function buildKpiTiles({ cur, prev, targets, nowMs, staleMin = 180 }) {
    const genAt = cur?.generatedAt ? Date.parse(cur.generatedAt) : NaN;
    const ageMin = Number.isFinite(genAt) ? Math.max(0, Math.floor((nowMs - genAt) / 60000)) : null;
    const tmap = new Map();
    for (const t of targets ?? [])
        if (t && t.active !== false && t.systemMetric && num(t.targetValue) !== null)
            tmap.set(t.systemMetric, num(t.targetValue));
    return Object.entries(KPI_METRICS).map(([id, m]) => {
        const actual = num(cur?.metrics?.[id]?.value);
        const before = num(prev?.metrics?.[id]?.value);
        const target = tmap.has(id) ? tmap.get(id) : null;
        let trend = 'UNKNOWN';
        if (actual !== null && before !== null) {
            const d = actual - before;
            trend = Math.abs(d) < 1e-9 ? 'FLAT' : d > 0 ? 'UP' : 'DOWN';
        }
        let status = 'UNKNOWN';
        if (actual !== null)
            status = target === null ? 'NO_TARGET' : (m.better === 'UP' ? actual >= target : actual <= target) ? 'ON_TARGET' : 'OFF_TARGET';
        const trendGood = trend === 'FLAT' || trend === 'UNKNOWN' ? null : (trend === m.better);
        return { id, label: m.label, unit: m.unit, actual, target, gap: actual !== null && target !== null ? Math.round((actual - target) * 100) / 100 : null, status, trend, trendGood, dataAgeMin: ageMin, stale: ageMin === null || ageMin > staleMin };
    });
}
