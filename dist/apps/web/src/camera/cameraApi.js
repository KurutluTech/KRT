// Kamera Merkezi veri erişimi. Sunucu RPC'leri kmi_next.camera_* ; bilet Supabase Edge Function'dan (camera-ticket) ve YALNIZ kullanıcının kendi oturumuyla alınır.
// Şifre / kayıt cihazı adresi / ham akış adresi bu katmana HİÇ gelmez.
export function createCameraApi(client, session, cfg, fetchImpl) {
    return createCameraApiFromRpc((fn, args) => client.rpc(fn, args, session), () => session?.accessToken ?? '', cfg, fetchImpl);
}
/** Passport topic'leri yalnız `rpc` bilir (ctx.rpc); aynı API oradan da kurulur. */
export function createCameraApiFromRpc(rpcFn, getToken, cfg = globalThis.window?.KMI_NEXT_CONFIG ?? {}, fetchImpl = (...a) => fetch(...a)) {
    const rpc = (fn, args = {}) => rpcFn(fn, args);
    let gateway = (cfg.cameraGateway ?? '').replace(/\/+$/, '');   // yoksa KMI'den okunur (camera_gateway_get)
    const fnBase = `${(cfg.supabaseUrl ?? '').replace(/\/+$/, '')}/functions/v1/camera-ticket`;
    async function ticket(cameraId, action = 'CAMERA_VIEW_LIVE') {
        if (!gateway) return { ok: false, status: 503 };
        try {
            const res = await fetchImpl(`${fnBase}/ticket`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}`, apikey: cfg.anonKey ?? '' }, body: JSON.stringify({ camera_id: cameraId, action }) });
            if (!res.ok) return { ok: false, status: res.status };
            const b = await res.json();
            return { ok: true, ticket: b.ticket, expiresAt: b.expires_at, renewAfter: b.renew_after };
        } catch { return { ok: false, status: 0 }; }
    }
    let batchOk = true;
    /** r42 · birden çok kamera için tek istekte izleme bileti → Map(id → {ok,ticket}|{ok:false,status}). Sunucuda toplu uç yoksa tek tek alır. */
    async function tickets(ids) {
        const out = new Map(); if (!gateway) { ids.forEach((i) => out.set(i, { ok: false, status: 503 })); return out; }
        if (batchOk && ids.length > 1) {
            try {
                const res = await fetchImpl(`${fnBase}/tickets`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken() ?? ''}`, apikey: cfg.anonKey ?? '' }, body: JSON.stringify({ camera_ids: ids.slice(0, 64) }) });
                if (res.ok) { const b = await res.json(); for (const r of b.tickets ?? []) out.set(r.camera_id, r.ticket ? { ok: true, ticket: r.ticket } : { ok: false, status: r.status ?? 403 }); ids.forEach((i) => { if (!out.has(i)) out.set(i, { ok: false, status: 0 }); }); return out; }
                if (res.status === 404 || res.status === 405) batchOk = false; else { ids.forEach((i) => out.set(i, { ok: false, status: res.status })); return out; }
            } catch { ids.forEach((i) => out.set(i, { ok: false, status: 0 })); return out; }
        }
        for (const i of ids) out.set(i, await ticket(i));
        return out;
    }
    const post = async (path, body) => { const r = await fetchImpl(`${gateway}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r; };
    return {
        get gatewayUrl() { return gateway; }, get configured() { return !!gateway; },
        loadGateway: async () => { if (gateway) return gateway; try { gateway = String((await rpc('camera_gateway_get')) ?? '').replace(/\/+$/, ''); } catch { /* adres okunamadı: ekran 'köprü tanımlı değil' der */ } return gateway; },
        setGateway: async (url, reason) => { const r = await rpc('camera_gateway_set', { p_url: url, p_reason: reason ?? null }); gateway = String(r ?? ''); return gateway; },
        myAccess: () => rpc('camera_my_access'),
        list: (category = null, search = null) => rpc('camera_list', { p_category: category, p_search: search }),
        catalog: () => rpc('camera_catalog'),
        machineOptions: () => rpc('camera_machine_options'),
        machineCameras: (machineId) => rpc('machine_cameras', { p_machine: machineId }),
        accessGet: (personnelId) => rpc('camera_access_get', { p_personnel: personnelId }),
        accessSet: (personnelId, a, reason) => rpc('camera_access_set', { p_personnel: personnelId, p_enabled: a.enabled, p_actions: a.actions, p_rules: a.rules, p_reason: reason ?? null }),
        sketchLayout: () => rpc('camera_sketch_layout_get'),
        sketchPoints: () => rpc('camera_sketch_points'),
        setSketch: (cameraId, x, y, floor, directionRad, verified = false) => rpc('camera_set_sketch', { p_camera: cameraId, p_x: x, p_y: y, p_floor: floor, p_direction: directionRad, p_verified: verified }),
        cameraUpsert: (a) => rpc('camera_upsert', a),
        cameraUpdate: (cameraId, patch) => rpc('camera_update', { p_camera: cameraId, p_patch: patch }),
        ticket, tickets,
        /** r42 · köprü sürümü: {ptz2, saatFarki} — eski köprüde ptz2 false kalır, yeni düğmeler açılmaz. */
        health: async () => { try { const t0 = Date.now(); const r = await fetchImpl(`${gateway}/v1/health`, { method: 'GET' }); const b = r.ok ? await r.json() : null; const z = Number(b?.zaman); return { ptz2: Array.isArray(b?.ozellik) && b.ozellik.includes('ptz2'), saatFarki: Number.isFinite(z) && z > 0 ? z * 1000 - (t0 + Date.now()) / 2 : 0 }; } catch { return { ptz2: false, saatFarki: 0 }; } },
        ptzDurum: async (t) => { try { const r = await post('/v1/ptz', { t, durum: true }); return r.ok ? await r.json() : null; } catch { return null; } },
        /** r42 · adım/konum/ev/devriye işlemi. Hangi işlemin geçeceğine köprünün izin listesi karar verir. */
        ptzIslem: async (t, islem, deger = {}) => { try { const r = await post('/v1/ptz', { t, islem, deger }); let b = null; try { b = await r.json(); } catch { /* gövdesiz */ } return { ok: r.ok, status: r.status, body: b }; } catch { return { ok: false, status: 0, body: null }; } },
        renew: async (t) => { const r = await post('/v1/renew', { t }); return r.ok; },
        ptz: async (t, v) => { const r = await post('/v1/ptz', { t, ...v }); return r.ok; },
        devriye: async (t, op) => { if (!['baslat', 'durdur', 'baslangic', 'son', 'alan_sil'].includes(op)) return false; const r = await post('/v1/ptz', { t, devriye: op }); return r.ok; },
        // r37: kayıtlı konumlara GİTME (Ev + favori). Kaydetme/silme/ad/bekleme bu ekrandan AÇILMAZ; köprü de yalnız bunları kabul eder.
        konumGit: async (t, hedef) => {
            let body;
            if (hedef === 'ev') body = { t, ev: 'git' };
            else if (Number.isInteger(hedef) && hedef >= 0 && hedef < 20) body = { t, konum: { git: hedef } };
            else return false;
            const r = await post('/v1/ptz', body); return r.ok;
        },
        konumlar: async (t) => { try { const r = await post('/v1/ptz', { t, konumlar: true }); if (!r.ok) return null; return await r.json(); } catch { return null; } },
        frameUrl: (t) => `${gateway}/v1/frame.jpg?t=${encodeURIComponent(t)}`,
    };
}
