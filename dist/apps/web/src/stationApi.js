import { createMaintenanceApi } from './maintenanceApi.js';
import { createDocumentsApi } from './documentsApi.js';
import { createScanApi } from './scanApi.js';
/** Tezgâh sayfası: tek okuma (machine_station) + mevcut kanonik bakım fonksiyonları. Yetkiyi her çağrıda sunucu verir. */
export function createStationApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    const m = createMaintenanceApi(client, session), d = createDocumentsApi(client, session), s = createScanApi(client, session);
    return {
        ...photoApi(client, session),
        ...noteApi(client, session),
        ...ticketApi(client, session),
        ...jobApi(client, session),
        ...spareApi(client, session),
        ...timelineApi(client, session),
        station: (code) => rpc('machine_station', { p_code: code }),
        logScan: (code, source) => s.record(`KMI:MACHINE:${code}`, 'MACHINE', code, source, `ui-tez-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`),
        runningFault: (machineId, reason, severity, waiting) => rpc('report_machine_running_fault', { p_machine: machineId, p_reason: reason, p_severity: severity, p_waiting: waiting }),
        runningSet: (ticketId, waiting) => rpc('maintenance_running_set', { p_ticket: ticketId, p_waiting: waiting }),
        runningStop: (ticketId, reason) => rpc('maintenance_running_stop', { p_ticket: ticketId, p_reason: reason }),
        reportFault: (machineId, reason, severity) => rpc('report_machine_fault', { p_machine_id: machineId, p_reason: reason, p_severity: severity }),
        transitionTicket: m.transitionTicket, recordTestResult: m.recordTestResult, returnToService: m.returnToService, planDone: m.planDone, planHistory: m.planHistory, planPhoto: m.planPhoto, coolantStatus: m.coolantStatus, coolantLimits: m.coolantLimits,
        coolantAdd: (machineId, v) => rpc('machine_coolant_add', { p_machine: machineId, p_brix: v.brix, p_ph: v.ph, p_refill_liters: v.refill, p_note: v.note }),
        coolantVoid: (id, reason) => rpc('machine_coolant_void', { p_id: id, p_reason: reason }),
        parts: (machineId, query, limit = 50) => rpc('machine_parts_list', { p_machine: machineId, p_query: query || null, p_limit: limit }),
        partSave: (id, machineId, p) => rpc('machine_part_save', { p_id: id, p_machine: machineId, p }),
        partsImport: (machineId, rows) => rpc('machine_parts_import', { p_machine: machineId, p_rows: rows }),
        documents: async (machineId) => ((await d.entityDocuments('MACHINE', machineId)).documents ?? []).filter((x) => x.status === 'ACTIVE' && x.docType !== 'ASSET_PHOTO' && x.versions?.length),
        documentContent: d.content,
    };
}
/** Arıza hafızası (r49): çözüm notu + eski çözümler. */
export function noteApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    return {
        note: (ticketId) => rpc('maintenance_note_get', { p_ticket: ticketId }),
        noteSave: (ticketId, version, p) => rpc('maintenance_note_save', { p_ticket: ticketId, p_version: version, p }),
        memory: (machineId, query, exclude) => rpc('fault_memory', { p_machine: machineId, p_query: query, p_exclude: exclude }),
    };
}
/** Tezgâhın sıradaki işleri (r55). machineId null: bütün tezgâhlar. Kim değiştirebilir: sunucu denetler. */
export function jobApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    return {
        jobs: (machineId) => rpc('machine_job_list', { p_machine: machineId }),
        jobSave: (id, machineId, version, p, request) => rpc('machine_job_save', { p_id: id, p_machine: machineId, p_version: version, p, p_request: request }),
        jobClose: (id, version, status, note) => rpc('machine_job_close', { p_id: id, p_version: version, p_status: status, p_note: note }),
    };
}
/** Bakım iş emri kartı (r54). Atama ve dış iş yetkisini sunucu denetler (r66: MAINTENANCE_MANAGE ya da PUANTAJ_MANAGE). */
export function ticketApi(client, session) {
    return {
        outside: (ticketId) => client.rpc('maintenance_outside_list', { p_ticket: ticketId }, session),
        outsideSave: (id, version, p, request) => client.rpc('maintenance_outside_save', { p_id: id, p_version: version, p, p_request: request }, session),
        outsideClose: (id, version, status, result) => client.rpc('maintenance_outside_close', { p_id: id, p_version: version, p_status: status, p_result: result }, session),
        ticketSheet: (ticketId) => client.rpc('maintenance_ticket_sheet', { p_ticket: ticketId }, session),
        assignTicket: (ticketId, personnelId) => client.rpc('hr_maint_ticket_assign', { p_ticket: ticketId, p_personnel: personnelId, p_reason: 'Bakım ekranından atama' }, session),
        // r75 · FR 05.02 arıza formu
        faultForm: (ticketId) => client.rpc('maintenance_fault_form_get', { p_ticket: ticketId }, session),
        faultFormSave: (ticketId, version, p) => client.rpc('maintenance_fault_form_save', { p_ticket: ticketId, p_version: version, p }, session),
        faultFormApprove: (ticketId, version) => client.rpc('maintenance_fault_form_approve', { p_ticket: ticketId, p_version: version }, session),
        faultFormPrint: (ticketId, formNo, base64) => client.rpc('maintenance_fault_form_print', { p_ticket: ticketId, p_form_no: formNo, p_content_base64: base64 }, session),
        faultFormContent: (versionId) => client.rpc('maintenance_fault_form_content', { p_version: versionId }, session),
    };
}
/** Tezgâh çizelgesi (r52). */
export function timelineApi(client, session) {
    return { machineTimeline: (machineId, group, before) => client.rpc('machine_timeline', { p_machine: machineId, p_group: group, p_before: before }, session) };
}
/** Bakım deposu (r51). Eldeki adet yalnız giriş, çıkış, sayım ve geri alma ile değişir. */
export function spareApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    return {
        spares: (query, bin, low, limit) => rpc('spare_overview', { p_query: query, p_bin: bin, p_low: low, p_limit: limit }),
        spareHistory: (itemId, ticketId) => rpc('spare_history', { p_item: itemId, p_ticket: ticketId }),
        spareSave: (id, p) => rpc('spare_item_save', { p_id: id, p }),
        spareImport: (rows) => rpc('spare_items_import', { p_rows: rows }),
        spareMove: (itemId, kind, qty, machineId, ticketId, note, request) => rpc('spare_move', { p_item: itemId, p_kind: kind, p_qty: qty, p_machine: machineId, p_ticket: ticketId, p_note: note, p_request: request }),
        spareCount: (itemId, counted, seen, note, request) => rpc('spare_count', { p_item: itemId, p_counted: counted, p_seen: seen, p_note: note, p_request: request }),
        spareVoid: (moveId, reason) => rpc('spare_move_void', { p_move: moveId, p_reason: reason }),
        machines: () => client.select('machines', { columns: 'id,code', filters: { archived_at: 'is.null', is_pilot: 'is.false' }, order: 'code.asc' }, session),
    };
}
export function photoApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    return {
        photos: (ticketId) => rpc('maintenance_photo_list', { p_ticket: ticketId }),
        photoAdd: (ticketId, phase, f, caption) => rpc('maintenance_photo_add', { p_ticket: ticketId, p_phase: phase, p_file_name: f.name, p_mime_type: f.mime, p_content_base64: f.base64, p_caption: caption || null }),
        photoContent: (versionId) => rpc('maintenance_photo_content', { p_version: versionId }),
        photoWithdraw: (versionId, reason) => rpc('maintenance_photo_withdraw', { p_version: versionId, p_reason: reason }),
    };
}
