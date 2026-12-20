// KMI r61 · Teslimat takibi. Okuma ve yazma yalnız kmi_next RPC'leriyle; yetki ve denetim kaydı sunucuda.
export function createDeliveryTrackApi(client, session) {
    const rpc = (f, a = {}) => client.rpc(f, a, session);
    return {
        overview: () => rpc('delivery_obligations'),
        notice: (item, x, requestId) => rpc('delivery_notice_add', { p_item: item, p_kind: x.kind, p_channel: x.channel, p_told_date: x.toldDate || null, p_note: x.note, p_client_request_id: requestId }),
        archive: (ship) => rpc('shipment_archive', { p_ship: ship }),
        issue: (ship) => rpc('packing_list_issue', { p_ship: ship }),
        print: (list, purpose, note, requestId) => rpc('packing_list_print', { p_list: list, p_purpose: purpose, p_note: note || null, p_client_request_id: requestId }),
    };
}
