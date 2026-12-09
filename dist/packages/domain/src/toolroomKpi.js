// KMI-023.06 — Takımhane operasyon panosu: SAF özet. Plan tarihi/ömür verisi olmayan için gecikme/uyarı UYDURULMAZ.
/** queue: prepQueue() çıktısı; tools: [{lifeMinutesRated, lifeMinutesUsed, location}] ; lifeOf: toolLife fonksiyonu. */
export function toolroomKpi(queue = [], tools = [], lifeOf) {
    const by = { HAZIR: 0, NORMAL: 0, YUKSEK: 0, KRITIK: 0, PLAN_TARIHI_YOK: 0 };
    for (const q of queue) by[q.level] = (by[q.level] ?? 0) + 1;
    const open = queue.length - by.HAZIR;
    const waits = queue.filter((q) => q.waitDays != null).map((q) => q.waitDays);
    const active = tools.filter((t) => t.location !== 'SCRAP');
    const lifes = active.map((t) => lifeOf(t).state);
    return {
        operations: queue.length, ready: by.HAZIR, open, byLevel: by,
        readyShare: queue.length ? Math.round((by.HAZIR / queue.length) * 100) : null,
        missingTotal: queue.reduce((s, q) => s + Number(q.missingTotal ?? 0), 0),
        presetOut: queue.reduce((s, q) => s + Number(q.presetOut ?? 0), 0),
        oldestWaitDays: waits.length ? Math.max(...waits) : null,
        noPlanDate: by.PLAN_TARIHI_YOK,
        toolsExpired: lifes.filter((s) => s === 'EXPIRED').length, toolsSoon: lifes.filter((s) => s === 'SOON').length, toolsUndefined: lifes.filter((s) => s === 'UNDEFINED').length,
    };
}
