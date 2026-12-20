// KMI r71 · Veri Kapısı sunucu çağrıları (m_r71_01).
export function createDataGateApi(client, session) {
    const rpc = (f, a = {}) => client.rpc(f, a, session);
    return {
        center: (batch) => rpc('data_gate_center', { p_batch: batch ?? null }),
        stage: (o) => rpc('data_gate_stage', { p_kind: o.kind, p_file_name: o.fileName, p_sha256: o.sha256, p_sheet: o.sheet, p_mapping: o.mapping, p_rows: o.rows }),
        decide: (batch, rows, action, note) => rpc('data_gate_decide', { p_batch: batch, p_rows: rows, p_action: action, p_note: note }),
        undo: (row, reason) => rpc('data_gate_undo', { p_row: row, p_reason: reason }),
        withdraw: (batch, reason) => rpc('data_gate_withdraw', { p_batch: batch, p_reason: reason }),
    };
}
