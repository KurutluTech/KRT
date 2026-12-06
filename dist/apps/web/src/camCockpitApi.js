// KMI-018/019/022 — CAM Hazırlık Kokpiti verisi: yalnız OKUR (select). Okunamayan kaynak unreadable'a girer; ekran "VERİ YOK" der, uydurmaz.
export function createCamCockpitApi(client, session) {
    return {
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
