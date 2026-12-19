/** Real implementation: calls the live kmi_next toolroom RPCs/tables through the data-client. */
export function createToolroomApi(client, session) {
    return {
        operatorEvents: () => client.rpc('toolroom_operator_tool_events', { p_days: 7 }, session),
        // r46 · 029 takımhane analitiği (yalnız okuma; alım fiyatını göremeyen hesaba fiyat dönmez)
        analytics: (days) => client.rpc('tool_analytics', { p_days: days }, session),
        async listTools() {
            const base = 'id,code,tool_type,location,machine_id,issued_to_personnel_id,life_minutes_used,life_minutes_rated';
            // r32: kanonik görünüm tool_state_v (m_r32_01) → makine kodu, pot, personel adı, dolap kodu tek yerden. Yoksa r31 sütunları, o da yoksa temel sütunlar.
            try { return await client.select('tool_state_v', { columns: base + ',machine_code,magazine_pot,personnel_name,cabinet_code,last_moved_at', order: 'code.asc' }, session); }
            catch { /* görünüm yok */ }
            try { return await client.select('tools', { columns: base + ',magazine_pot', order: 'code.asc' }, session); }
            catch { return client.select('tools', { columns: base, order: 'code.asc' }, session); }
        },
        // r32: TEK giriş. Beklenen konum + hareket + pot/dolap aynı işlemde; bayat ekran STALE_STATE ile reddedilir. m_r32_01 yoksa eski yola düşer.
        async move(tool, to, o = {}) {
            const rid = o.requestId ?? (globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(36).slice(2)}`);
            try {
                return await client.rpc('tool_move', { p_tool_id: tool.id, p_expected_location: tool.location, p_to_location: to, p_machine_id: o.machineId ?? null, p_personnel_id: o.personnelId ?? null, p_work_order_id: o.workOrderId ?? null, p_client_request_id: rid, p_reason: o.reason ?? null, p_pot: o.pot ?? null, p_cabinet_code: o.cabinetCode ?? null }, session);
            }
            catch (e) {
                if (!/tool_move|PGRST202|Could not find the function/i.test(String(e?.message ?? e))) throw e;
                const r = await client.rpc('transition_tool_location', { p_tool_id: tool.id, p_to_location: to, p_machine_id: o.machineId ?? null, p_personnel_id: o.personnelId ?? null, p_work_order_id: o.workOrderId ?? null, p_client_request_id: rid, p_reason: o.reason ?? null }, session);
                if (o.pot) await client.rpc('set_tool_pot', { p_tool_id: tool.id, p_pot: o.pot }, session);
                return r;
            }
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
