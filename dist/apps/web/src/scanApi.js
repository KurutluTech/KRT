export function createScanApi(client, session) {
    return {
        state: (type, id) => client.rpc('label_scan_state', { p_entity_type: type, p_entity_id: id }, session),
        recent: (all) => client.rpc('scan_recent', { p_all: all, p_limit: 20 }, session),
        async operation(raw, source, clientRequestId) {
            return client.rpc('operation_scan', { p_input: raw, p_work_order: null, p_source: source, p_client_request_id: clientRequestId }, session);
        },
        async record(raw, type, ref, source, clientRequestId) {
            return client.rpc('record_scan', { p_raw: raw, p_scan_type: type, p_scan_ref: ref, p_source: source, p_client_request_id: clientRequestId }, session);
        },
    };
}
