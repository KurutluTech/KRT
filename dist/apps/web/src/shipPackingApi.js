// r40 Paketleme istasyonu (koli / palet) API. Okuma: ship_packing_overview. Yazma: ship_package_* (SHIPMENT_MANAGE + audit, sunucuda).
export function createShipPackingApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    return {
        overview: (shipId) => rpc('ship_packing_overview', { p_ship: shipId ?? null }),
        create: (shipId, kind, parentId, requestId) => rpc('ship_package_create', { p_ship: shipId, p_kind: kind, p_parent: parentId ?? null, p_client_request_id: requestId ?? null }),
        move: (pkgId, parentId) => rpc('ship_package_move', { p_pkg: pkgId, p_parent: parentId ?? null }),
        put: (pkgId, lotId, qty) => rpc('ship_package_put', { p_pkg: pkgId, p_lot: lotId, p_qty: qty }),
        take: (pkgId, lotId, qty) => rpc('ship_package_take', { p_pkg: pkgId, p_lot: lotId, p_qty: qty ?? null }),
        weigh: (pkgId, grossKg, dims) => rpc('ship_package_weigh', { p_pkg: pkgId, p_gross_kg: grossKg, p_dims_cm: dims ?? null }),
        remove: (pkgId) => rpc('ship_package_delete', { p_pkg: pkgId }),
        print: (pkgId, reason, requestId) => rpc('ship_package_print', { p_pkg: pkgId, p_reason: reason ?? null, p_client_request_id: requestId ?? null }),
        scan: (shipId, code, requestId) => rpc('ship_package_scan', { p_ship: shipId, p_code: code, p_client_request_id: requestId ?? null }),
    };
}
