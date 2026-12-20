// KMI r60 · Üretime çıkış. Okuma wip_overview; yazma mevcut hareket fonksiyonları (record_material_movement, wo_reserve_materials).
export function createWipApi(client, session) {
    const rpc = (f, a = {}) => client.rpc(f, a, session);
    return {
        overview: () => rpc('wip_overview'),
        move: (wo, lot, kind, qty, requestId) => rpc('record_material_movement', { p_work_order_id: wo, p_stock_lot_id: lot, p_kind: kind, p_qty: qty, p_client_request_id: requestId }),
        autoReserve: (wo) => rpc('wo_reserve_materials', { p_wo: wo }),
    };
}
