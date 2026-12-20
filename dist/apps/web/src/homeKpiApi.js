// KMI 002.12 — yönetim ana sayfası: hedef–gerçekleşen/trend verisi. Yalnız okur; yetkiyi sunucu (_mgmt_guard MANAGEMENT_VIEW + RLS) verir.
import { buildKpiTiles } from '../../../packages/domain/src/kpiTargets.js';
const iso = (d) => new Date(d).toISOString().slice(0, 10);
export async function loadKpiTiles(client, session, nowMs = Date.now()) {
    const day = 86_400_000, to = iso(nowMs), from = iso(nowMs - 29 * day), pto = iso(nowMs - 30 * day), pfrom = iso(nowMs - 59 * day);
    const [cur, prev, targets, dict] = await Promise.all([
        client.rpc('management_kpi_snapshot', { p_from: from, p_to: to }, session),
        client.rpc('management_kpi_snapshot', { p_from: pfrom, p_to: pto }, session).catch(() => null),
        client.select('mgmt_kpis', { columns: 'system_metric,target_value,active', filters: { active: 'eq.true' }, limit: 100 }, session).catch(() => []),
        Promise.resolve().then(() => client.rpc('kpi_dictionary', {}, session)).catch(() => null),
    ]);
    // KMI-080.V6-01: pano yalnız tanımlı göstergeden beslenir. Sözlük okunamadıysa kart durur ama bunu yazar.
    const defs = Array.isArray(dict?.items) ? new Map(dict.items.filter((d) => d.systemMetric).map((d) => [d.systemMetric, d])) : null;
    const tiles = buildKpiTiles({ cur, prev, targets, nowMs }).filter((t) => !defs || defs.has(t.id)).map((t) => ({ ...t, def: defs?.get(t.id) ?? null }));
    return { from, to, tiles, now: dict?.now ?? null, defsRead: defs !== null };
}
