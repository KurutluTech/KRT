// KMI-018/019/022 — CAM Hazırlık Kokpiti verisi: yalnız OKUR (select). Okunamayan kaynak unreadable'a girer; ekran "VERİ YOK" der, uydurmaz.
export function createCamCockpitApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    return {
        // r27 018.05 / 022.05: programa özel görev ve fiziksel takım hazırlık özeti (yazma yalnız RPC; yetki sunucuda)
        people: () => rpc('task_assignable_people', {}),
        assignTask: (a) => rpc('cam_task_assign', { p_program: a.programId, p_kind: a.kind, p_assignee: a.assignee || null, p_wo: a.woId || null, p_due: a.due || null, p_note: a.note || null, p_request_id: a.requestId }),
        taskLinks: () => client.select('cam_program_task_links', { columns: 'task_id,cam_program_id,kind,work_order_id,op_no,nc_sha256', limit: 2000 }, session),
        toolPrep: (wo, op) => rpc('tool_prep_summary', { p_wo: wo, p_op: op }),
        async facts() {
            const un = [], got = {};
            const q = async (key, table, columns, filters, limit, order) => { try { got[key] = await client.select(table, { columns, ...(filters ? { filters } : {}), ...(order ? { order } : {}), limit }, session); } catch { got[key] = []; un.push(table); } };
            await q('wos', 'work_orders', 'id,status,product_revision_id,machine_id,planned_date,order_item_id', null, 2000);
            await q('ops', 'work_order_operations', 'id,work_order_id,op_no,op_kind,status,cam_program_id,machine_id,planned_machine_id', null, 20000);
            await q('programs', 'cam_programs', 'id,product_revision_id,program_no,revision,status,nc_sha256,nc_version_id,tool_list_version_id,released_at,machine_id', null, 5000);
            await q('programTools', 'cam_program_tools', 'id,cam_program_id,tool_type,qty', null, 20000);
            await q('tools', 'tools', 'id,code,tool_type,location,machine_id,life_minutes_used,life_minutes_rated', null, 5000);
            await q('machines', 'machines', 'id,code,name', null, 500);
            return { ...got, unreadable: un };
        },
    };
}
