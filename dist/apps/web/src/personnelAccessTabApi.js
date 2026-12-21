// r73 — Personel pasaportu › "Yetki, erişim ve giriş" (yalnız owner). OKUMA: personnel_access_brief / personnel_access_card (owner kapısı sunucuda).
// YAZMA: hep MEVCUT kanonik RPC'ler (eski Yönetim › Personel erişimi ve Yetki Yönetimi ekranlarının kullandıklarıyla aynı) + r73'ün dar owner fonksiyonları.
// E-posta hesabı / şifre: personnel-login edge fonksiyonu (çağıranın oturumuyla; karar veritabanında). PIN: badge-login set_pin (eski ekranla aynı yol).
// Şifre ve PIN hiçbir yerde saklanmaz; geçici şifre yalnız bir kez ekranda gösterilir.
export const EDGE = 'personnel-login';
export class LoginEdgeError extends Error {
    constructor(code, status, extra = {}) { super(code); this.code = code; this.status = status; this.extra = extra; }
}
export function createPersonnelAccessTabApi(client, session) {
    const rpc = (fn, args) => client.rpc(fn, args, session);
    async function edge(action, body) {
        if (!session?.accessToken)
            throw new LoginEdgeError('UNAUTHENTICATED', 401);
        let res;
        try {
            res = await client.fetchImpl(`${client.url}/functions/v1/${EDGE}`, { method: 'POST',
                headers: { apikey: client.apiKey, authorization: `Bearer ${session.accessToken}`, 'content-type': 'application/json' },
                body: JSON.stringify({ action, ...body }) });
        }
        catch {
            throw new LoginEdgeError('NETWORK', 0);
        }
        let j = null;
        try { j = await res.json(); } catch { j = null; }
        if (res.status === 404 && !j?.error)
            throw new LoginEdgeError('EDGE_MISSING', 404);
        if (!res.ok || !j?.ok)
            throw new LoginEdgeError(String(j?.error ?? 'UNAVAILABLE'), res.status, j ?? {});
        return j;
    }
    const pid = (id) => ({ p_personnel: id });
    return {
        brief: (id) => rpc('personnel_access_brief', pid(id)),
        card: (id) => rpc('personnel_access_card', pid(id)),
        // ---- giriş
        setPin: (employeeNo, pin) => client.managerSetPin(session, employeeNo, pin),
        disablePin: (id, reason) => rpc('personnel_pin_disable', { ...pid(id), p_reason: reason }),
        setUsername: (id, no, reason) => rpc('personnel_login_username_set', { ...pid(id), p_no: no, p_reason: reason }),
        issueBadge: (id, replace) => rpc('issue_operator_badge', { p_personnel_id: id, p_label: null, p_replace: replace }),
        revokeBadge: (badgeId, reason) => rpc('revoke_operator_badge', { p_badge_id: badgeId, p_reason: reason }),
        linkableAccounts: () => rpc('linkable_accounts', {}),
        link: (id, userId) => rpc('set_personnel_login', { p_personnel_id: id, p_auth_user_id: userId }),
        sync: (id, reason) => rpc('personnel_login_sync', { ...pid(id), p_reason: reason }),
        createEmailAccount: (id, email, roles, reason) => edge('create_email_account', { personnelId: id, email, roles, reason }),
        setEmail: (id, email, reason) => edge('set_email', { personnelId: id, email, reason }),
        resetPassword: (id, reason) => edge('reset_password', { personnelId: id, reason }),
        closeEmailLogin: (id, reason) => edge('close_email_login', { personnelId: id, reason }),
        // ---- roller ve görev profili
        setRoles: (id, roles, reason) => rpc('access_set_user_roles', { ...pid(id), p_roles: roles, p_reason: reason }),
        assignProfile: (id, code, reason) => rpc('access_profile_assign', { ...pid(id), p_code: code, p_reason: reason }),
        endProfile: (rowId, reason) => rpc('access_profile_end', { p_id: rowId, p_reason: reason }),
        decideProfile: (rowId, approve, reason) => rpc('access_profile_decide', { p_id: rowId, p_approve: approve, p_reason: reason }),
        // ---- kişisel izin / yasak
        requestOverride: (id, code, effect, scope, expires, reason) => rpc('access_override_request', { ...pid(id), p_action: code, p_effect: effect, p_scope: scope, p_expires: expires, p_reason: reason }),
        revokeOverride: (rowId, reason) => rpc('access_override_revoke', { p_id: rowId, p_reason: reason }),
        decideOverride: (rowId, approve, reason) => rpc('access_override_decide', { p_id: rowId, p_approve: approve, p_reason: reason }),
        liftDenial: (denialId, reason) => rpc('lift_critical_action_denial', { p_denial_id: denialId, p_reason: reason }),
        // ---- modül izinleri (Yetki Yönetimi ile aynı RPC'ler)
        grant: (userId, module, verb, reason, record, field) => rpc('grant_permission', { p_user_id: userId, p_module: module, p_verb: verb, p_reason: reason, p_record_scope: record || null, p_field_scope: field || null }),
        revokeGrant: (grantId, reason) => rpc('revoke_permission', { p_grant_id: grantId, p_reason: reason }),
        // ---- makine ve vardiya (Personel erişimi ile aynı RPC'ler)
        setShift: (id, code) => rpc('set_personnel_shift', { p_person_id: id, p_shift_code: code }),
        grantMulti: (id, level, reason) => rpc('grant_operator_multi_machine_authorization', { p_person_id: id, p_level: level, p_reason: reason }),
        revokeMulti: (id, reason) => rpc('revoke_operator_multi_machine_authorization', { p_person_id: id, p_reason: reason }),
    };
}
