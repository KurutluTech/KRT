// KMI r76 · QR / Barkod Kütüphanesi — sunucu çağrıları. Liste yalnız okur; baskı mevcut issue_label ile (kayıt, yeniden baskı yetkisi, gerekçe aynen).
import { createLabelApi } from './labelApi.js';
export function createLabelLibraryApi(client, session) {
    const label = createLabelApi(client, session);
    return {
        summary: () => client.rpc('label_library_summary', {}, session),
        rows: (type, q, only, limit) => client.rpc('label_library_rows', { p_type: type, p_q: q || null, p_only: only || null, p_limit: limit ?? 300 }, session),
        issue: (type, id, layout, reason, requestId) => label.issue(type, id, layout, reason, requestId),
        policy: (type) => client.rpc('label_policy_get', { p_type: type }, session),
        savePolicy: (type, rows) => client.rpc('label_policy_save', { p_type: type, p_rows: rows.map((r) => ({ role: r.role, can_view: !!r.canView, can_print: !!r.canPrint, can_manage: !!r.canManage, scan_open: r.scanOpen })) }, session),
        scanOpen: (type) => client.rpc('label_scan_open', { p_type: type }, session),
        // okut-aç kartında (yalnız kimlik / açmaz) okutma yine kayda geçer; kaydı sunucu çözer, görünmeyeni "yok" sayar
        recordScan: (raw, type, ref, source, requestId) => client.rpc('record_scan', { p_raw: raw, p_scan_type: type, p_scan_ref: ref, p_source: source, p_client_request_id: requestId }, session),
    };
}
