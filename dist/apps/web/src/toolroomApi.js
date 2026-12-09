/** Real implementation: calls the live kmi_next toolroom RPCs/tables through the data-client. */
export function createToolroomApi(client, session) {
    return {
        operatorEvents: () => client.rpc('toolroom_operator_tool_events', { p_days: 7 }, session),
        async listTools() {
            const base = 'id,code,tool_type,location,machine_id,issued_to_personnel_id,life_minutes_used,life_minutes_rated';
            // r31: magazin pot sütunu (m_r31_01) henüz yoksa eski sütunlarla okunur — ekran bozulmaz
            try { return await client.select('tools', { columns: base + ',magazine_pot', order: 'code.asc' }, session); }
            catch { return client.select('tools', { columns: base, order: 'code.asc' }, session); }
        },
        machines: () => client.select('machines', { columns: 'id,code,name', order: 'code.asc', limit: 300 }, session),
        personnel: () => client.select('personnel', { columns: 'id,name,active', order: 'name.asc', limit: 500 }, session),
        // r31 · 028.01 magazin pot: yalnız makinede takılı takım; aynı makinede aynı pot ikinci takıma verilmez (sunucu reddeder)
        setPot: (toolId, pot) => client.rpc('set_tool_pot', { p_tool_id: toolId, p_pot: pot }, session),
        async mount(toolId, machineId, workOrderId, clientRequestId) {
            return client.rpc('transition_tool_location', { p_tool_id: toolId, p_to_location: 'MOUNTED', p_machine_id: machineId, p_work_order_id: workOrderId ?? null, p_client_request_id: clientRequestId ?? null }, session);
        },
        async unmount(toolId, reason) {
            return client.rpc('transition_tool_location', { p_tool_id: toolId, p_to_location: 'CABINET', p_reason: reason ?? null }, session);
        },
        async issue(toolId, personnelId) {
            return client.rpc('transition_tool_location', { p_tool_id: toolId, p_to_location: 'ISSUED', p_personnel_id: personnelId }, session);
        },
        async returnTool(toolId) {
            return client.rpc('transition_tool_location', { p_tool_id: toolId, p_to_location: 'CABINET' }, session);
        },
        async scrap(toolId, reason) {
            return client.rpc('transition_tool_location', { p_tool_id: toolId, p_to_location: 'SCRAP', p_reason: reason }, session);
        },
        // r30 · 024.01/.03 fiziksel takım (kesici örneği) kaydı: sunucu TOOL_MASTER_CREATE ister; kod tekrarı reddedilir, mevcut kayıt değişmez
        async createTool(code, toolType, lifeMinutesRated) {
            return client.rpc('create_tool', { p_code: code, p_tool_type: toolType, p_life_minutes_rated: lifeMinutesRated }, session);
        },
        async recordWear(toolId, additionalMinutes) {
            return client.rpc('record_tool_wear', { p_tool_id: toolId, p_additional_minutes: additionalMinutes }, session);
        },
    };
}
