// KMI r60 · 059 üretime çıkış ve ara stok (saf hesap). Adetler sunucudan gelir (wip_overview); hareket kuralı record_material_movement'tadır.
export const WO_TR = { PLANNED: 'Planlandı', MACHINE_ASSIGNED: 'Makine atandı', IN_PROGRESS: 'Üretimde', FIRST_PIECE_PENDING: 'İlk parça bekliyor', FIRST_PIECE_APPROVED: 'İlk parça onaylı', PRODUCTION_DONE: 'Üretim bitti', COMPLETED: 'Tamamlandı', ON_HOLD: 'Beklemede (HOLD)', CANCELLED: 'İptal' };
export const woNo = (id) => String(id).slice(0, 8).toUpperCase();
/** Ara stok adedi. İlk operasyonun bekleyeni henüz başlamamış iştir, ara stok sayılmaz. */
export function wipOf(ops) {
    const t = { waiting: 0, unreleased: 0, moving: 0, rework: 0 };
    for (const o of ops) {
        t.waiting += o.first ? 0 : Number(o.waiting);
        t.unreleased += Number(o.unreleased);
        t.moving += Number(o.moving);
        t.rework += Number(o.rework);
    }
    return { ...t, total: t.waiting + t.unreleased + t.moving + t.rework };
}
/** Tüketim yazılmışsa standarttan sapma; yazılmamışsa ya da reçetede yoksa null (sıfır gösterilmez). */
export const usageGap = (m) => (m.standard == null || !(Number(m.consumed) > 0) ? null : Math.round((Number(m.consumed) - Number(m.standard)) * 1000) / 1000);
/** Lot için yapılabilecek hareketler. Kullanılabilir durumda olmayan lot üretime çıkarılamaz. */
export function lotMoves(held, closed) {
    const r = Number(held.reserved), i = Number(held.issued), out = [];
    if (r > 0 && held.state === 'AVAILABLE' && !closed)
        out.push({ kind: 'ISSUE', max: r });
    if (r > 0)
        out.push({ kind: 'UNRESERVE', max: r });
    if (i > 0)
        out.push({ kind: 'CONSUME', max: i }, { kind: 'RETURN', max: i });
    return out;
}
export const hasShortage = (w) => !w.closed && w.materials.some((m) => Number(m.shortage) > 0);
export const inProduction = (w) => w.held.some((x) => Number(x.issued) > 0);
