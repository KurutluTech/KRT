// KMI-060 Bitmiş Ürün Deposu — saf mantık (ekran ve testler bunu kullanır). Karar sunucudadır (fg_lot_gap / ab_fg_release_gate);
// bu modül yalnız sunucunun verdiği nedeni Türkçeleştirir ve ekranda hangi düğmenin görüneceğini söyler.
export const FG_STATE_TR = { FG: 'Mamul (kalite bekliyor olabilir)', AVAILABLE: 'Sevke hazır', RESERVED: 'Ayrıldı', STAGED: 'Sevk alanında', HOLD: 'Bekletmede (HOLD)' };
export const FG_GAP_TR = {
    LOT_ON_HOLD: 'Lot bekletmede (HOLD) — sevke uygun değil.',
    QUALITY_HOLD_OPEN: 'İş emrinde açık kalite HOLD var — Kalite Masası\'ndan kapatılmadan sevk edilemez.',
    FINAL_QUALITY_REQUIRED: 'Final Quality onayı yok — Kalite Masası\'ndan final kalite kararı gerekir.',
    FINAL_PRODUCTION_RELEASE_REQUIRED: 'İş emri tamamlanmadı (Final Production Release yok).',
    LOT_IN_WIP: 'Lot henüz üretimde (WIP).',
};
export const gapText = (g) => (g ? FG_GAP_TR[g] ?? `Engel: ${g}` : null);
/** r57: sunucunun bildirdiği ilk parça eksiği. null = etiket basılabilir. */
export const labelGapText = (g) => (!g ? null : g === 'iş emri' ? 'Etiket basılamaz: iş emrinin ilk parça onayı yok.' : `Etiket basılamaz: ilk parça onayı bekleyen ${g}.`);
/** Ekranda gösterilecek işlemler. Sunucu yine her işlemi ayrıca denetler. */
export function lotActions(lot) {
    const a = [];
    if (lot.isPilot)
        return a;
    if (lot.state === 'FG' && !lot.gap)
        a.push('RELEASE');                 // FG -> AVAILABLE (sevke hazır)
    if (['FG', 'AVAILABLE', 'RESERVED'].includes(lot.state) && !lot.shipmentId)
        a.push('HOLD');                    // bekletmeye al (gerekçeli)
    if (['AVAILABLE', 'RESERVED', 'STAGED'].includes(lot.state) && !lot.gap && !lot.shipmentId)
        a.push('SHIPMENT');                // sevkiyat taslağı aç (create_shipment)
    if (!lot.labelCode && !lot.labelGap)
        a.push('LABEL');                   // lot etiketi; ilk parça onayı eksikse (labelGap) düğme yok, neden yazılır (r57)
    return a;
}
/** Üst özet: tüm (pilot olmayan) sipariş kalemlerinin toplamı. Sunucu değerleri toplanır; yeniden hesaplanmaz. */
export function fgTotals(items) {
    const s = (k) => (items ?? []).reduce((t, i) => t + (Number(i[k]) || 0), 0);
    return { shippable: s('qtyShippable'), labelled: s('qtyShippableLabelled'), inShipment: s('qtyInShipment'), blocked: s('qtyBlocked'), obligation: s('remainingObligation') };
}
/** Kalan yükümlülüğe göre sevke uygun adedin yeterli olup olmadığı (bilgi amaçlı). */
export function coverText(item) {
    const need = Number(item.remainingObligation) || 0, ok = Number(item.qtyShippable) || 0;
    if (need <= 0)
        return 'Kalan sevk yükümlülüğü yok.';
    if (ok >= need)
        return `Kalan ${need} adedin tamamı için sevke uygun mamul var.`;
    return `Kalan ${need} adet; sevke uygun ${ok} — ${need - ok} adet eksik.`;
}
