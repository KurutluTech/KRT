/** Real implementation: calls the live kmi_next maintenance RPCs/tables through the data-client. */
export function createMaintenanceApi(client, session) {
    return {
        async listMachines() {
            return client.select('machines', { columns: 'id,code,name,category,status,down_since,total_down_minutes', order: 'code.asc' }, session);
        },
        async listEligibility() {
            return client.rpc('machine_eligibility', {}, session);
        },
        async setHold(machineId, reason, category = 'OTHER') {
            return client.rpc('set_machine_hold_categorized', { p_machine_id: machineId, p_reason: reason, p_category: category }, session);
        },
        async resumeFromHold(machineId, reason) {
            return client.rpc('resume_machine_from_hold', { p_machine_id: machineId, p_reason: reason }, session);
        },
        async listTickets() {
            return client.select('maintenance_tickets', { columns: 'id,machine_id,kind,severity,status,reason,created_at,reported_running,stopped_at,waiting,voided_at,void_reason', order: 'created_at.desc' }, session);
        },
        async setDown(machineId, reason, ticketSeverity = 'MEDIUM') {
            return client.rpc('set_machine_down', { p_machine_id: machineId, p_reason: reason, p_ticket_severity: ticketSeverity }, session);
        },
        async setCondition(machineId, target, reason, ticketKind = 'PLANNED', ticketSeverity = 'MEDIUM') {
            return client.rpc('set_machine_condition', { p_machine_id: machineId, p_target_status: target, p_reason: reason, p_ticket_kind: ticketKind, p_ticket_severity: ticketSeverity }, session);
        },
        async returnToService(machineId, reason) {
            return client.rpc('return_machine_to_service', { p_machine_id: machineId, p_reason: reason }, session);
        },
        // r81: tezgâh çalışırken arıza ve yanlış girilen duruş
        runningFault: (machineId, reason, severity, waiting) => client.rpc('report_machine_running_fault', { p_machine: machineId, p_reason: reason, p_severity: severity, p_waiting: waiting }, session),
        runningSet: (ticketId, waiting) => client.rpc('maintenance_running_set', { p_ticket: ticketId, p_waiting: waiting }, session),
        runningStop: (ticketId, reason) => client.rpc('maintenance_running_stop', { p_ticket: ticketId, p_reason: reason }, session),
        runningClose: (ticketId, reason) => client.rpc('maintenance_running_close', { p_ticket: ticketId, p_reason: reason }, session),
        stopFixInfo: (machineId) => client.rpc('machine_stop_fix_info', { p_machine: machineId }, session),
        stopFix: (machineId, x) => client.rpc('machine_stop_fix', { p_machine: machineId, p_keep: x.keep, p_waiting: x.waiting, p_reason: x.reason, p_last_event: x.lastEvent, p_cnc_ack: !!x.cncAck }, session),
        async transitionTicket(ticketId, toStatus) {
            return client.rpc('transition_maintenance_ticket', { p_ticket_id: ticketId, p_to_status: toStatus }, session);
        },
        calendar: () => client.rpc('maintenance_calendar', {}, session),
        reliability: (days) => client.rpc('maintenance_reliability', { p_days: days }, session),
        planSave: (p) => client.rpc('maintenance_plan_set', { p_id: p.id, p_machine: p.machineId, p_title: p.title, p_interval_days: p.intervalDays, p_next_due: p.nextDue, p_warn_days: p.warnDays, p_active: p.active, p_requires_photo: p.requiresPhoto ?? true, p_instruction: p.instruction || null }, session),
        planDone: (id, doneOn, note, photos = []) => client.rpc('maintenance_plan_complete', { p_plan: id, p_done_on: doneOn, p_note: note, p_photos: photos }, session),
        planHistory: (id) => client.rpc('maintenance_plan_history', { p_plan: id }, session),
        planPhoto: (versionId) => client.rpc('maintenance_plan_photo_content', { p_version: versionId }, session),
        coolantStatus: (machineId) => client.rpc('coolant_status', { p_machine: machineId }, session),
        coolantLimits: (machineId, p) => client.rpc('coolant_limits_save', { p_machine: machineId, p }, session),
        async recordTestResult(ticketId, result, notes) {
            await client.rpc('record_maintenance_test_result', { p_ticket_id: ticketId, p_result: result, p_notes: notes }, session);
        },
    };
}
