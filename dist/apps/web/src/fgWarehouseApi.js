// KMI-060 Bitmiş Ürün Deposu API. Okuma: fg_warehouse_overview (r38). Yazma: yalnız mevcut RPC'ler (sunucu yetki + kapı + audit).
export function createFgWarehouseApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    return {
        overview: () => rpc('fg_warehouse_overview', {}),
        release: (lotId, reason) => rpc('transition_stock_lot', { p_stock_lot_id: lotId, p_to_state: 'AVAILABLE', p_reason: reason }),
        hold: (lotId, reason) => rpc('transition_stock_lot', { p_stock_lot_id: lotId, p_to_state: 'HOLD', p_reason: reason }),
        createShipment: (lotId) => rpc('create_shipment', { p_stock_lot_id: lotId }),
    };
}
