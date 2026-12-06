// KMI-020/021 — fikstür ve setup föyü API. Okuma: select/RPC; yazma: yalnız RPC (sunucu yetki + gerekçe + audit). Hata metnini sunucu verir.
export function createFixtureSetupApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    const sel = (table, columns, filters, order, limit = 1000) => client.select(table, { columns, ...(filters ? { filters } : {}), ...(order ? { order } : {}), limit }, session);
    return {
        availability: (from, to) => rpc('fixture_availability', { p_from: from, p_to: to }),
        reservations: () => sel('fixture_reservations', 'id,fixture_id,work_order_id,from_date,to_date,status,reason', { status: 'eq.ACTIVE' }, 'from_date.asc', 500),
        events: (fixtureId) => sel('fixture_events', 'id,event,work_order_id,reason,at', { fixture_id: `eq.${fixtureId}` }, 'at.desc', 50),
        create: (code, name, kind, location, intervalDays, notes) => rpc('fixture_create', { p_code: code, p_name: name, p_kind: kind, p_location: location || null, p_interval_days: intervalDays || null, p_notes: notes || null }),
        reserve: (fixture, wo, from, to, reason) => rpc('fixture_reserve', { p_fixture: fixture, p_wo: wo || null, p_from: from, p_to: to, p_reason: reason }),
        release: (reservation, reason) => rpc('fixture_release', { p_reservation: reservation, p_reason: reason }),
        maintenance: (fixture, action, reason) => rpc('fixture_maintenance', { p_fixture: fixture, p_action: action, p_reason: reason }),
        sheets: () => sel('setup_sheets', 'id,product_revision_id,op_no,machine_id,fixture_id,work_offset,zero_point,setup_minutes_planned,instructions,visual_document_id,version,state,created_by,approved_by,approved_at', null, 'op_no.asc', 1000),
        revisions: () => sel('product_revisions', 'id,product_id,revision,status', { status: 'neq.OBSOLETE' }, 'created_at.desc', 500),
        products: () => sel('products', 'id,code,name', null, 'code.asc', 2000),
        machines: () => sel('machines', 'id,code,name', null, 'code.asc', 500),
        documents: () => sel('documents', 'id,doc_type,title,entity_type,entity_id,status', { status: 'eq.ACTIVE' }, 'created_at.desc', 3000),
        docVersions: () => sel('document_versions', 'id,document_id,version_no,file_name,mime_type', null, 'version_no.desc', 6000),
        routingSetup: () => sel('routing_operations', 'product_revision_id,op_no,setup_minutes_target', { active: 'eq.true' }, null, 5000),
        saveSheet: (a) => rpc('setup_sheet_save', { p_rev: a.rev, p_op_no: a.opNo, p_machine: a.machine || null, p_fixture: a.fixture || null, p_offset: a.offset || null, p_zero: a.zero || null, p_minutes: a.minutes || null, p_instructions: a.instructions || null, p_visual: a.visual || null }),
        approveSheet: (id, note) => rpc('setup_sheet_approve', { p_id: id, p_note: note }),
    };
}
