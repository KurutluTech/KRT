// KMI-022/024/025 — holder, takım montajı, preset. Okuma: select; yazma: yalnız RPC (yetki + gerekçe + audit sunucuda). Mevcut tools envanteri kullanılır, kopyalanmaz.
export function createToolAssemblyApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    const sel = (table, columns, filters, order, limit = 1000) => client.select(table, { columns, ...(filters ? { filters } : {}), ...(order ? { order } : {}), limit }, session);
    return {
        queue: () => rpc('tool_prep_queue', {}),
        // 023.05 A/2: uyarı eşiği (gün). Parametre kaydı yoksa / işlev yoksa varsayılan 2. Değişiklik yalnız yetkili yönetici (param_set) — sunucu reddeder.
        async prepWarnDays() { try { const r = await rpc('toolroom_prep_warn_days', {}); return { days: Number(r?.days ?? 2), source: r?.source ?? 'DEFAULT' }; } catch { return { days: 2, source: 'DEFAULT' }; } },
        setPrepWarnDays: (days, reason) => rpc('param_set', { p_def: 'TOOLROOM_PREP_WARN_DAYS', p_scope: null, p_value: Number(days), p_valid_from: null, p_valid_to: null, p_reason: reason || 'Takımhane uyarı eşiği güncellendi' }),
        people: () => rpc('task_assignable_people', {}),
        assignTask: (a) => rpc('cam_task_assign', { p_program: a.programId, p_kind: 'TOOL_PREP', p_assignee: a.assignee || null, p_wo: a.woId || null, p_due: a.due || null, p_note: a.note || null, p_request_id: a.requestId }),
        holders: () => sel('tool_holders', 'id,code,holder_type,taper,bore_mm,gauge_length_mm,max_rpm,status,location', null, 'code.asc', 2000),
        assemblies: () => sel('tool_assemblies', 'id,assembly_code,tool_id,holder_id,stick_out_mm,nominal_length_mm,length_tolerance_mm,status,work_order_id,op_no,assembled_at,ready_at', { status: 'neq.DISASSEMBLED' }, 'assembled_at.desc', 2000),
        presets: () => sel('tool_presets', 'id,assembly_id,length_mm,diameter_mm,runout_um,instrument,within_tolerance,measured_at', null, 'measured_at.desc', 3000),
        tools: () => sel('tools', 'id,code,tool_type,location,machine_id,life_minutes_used,life_minutes_rated', null, 'code.asc', 5000),
        ops: () => sel('work_order_operations', 'work_order_id,op_no,cam_program_id,status', { cam_program_id: 'not.is.null' }, null, 5000),
        createHolder: (a) => rpc('tool_holder_create', { p_code: a.code, p_type: a.type, p_taper: a.taper, p_bore: a.bore || null, p_gauge: a.gauge || null, p_max_rpm: a.maxRpm || null, p_location: a.location || null, p_notes: null }),
        createAssembly: (a) => rpc('tool_assembly_create', { p_code: a.code, p_tool: a.tool, p_holder: a.holder, p_stick_out: a.stickOut || null, p_nominal: a.nominal || null, p_tol: a.tol || null }),
        recordPreset: (a) => rpc('tool_preset_record', { p_assembly: a.assembly, p_length: a.length, p_diameter: a.diameter || null, p_runout: a.runout ?? null, p_instrument: a.instrument, p_source: 'MANUAL' }),
        markReady: (assembly, wo, op) => rpc('tool_assembly_mark_ready', { p_assembly: assembly, p_wo: wo || null, p_op: op || null }),
        // r28 · 025/028
        presetImport: (batch, instrument, rows) => rpc('tool_preset_import', { p_batch: batch, p_instrument: instrument, p_rows: rows }),
        passport: (code) => rpc('tool_assembly_passport', { p_code: code }),
        compat: (assembly, wo, op) => rpc('tool_assembly_compat', { p_assembly: assembly, p_wo: wo || null, p_op: op ?? null }),
        machines: () => sel('machines', 'id,code,name', null, 'code.asc', 200),
        spindleSpecs: () => sel('machine_spindle_specs', 'machine_id,taper,max_rpm,set_at', null, null, 200),
        spindleSet: (a) => rpc('machine_spindle_spec_set', { p_machine: a.machine, p_taper: a.taper, p_max_rpm: a.maxRpm || null }),
        lifeSetRated: (a) => rpc('tool_life_set_rated', { p_tool: a.tool, p_minutes: a.minutes, p_note: a.note }),
        lifeAddUsage: (a) => rpc('tool_life_add_usage', { p_tool: a.tool, p_minutes: a.minutes, p_note: a.note || null, p_request_id: a.requestId }),
        // r29 · 028.04 trend ve 023.03 hareket geçmişi (yalnız okuma)
        presetStats: async (assembly) => { const r = await rpc('tool_preset_stats', { p_assembly: assembly }); return Array.isArray(r) ? r[0] : r; },
        lifeTrend: (tool, weeks = 8) => rpc('tool_life_trend', { p_tool: tool, p_weeks: weeks }),
        movements: (tool, limit = 50) => rpc('tool_movement_history', { p_tool: tool, p_limit: limit }),
        // r29 · CNC telemetrisinden ÜST SINIR önerisi; yazma yalnız kullanıcı onayıyla ve sunucu hesabıyla (istemci dakika göndermez)
        telemetrySuggest: (tool) => rpc('tool_life_telemetry_suggest', { p_tool: tool }),
        telemetryApply: (assembly, lastEventId) => rpc('tool_life_telemetry_apply', { p_assembly: assembly, p_last_event_id: lastEventId }),
        lifeReset: (a) => rpc('tool_life_reset', { p_tool: a.tool, p_reason: a.reason }),
        disassemble: (assembly, reason) => rpc('tool_assembly_disassemble', { p_assembly: assembly, p_reason: reason }),
    };
}
