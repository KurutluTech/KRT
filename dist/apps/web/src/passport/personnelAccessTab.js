// r73 — Personel pasaportu › "Yetki, erişim ve giriş" (YALNIZ OWNER). Tek başlık altında sekmeler: Özet · Giriş bilgileri · Roller ve görev profili ·
// Kişisel izin / yasak · Etkin yetkiler · Modül izinleri · Makine ve vardiya · Geçmiş.
// Kopya iş kuralı YOK: her kayıt mevcut kanonik RPC'yle yazılır (eski Yönetim › Personel erişimi ve Yetki Yönetimi ekranlarıyla aynı), karar sunucudadır.
// Ekran yalnız arayüzü dürüst tutar: owner değilse hiçbir şey okunmaz; sunucu da owner kapısıyla reddeder.
import { h } from '../../../../packages/ui/src/h.js';
import { ACTION_TR, errorText } from '../errorText.js';
import { ROLE_TR } from '../ds.js';

export const TABS = [['ozet', 'Özet'], ['giris', 'Giriş bilgileri'], ['roller', 'Roller ve görev profili'], ['izinler', 'Kişisel izin / yasak'],
    ['etkin', 'Etkin yetkiler'], ['moduller', 'Modül izinleri'], ['makine', 'Makine ve vardiya'], ['gecmis', 'Geçmiş']];
export const EMAIL_TR = { ACIK: 'Açık', KAPALI: 'Kapalı', YOK: 'Yok' };
export const PIN_TR = { ACIK: 'Açık', KAPALI: 'Kapalı (kimlik kaydı pasif)', KILITLI: 'Kilitli (çok hatalı deneme)', YOK: 'PIN yok', SICIL_YOK: 'Sicil yok' };
export const SOURCE_TR = { ROLE: 'Rol', PROFILE: 'Görev profili', DEPARTMENT: 'Bölüm varsayılanı', PERSONAL_ALLOW: 'Kişisel izin', PERSONAL_DENY: 'Kişisel yasak',
    PERSONAL_DENY_LEGACY: 'Kişisel yasak (eski)', OWNER: 'Owner', NO_PERMISSION: 'İzin yok', SOD: 'Görev ayrılığı', PERSONNEL_INACTIVE: 'Personel pasif',
    NO_SESSION: 'Giriş hesabı yok', UNKNOWN_ACTION: 'Tanımsız' };
export const SCOPE_TR = { SELF: 'Yalnız kendi kayıtları', ASSIGNED: 'Atandığı kayıtlar', DEPARTMENT: 'Kendi bölümü', UNITS: 'Birimler', FACTORY: 'Tüm fabrika', ROLE_DEFINED: 'Rolün kapsamı', OWNER: 'Owner' };
export const PERSONAL_TR = { ALLOWED: 'kişisel izin verilebilir', TWO_PERSON: 'kişisel izin ikinci owner onayı ister', FORBIDDEN: 'kişisel izinle verilemez (rol / profil ile)' };
export const STATUS_TR = { ACTIVE: 'Geçerli', PENDING: 'Onay bekliyor', EXPIRED: 'Süresi doldu' };
const EVENT_TR = { EMAIL_ACCOUNT_CREATED: 'E-posta hesabı açıldı', EMAIL_ACCOUNT_LINKED: 'PIN hesabına e-posta verildi', EMAIL_CHANGED: 'E-posta değişti', PASSWORD_RESET: 'Geçici şifre verildi',
    EMAIL_LOGIN_CLOSED: 'E-posta girişi kapatıldı', PIN_DISABLED: 'PIN girişi kapatıldı', LOGIN_SYNCED: 'PIN kaydı hesapla eşitlendi', SESSIONS_REVOKED: 'Açık oturumlar kapatıldı',
    ROLES_CHANGED: 'Hesap rolleri değişti', EMPLOYEE_NO_CHANGED: 'Sicil (kullanıcı adı) değişti', OVERRIDE_REQUESTED: 'Kişisel izin/yasak açıldı', OVERRIDE_APPROVED: 'Kişisel izin onaylandı',
    OVERRIDE_REJECTED: 'Kişisel izin reddedildi', OVERRIDE_REVOKED: 'Kişisel izin/yasak kaldırıldı', PROFILE_ASSIGN_ACTIVE: 'Görev profili verildi', PROFILE_ASSIGN_PENDING: 'Görev profili onaya gönderildi',
    PROFILE_APPROVED: 'Görev profili onaylandı', PROFILE_REJECTED: 'Görev profili reddedildi', PROFILE_ENDED: 'Görev profili sona erdi', PERSONNEL_LOGIN_LINKED: 'Giriş hesabı bağlandı / kaldırıldı',
    OPERATOR_BADGE_ISSUED: 'Rozet verildi', OPERATOR_BADGE_REVOKED: 'Rozet iptal edildi', OPERATOR_ACCESS_DEACTIVATED: 'Operatör erişimi kapatıldı' };
const ERR_TR = [
    ['OWNER_ONLY', 'Bu bölüm yalnız owner hesabına açıktır.'], ['REASON_REQUIRED', 'Gerekçe en az 10 karakter olmalı.'],
    ['SELF_', 'Kendi hesabınızda bu işlem yapılamaz; diğer owner yapmalıdır.'], ['EMAIL_TAKEN', 'Bu e-posta başka bir hesapta kayıtlı.'],
    ['EMAIL_INVALID', 'Geçerli bir e-posta adresi yazın.'], ['ALREADY_LINKED', 'Kişiye zaten bir giriş hesabı bağlı.'], ['NO_LOGIN_LINKED', 'Kişiye bağlı giriş hesabı yok.'],
    ['LEGACY_LINK_CONFLICT', 'Kişinin PIN kaydı başka bir hesaba bağlı; hiçbir şey değiştirilmedi.'], ['LOGIN_ALREADY_LINKED', 'Bu hesap başka bir personele bağlı.'],
    ['NO_REAL_EMAIL', 'Kişinin gerçek e-postası yok; önce e-posta tanımlayın.'], ['OWNER_LOCKOUT_FORBIDDEN', 'Bir owner\'ın e-posta girişi kapatılamaz.'],
    ['EDGE_MISSING', 'E-posta hesabı işlemleri henüz kurulmadı (yayın bekliyor). PIN ve diğer sekmeler çalışır.'], ['PIN_NOT_SET', 'Bu kişide tanımlı PIN yok.'],
    ['LEGACY_EMPLOYEE_NO_TAKEN', 'Bu sicil eski kimlik kaydında başka birinde; değiştirilmedi.'], ['EMPLOYEE_NO_TAKEN', 'Bu sicil başka bir personelde.'],
    ['EMPLOYEE_NO_INVALID', 'Sicil yalnız harf, rakam, nokta, tire içerebilir (boşluksuz).'], ['EMPLOYEE_NO_REUSE_FORBIDDEN', 'Bu sicil daha önce başka personelde kullanıldı; tekrar verilemez.'],
    ['PERSONAL_ALLOW_FORBIDDEN', 'Bu yetki kişisel izinle verilemez; rol ya da görev profiliyle verilir.'], ['SOD_CONFLICT', 'Görev ayrılığı: kişi bu yetkiyle çelişen bir yetkiye sahip.'],
    ['TWO_PERSON_RULE', 'Talebi açan onaylayamaz; diğer owner onaylamalı.'], ['ADMIN_GRANT_REQUIRES_ADMIN', 'ADMIN rolünü yalnız ADMIN verebilir.'],
    ['UNKNOWN_ROLE', 'Tanımsız rol.'], ['BADGE_EXISTS', 'Kişinin geçerli rozeti var.'], ['PERSONNEL_INACTIVE', 'Kişi pasif.'], ['NETWORK', 'Sunucuya ulaşılamadı.'],
    ['AUTH_FAILED', 'Giriş sistemi işlemi tamamlayamadı; tekrar deneyin.'], ['EXPIRY_IN_PAST', 'Bitiş tarihi geçmişte olamaz.'], ['NOT_PENDING', 'Bu kayıt artık onay beklemiyor.'],
    ['PROFILE_NOT_FOUND', 'Görev profili bulunamadı.'], ['LAST_ACTIVE_ADMIN', 'Son aktif ADMIN kaldırılamaz.'], ['UNAUTHENTICATED', 'Oturum gerekli; yeniden giriş yapın.'],
];
export function trErr(e) {
    const raw = `${e?.code ?? ''} ${e?.message ?? ''}`;
    const hit = ERR_TR.find(([k]) => raw.includes(k));
    if (hit)
        return hit[1];
    if (/^PIN|PIN /.test(e?.message ?? ''))
        return e.message; // badge-login mesajları zaten Türkçe
    return errorText(e);
}
const roleTr = (r) => ROLE_TR[r] ?? r;
const actTr = (c) => ACTION_TR[c] ? `${ACTION_TR[c].charAt(0).toLocaleUpperCase('tr-TR')}${ACTION_TR[c].slice(1)}` : c;
const dt = (iso) => (iso ? new Date(iso).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' }) : '—');
const pill = (text, tone = '') => h('span', { class: `pill ${tone}` }, text);
/** Giriş yolları tek cümlede: hem künyede hem özet sekmesinde aynı metin. */
export function loginLine(b) {
    const pin = b.pinLogin === 'ACIK', mail = b.emailLogin === 'ACIK';
    return pin && mail ? 'PIN + e-posta' : pin ? 'Yalnız PIN' : mail ? 'Yalnız e-posta' : 'Giriş yok';
}
/** Künye satırı (yalnız owner görür): giriş, kullanıcı adı, hesap rolleri, kişisel izin/yasak, görev profili. */
export function accessKeyline(b, href) {
    const roles = b.linked ? ((b.accountRoles ?? []).map(roleTr).join(', ') || 'rol yok') : 'hesap yok';
    const user = [b.pinLogin === 'ACIK' || b.pinLogin === 'KILITLI' ? `sicil ${b.employeeNo}` : null, b.email ?? null].filter(Boolean).join(' · ') || '—';
    const pers = `${b.allowActive} izin · ${b.denyActive} yasak${b.pending ? ` · ${b.pending} onay bekliyor` : ''}`;
    const line = loginLine(b);
    return [
        { label: 'Giriş', value: line, tone: line === 'Giriş yok' ? 'bad' : b.pinLogin === 'KILITLI' ? 'warn' : 'ok', href },
        { label: 'Kullanıcı adı', value: user, tone: 'info', href },
        { label: 'Hesap rolleri', value: roles, tone: b.linked ? 'info' : 'warn', href },
        { label: 'Kişisel', value: pers, tone: b.pending ? 'warn' : 'mut', href },
        { label: 'Görev profili', value: (b.profiles ?? []).join(', ') || '—', tone: 'mut', href },
    ];
}
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
export function roleMismatch(c) { return !!c.linked && !sameSet([...(c.accountRoles ?? [])].sort(), [...(c.personnelRoles ?? [])].map((r) => r.toUpperCase()).sort()); }
export function effectiveFilter(rows, mode, q) {
    const s = (q ?? '').trim().toLocaleLowerCase('tr-TR');
    return rows.filter((r) => (mode === 'yes' ? r.allowed : mode === 'no' ? !r.allowed : true)
        && (!s || r.code.toLowerCase().includes(s) || actTr(r.code).toLocaleLowerCase('tr-TR').includes(s)));
}

const CSS = `.pat .pat-tabs{display:flex;gap:6px;flex-wrap:wrap;position:sticky;top:64px;z-index:2;background:var(--kmi-panel,#0f1a30);padding:6px 0}
.pat .pat-tabs button{background:#0f172a;border:1px solid #334155;color:#cbd5e1;min-height:40px}.pat .pat-tabs button[aria-selected=true]{background:#1d4ed8;border-color:#3b82f6;color:#fff}
.pat .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pat .grow{flex:1 1 200px;min-width:0}.pat .g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px}
.pat .line{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;border-top:1px solid #1e293b;padding:8px 0}
.pat .chk{display:inline-flex;gap:6px;align-items:center;min-height:40px;padding:0 10px;border:1px solid #334155;border-radius:10px}
.pat .secret{border:2px dashed #f59e0b;border-radius:12px;padding:12px;background:rgba(245,158,11,.1)}.pat .secret code{font-size:22px;font-weight:900;letter-spacing:.08em;color:#fff;word-break:break-all}
.pat .warnbox{border:1px solid #f59e0b;color:#fde68a;border-radius:10px;padding:8px 10px;font-size:13px}.pat .mut{color:#94a3b8;font-size:13px}
.pat h3{margin:0 0 6px;font-size:16px;color:#fff}.pat table{border-collapse:collapse;width:100%;font-size:13px}.pat th{text-align:left;color:#94a3b8;font-size:11px;padding:6px}.pat td{padding:6px;border-top:1px solid #1e293b;vertical-align:top}`;

/** host: konu sayfası; deps: { api, personnelId, access, hrefFor }. state: { tab, banner, secret } */
export async function renderPersonnelAccessTab(host, deps, state = {}) {
    const go = (s) => renderPersonnelAccessTab(host, deps, { tab: state.tab, ...s });
    const tab = TABS.some(([k]) => k === state.tab) ? state.tab : 'ozet';
    if (!deps.access?.owner) {
        host.replaceChildren(h('div', { class: 'banner error', role: 'alert', 'data-testid': 'pat-owner-only' }, 'Bu bölüm yalnız owner hesabına açıktır.'));
        return;
    }
    let c;
    try {
        c = await deps.api.card(deps.personnelId);
    }
    catch (e) {
        host.replaceChildren(h('div', { class: 'banner error', role: 'alert', 'data-testid': 'pat-error' }, trErr(e)));
        return;
    }
    const id = deps.personnelId;
    let busy = false;
    const act = async (fn, ok, extra = {}) => {
        if (busy)
            return;
        busy = true;
        host.querySelectorAll('button').forEach((b) => (b.disabled = true));
        try {
            const r = await fn();
            await go({ banner: { kind: 'info', text: typeof ok === 'function' ? ok(r) : ok }, ...(typeof extra === 'function' ? extra(r) : extra) });
        }
        catch (e) {
            await go({ banner: { kind: 'error', text: trErr(e) } });
        }
    };
    const reasonIn = (tid, ph = 'Gerekçe (en az 10 karakter)') => h('input', { type: 'text', class: 'grow', 'data-testid': tid, placeholder: ph, maxlength: 300 });
    const need = (inp) => { const v = inp.value.trim(); if (v.length < 10) { void go({ banner: { kind: 'error', text: 'Gerekçe en az 10 karakter olmalı.' } }); return null; } return v; };
    const btn = (cls, tid, text, fn, dis = false) => h('button', { type: 'button', class: cls, 'data-testid': tid, onClick: fn, disabled: dis }, text);
    const panel = (title, tid, ...kids) => h('section', { class: 'panel', 'data-testid': tid }, h('h3', {}, title), ...kids);
    const self = !!c.isSelf;
    const selfNote = self ? h('div', { class: 'warnbox', 'data-testid': 'pat-self' }, 'Bu sizin kaydınız: kendi giriş bilgilerinizi, rollerinizi ve izinlerinizi buradan değiştiremezsiniz; diğer owner yapmalıdır.') : null;

    const tabs = h('div', { class: 'pat-tabs', role: 'tablist', 'data-testid': 'pat-tabs' }, ...TABS.map(([k, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab), 'data-testid': `pat-tab-${k}`, onClick: () => void go({ tab: k }) }, label)));
    const banner = state.banner ? h('div', { class: `banner ${state.banner.kind === 'error' ? 'error' : 'info'}`, role: state.banner.kind === 'error' ? 'alert' : 'status', 'data-testid': 'pat-banner', 'data-kind': state.banner.kind }, state.banner.text) : null;
    const secret = state.secret ? h('div', { class: 'secret', 'data-testid': 'pat-secret' }, h('div', {}, state.secret.title), h('code', { 'data-testid': 'pat-secret-value' }, state.secret.value),
        h('div', { class: 'mut' }, 'Bir kez gösterilir, sistemde saklanmaz. Sayfadan çıkınca bir daha görünmez; kişiye elden verin.')) : null;

    const body = [];
    // ---------------- ÖZET
    if (tab === 'ozet') {
        const kv = (k, v, tid) => [h('dt', {}, k), h('dd', { 'data-testid': tid }, v)];
        body.push(panel('Özet', 'pat-ozet', h('dl', { class: 'pp-kv' },
            ...kv('Giriş yolları', loginLine(c), 'pat-o-login'),
            ...kv('PIN ile giriş', `${PIN_TR[c.pinLogin] ?? c.pinLogin}${c.employeeNo ? ` · kullanıcı adı: sicil ${c.employeeNo}` : ''}`, 'pat-o-pin'),
            ...kv('E-posta ile giriş', `${EMAIL_TR[c.emailLogin] ?? c.emailLogin}${c.email ? ` · ${c.email}` : ''}`, 'pat-o-email'),
            ...kv('Giriş hesabı', c.linked ? `${c.accountName ?? '—'}${c.lastSignInAt ? ` · son giriş ${dt(c.lastSignInAt)}` : ''}` : 'Bağlı değil', 'pat-o-account'),
            ...kv('Hesap rolleri (yetkiyi bunlar verir)', c.linked ? ((c.accountRoles ?? []).map(roleTr).join(', ') || 'rol yok') : '—', 'pat-o-roles'),
            ...kv('Personel kartındaki rol', (c.personnelRoles ?? []).map(roleTr).join(', ') || '—', 'pat-o-proles'),
            ...kv('Görev profili', (c.profiles ?? []).join(', ') || '—', 'pat-o-profiles'),
            ...kv('Kişisel izin / yasak', `${c.allowActive} izin · ${c.denyActive} yasak${c.pending ? ` · ${c.pending} onay bekliyor` : ''}`, 'pat-o-personal'),
            ...kv('Modül izinleri', String(c.moduleGrants ?? 0), 'pat-o-grants'),
            ...kv('Etkin yetki', c.linked ? `${(c.effective ?? []).filter((r) => r.allowed).length} / ${(c.effective ?? []).length} işlem açık` : 'Hesap yok: hiçbir işlem açık değil', 'pat-o-eff'),
            ...kv('Çoklu makine', c.multiMachineLevel ? `en çok ${c.multiMachineLevel} makine` : 'tek makine', 'pat-o-multi'),
            ...kv('Rozet', c.badgeActive ? 'Verildi' : 'Yok', 'pat-o-badge')),
            roleMismatch(c) ? h('div', { class: 'warnbox', 'data-testid': 'pat-mismatch' }, 'Hesap rolleri personel kartındaki rolle aynı değil. Yetkiyi hesap rolleri verir; "Roller ve görev profili" sekmesinden eşitleyin.') : null,
            c.legacyConflict ? h('div', { class: 'warnbox', 'data-testid': 'pat-conflict' }, 'PIN kimlik kaydı başka bir giriş hesabına bağlı: PIN ile giren kişi bu hesaba düşmez.') : null,
            c.legacyDuplicate ? h('div', { class: 'warnbox' }, 'Bu sicil eski kimlik kayıtlarında birden çok kez geçiyor; en eski kayıt kullanılıyor.') : null,
            c.banned ? h('div', { class: 'warnbox' }, 'Giriş hesabı giriş sisteminde engelli.') : null, selfNote));
    }
    // ---------------- GİRİŞ
    if (tab === 'giris') {
        const noIn = h('input', { type: 'text', 'data-testid': 'pat-username', value: c.employeeNo ?? '', maxlength: 32, placeholder: 'Sicil no' });
        const noWhy = reasonIn('pat-username-reason');
        body.push(panel('Kullanıcı adı (PIN girişinde sicil no)', 'pat-username-panel', h('div', { class: 'row' }, noIn, noWhy,
            btn('primary', 'pat-username-save', 'Sicili kaydet', () => { const r = need(noWhy); if (r) void act(() => deps.api.setUsername(id, noIn.value.trim(), r), (x) => (x?.changed === false ? 'Sicil zaten bu.' : 'Sicil değişti; PIN girişi yeni sicille yapılır.')); }, self)),
            h('div', { class: 'mut' }, 'Sicil değişince PIN girişinin okuduğu kimlik kaydı da birlikte değişir. Bir kez kullanılmış sicil başka kişiye verilemez.')));
        const pinIn = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', 'data-testid': 'pat-pin', placeholder: '4 haneli yeni PIN' });
        const pinWhy = reasonIn('pat-pin-reason');
        const hasPin = c.pinLogin === 'ACIK' || c.pinLogin === 'KILITLI' || c.pinLogin === 'KAPALI';
        body.push(panel('PIN ile giriş', 'pat-pin-panel', h('div', {}, pill(PIN_TR[c.pinLogin] ?? c.pinLogin, c.pinLogin === 'ACIK' ? 'ok' : c.pinLogin === 'YOK' || c.pinLogin === 'SICIL_YOK' ? 'warn' : 'bad'),
            c.pinSetAt ? h('span', { class: 'mut' }, ` · PIN verildi: ${dt(c.pinSetAt)}`) : null),
            c.employeeNo ? h('div', { class: 'row' }, pinIn, btn('primary', 'pat-pin-set', hasPin ? 'PIN’i sıfırla' : 'PIN tanımla', () => {
                if (!/^[0-9]{4}$/.test(pinIn.value)) { void go({ banner: { kind: 'error', text: 'PIN 4 rakamdan oluşmalıdır.' } }); return; }
                void act(() => deps.api.setPin(c.employeeNo, pinIn.value), hasPin ? 'PIN sıfırlandı; kilit kalktı.' : 'PIN tanımlandı.'); }, self || !c.active))
                : h('div', { class: 'warnbox' }, 'Sicil yok: önce kullanıcı adını (sicil) kaydedin.'),
            hasPin ? h('div', { class: 'row' }, pinWhy, btn('danger', 'pat-pin-disable', 'PIN girişini kapat', () => { const r = need(pinWhy); if (r) void act(() => deps.api.disablePin(id, r), 'PIN girişi kapatıldı; açık oturumlar sonlandırıldı. Yeniden açmak için yeni PIN verin.'); }, self)) : null,
            h('div', { class: 'row' }, btn('ghost', 'pat-badge-issue', c.badgeActive ? 'Rozeti değiştir (eskisi iptal olur)' : 'Rozet ver', () => void act(() => deps.api.issueBadge(id, !!c.badgeActive), 'Rozet verildi.', (v) => ({ secret: { title: 'Rozet kodu (QR olarak yazdırın):', value: v } })), self || !c.active),
                c.badgeActive ? btn('ghost', 'pat-badge-revoke', 'Rozeti iptal et', () => { const r = need(pinWhy); if (r) void act(() => deps.api.revokeBadge(c.badgeId, r), 'Rozet iptal edildi.'); }, self) : null),
            h('div', { class: 'mut' }, 'PIN hiçbir yerde gösterilmez ve saklanmaz; yalnız özeti tutulur. Önceki PIN tekrar verilemez.')));
        const mailIn = h('input', { type: 'email', 'data-testid': 'pat-email', value: c.email ?? '', placeholder: 'ad.soyad@kurutlu.com', maxlength: 254, class: 'grow' });
        const mailWhy = reasonIn('pat-email-reason');
        if (!c.linked) {
            const roleBoxes = (c.rolesCatalog ?? []).map((r) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', value: r, checked: (c.personnelRoles ?? []).map((x) => x.toUpperCase()).includes(r), 'data-testid': 'pat-new-role' }), roleTr(r)));
            const accSel = h('select', { 'data-testid': 'pat-account', class: 'grow' }, h('option', { value: '' }, '— hesap listesi yükleniyor —'));
            const linkWhy = reasonIn('pat-link-reason');
            body.push(panel('E-posta ile giriş', 'pat-email-panel', h('div', {}, pill('Giriş hesabı bağlı değil', 'warn')),
                h('h3', {}, 'Yeni e-posta hesabı aç'), h('div', { class: 'row' }, mailIn), h('div', { class: 'mut' }, 'Hesap rolleri (yetkiyi bunlar verir):'), h('div', { class: 'row' }, ...roleBoxes),
                h('div', { class: 'row' }, mailWhy, btn('primary', 'pat-email-create', 'E-posta hesabı aç', () => {
                    const r = need(mailWhy); if (!r) return;
                    const roles = [...host.querySelectorAll('[data-testid="pat-new-role"]')].filter((x) => x.checked).map((x) => x.value);
                    void act(() => deps.api.createEmailAccount(id, mailIn.value.trim(), roles, r), (x) => `E-posta hesabı açıldı${x.reusedPinAccount ? ' (PIN hesabına e-posta verildi; PIN girişi aynı kalır)' : ''}.${x.warnings?.length ? ` Uyarı: ${x.warnings.join(', ')}` : ''}`,
                        (x) => ({ secret: { title: `Geçici şifre · ${x.email}`, value: x.tempPassword } }));
                }, self || !c.active)),
                h('div', { class: 'mut' }, 'Kişinin PIN için açılmış hesabı varsa ikinci hesap açılmaz: aynı hesaba e-posta ve geçici şifre verilir.'),
                h('h3', {}, 'ya da var olan hesabı bağla'), h('div', { class: 'row' }, accSel, linkWhy, btn('ghost', 'pat-link', 'Seçili hesabı bağla', () => {
                    if (!accSel.value) { void go({ banner: { kind: 'error', text: 'Önce bir hesap seçin.' } }); return; }
                    const r = need(linkWhy); if (!r) return;
                    void act(async () => { await deps.api.link(id, accSel.value); try { await deps.api.sync(id, r); return null; } catch (e) { return trErr(e); } }, (w) => `Hesap bağlandı.${w ? ` PIN kaydı eşitlenemedi: ${w}` : ''}`);
                }, self))));
            void deps.api.linkableAccounts().then((rows) => { accSel.replaceChildren(h('option', { value: '' }, rows.length ? '— hesap seçin —' : 'Bağlanabilecek hesap yok'), ...rows.map((a) => h('option', { value: a.userId }, `${a.name} · ${(a.roles ?? []).map(roleTr).join(', ') || 'rol yok'}`))); }, () => { accSel.replaceChildren(h('option', { value: '' }, 'Hesap listesi okunamadı')); });
        }
        else {
            const pwWhy = reasonIn('pat-pw-reason');
            body.push(panel('E-posta ile giriş', 'pat-email-panel', h('div', {}, pill(`E-posta girişi: ${EMAIL_TR[c.emailLogin] ?? c.emailLogin}`, c.emailLogin === 'ACIK' ? 'ok' : 'warn'),
                h('span', { class: 'mut' }, ` · hesap: ${c.accountName ?? '—'}${c.email ? ` · ${c.email}` : ' · yalnız PIN hesabı (gerçek e-posta yok)'}${c.lastSignInAt ? ` · son giriş ${dt(c.lastSignInAt)}` : ''}`)),
                h('div', { class: 'row' }, mailIn, mailWhy, btn('primary', 'pat-email-set', c.email ? 'E-postayı değiştir' : 'E-posta tanımla', () => { const r = need(mailWhy); if (r) void act(() => deps.api.setEmail(id, mailIn.value.trim(), r), 'E-posta kaydedildi; PIN kaydı da eşitlendi. Açık oturumlar kapatıldı.'); }, self || !c.active)),
                h('div', { class: 'row' }, pwWhy,
                    btn('primary', 'pat-pw-reset', c.emailLogin === 'KAPALI' ? 'Geçici şifre ver (girişi aç)' : 'Geçici şifre ver (şifre yenile)', () => { const r = need(pwWhy); if (r) void act(() => deps.api.resetPassword(id, r), 'Geçici şifre verildi; açık oturumlar kapatıldı.', (x) => ({ secret: { title: `Geçici şifre · ${x.email}`, value: x.tempPassword } })); }, self || !c.email || !c.active),
                    c.emailLogin === 'ACIK' ? btn('danger', 'pat-email-close', 'E-posta girişini kapat', () => { const r = need(pwWhy); if (r) void act(() => deps.api.closeEmailLogin(id, r), 'E-posta girişi kapatıldı (PIN girişi etkilenmez).'); }, self || c.targetIsOwner) : null,
                    btn('ghost', 'pat-unlink', 'Hesap bağlantısını kaldır', () => { const r = need(pwWhy); if (r) void act(() => deps.api.link(id, null), 'Hesap bağlantısı kaldırıldı: kişi KMI\'de hiçbir işlem yapamaz.'); }, self)),
                h('div', { class: 'mut' }, 'Geçici şifre bir kez gösterilir; kişiye elden verin. E-posta girişini kapatmak şifreyi kimsenin bilmediği bir değerle değiştirir; PIN girişi aynı hesapla çalışmaya devam eder.')));
        }
        if (selfNote)
            body.push(selfNote);
    }
    // ---------------- ROLLER VE GÖREV PROFİLİ
    if (tab === 'roller') {
        const why = reasonIn('pat-roles-reason');
        const boxes = (c.rolesCatalog ?? []).map((r) => h('label', { class: 'chk' }, h('input', { type: 'checkbox', value: r, checked: (c.accountRoles ?? []).includes(r), 'data-testid': 'pat-role' }), roleTr(r)));
        body.push(panel('Hesap rolleri', 'pat-roles-panel', c.linked ? h('div', { class: 'row' }, ...boxes) : h('div', { class: 'warnbox' }, 'Giriş hesabı bağlı değil: önce "Giriş bilgileri" sekmesinden hesap açın ya da bağlayın.'),
            roleMismatch(c) ? h('div', { class: 'warnbox', 'data-testid': 'pat-mismatch' }, `Personel kartındaki rol: ${(c.personnelRoles ?? []).map(roleTr).join(', ') || '—'}. Kaydedince ikisi eşitlenir.`) : null,
            c.linked ? h('div', { class: 'row' }, why, btn('primary', 'pat-roles-save', 'Rolleri kaydet', () => {
                const r = need(why); if (!r) return;
                const roles = [...host.querySelectorAll('[data-testid="pat-role"]')].filter((x) => x.checked).map((x) => x.value);
                if (!roles.length) { void go({ banner: { kind: 'error', text: 'En az bir rol seçin.' } }); return; }
                void act(() => deps.api.setRoles(id, roles, r), 'Hesap rolleri kaydedildi (personel kartındaki rol de eşitlendi).');
            }, self)) : null, h('div', { class: 'mut' }, 'Rol değişikliği gerekçeyle iz kaydına yazılır. ADMIN rolünü yalnız ADMIN verebilir.')));
        const pWhy = reasonIn('pat-profile-reason');
        const pSel = h('select', { 'data-testid': 'pat-profile', class: 'grow' }, h('option', { value: '' }, '— görev profili seçin —'),
            ...(c.profilesCatalog ?? []).map((p) => h('option', { value: p.code }, `${p.name}${p.needsSecondOwner ? ' (ikinci owner onayı gerekir)' : ''}`)));
        body.push(panel('Görev profili', 'pat-profiles-panel',
            ...(c.profileRows ?? []).map((p) => { const w = reasonIn('pat-profile-row-reason'); return h('div', { class: 'line', 'data-testid': 'pat-profile-row', 'data-status': p.status }, h('div', {}, h('b', {}, p.name), ' ', pill(STATUS_TR[p.status] ?? p.status, p.status === 'ACTIVE' ? 'ok' : 'warn'), h('div', { class: 'mut' }, `${p.reason ?? ''} · ${p.requestedByName ?? '—'} · ${dt(p.requestedAt)}`)),
                h('div', { class: 'row' }, w, p.status === 'PENDING' && !p.requestedByMe ? btn('okb', 'pat-profile-approve', 'Onayla', () => { const r = need(w); if (r) void act(() => deps.api.decideProfile(p.id, true, r), 'Görev profili onaylandı.'); }) : null,
                    p.status === 'PENDING' && !p.requestedByMe ? btn('ghost', 'pat-profile-reject', 'Reddet', () => { const r = need(w); if (r) void act(() => deps.api.decideProfile(p.id, false, r), 'Görev profili reddedildi.'); }) : null,
                    btn('ghost', 'pat-profile-end', p.status === 'PENDING' ? 'Talebi geri çek' : 'Profili sonlandır', () => { const r = need(w); if (r) void act(() => deps.api.endProfile(p.id, r), 'Görev profili sona erdi.'); }, self))); }),
            (c.profileRows ?? []).length ? null : h('div', { class: 'mut', 'data-testid': 'pat-profile-empty' }, 'Görev profili yok.'),
            h('div', { class: 'row' }, pSel, pWhy, btn('primary', 'pat-profile-assign', 'Profil ver', () => { if (!pSel.value) { void go({ banner: { kind: 'error', text: 'Önce bir görev profili seçin.' } }); return; } const r = need(pWhy); if (r) void act(() => deps.api.assignProfile(id, pSel.value, r), 'Görev profili kaydedildi (kritik yetki içeriyorsa diğer owner onaylayınca geçerli olur).'); }, self)),
            h('div', { class: 'mut' }, 'Kritik yetki içeren profil, talebi açan dışındaki owner onaylayınca geçerli olur.')));
    }
    // ---------------- KİŞİSEL İZİN / YASAK
    if (tab === 'izinler') {
        const rows = (c.overrides ?? []).map((o) => { const w = reasonIn('pat-ov-row-reason'); return h('div', { class: 'line', 'data-testid': 'pat-ov', 'data-status': o.status, 'data-effect': o.effect },
            h('div', {}, pill(o.effect === 'ALLOW' ? 'İZİN' : 'YASAK', o.effect === 'ALLOW' ? 'ok' : 'bad'), ' ', h('b', {}, actTr(o.code)), h('span', { class: 'mut' }, ` (${o.code})`), ' ', pill(STATUS_TR[o.status] ?? o.status, o.status === 'ACTIVE' ? 'ok' : 'warn'),
                h('div', { class: 'mut' }, `${SCOPE_TR[o.scope] ?? o.scope}${o.expiresAt ? ` · bitiş ${dt(o.expiresAt)}` : ' · süresiz'} · ${o.reason ?? ''} · ${o.requestedByName ?? '—'}`)),
            h('div', { class: 'row' }, w, o.status === 'PENDING' && !o.requestedByMe ? btn('okb', 'pat-ov-approve', 'Onayla', () => { const r = need(w); if (r) void act(() => deps.api.decideOverride(o.id, true, r), 'Kişisel izin onaylandı.'); }) : null,
                o.status === 'PENDING' && !o.requestedByMe ? btn('ghost', 'pat-ov-reject', 'Reddet', () => { const r = need(w); if (r) void act(() => deps.api.decideOverride(o.id, false, r), 'Kişisel izin reddedildi.'); }) : null,
                o.status === 'PENDING' && o.requestedByMe ? h('span', { class: 'mut' }, 'Diğer owner onaylamalı') : null,
                btn('ghost', 'pat-ov-revoke', 'Kaldır', () => { const r = need(w); if (r) void act(() => deps.api.revokeOverride(o.id, r), 'Kaldırıldı (iz kaydında kalır).'); }, self))); });
        const legacy = (c.legacyDenials ?? []).map((d) => { const w = reasonIn('pat-den-reason'); return h('div', { class: 'line', 'data-testid': 'pat-legacy-deny' }, h('div', {}, pill('YASAK', 'bad'), ' ', h('b', {}, actTr(d.code)), h('div', { class: 'mut' }, `${d.reason ?? ''} · ${dt(d.deniedAt)} · eski yasak kaydı`)),
            h('div', { class: 'row' }, w, btn('ghost', 'pat-den-lift', 'Yasağı kaldır', () => { const r = need(w); if (r) void act(() => deps.api.liftDenial(d.id, r), 'Yasak kaldırıldı.'); }, self))); });
        const aSel = h('select', { 'data-testid': 'pat-ov-action', class: 'grow' }, h('option', { value: '' }, '— işlem seçin —'),
            ...(c.actionsCatalog ?? []).filter((a) => a.risk !== 'SYSTEM_ONLY').map((a) => h('option', { value: a.code }, `${actTr(a.code)} · ${PERSONAL_TR[a.personalAllow] ?? ''}`)));
        const eSel = h('select', { 'data-testid': 'pat-ov-effect' }, h('option', { value: 'ALLOW' }, 'İzin ver'), h('option', { value: 'DENY' }, 'Yasakla'));
        const sSel = h('select', { 'data-testid': 'pat-ov-scope' }, ...['FACTORY', 'DEPARTMENT', 'ASSIGNED', 'SELF', 'UNITS'].map((s) => h('option', { value: s }, SCOPE_TR[s])));
        const until = h('input', { type: 'date', 'data-testid': 'pat-ov-until' });
        const why = reasonIn('pat-ov-reason');
        body.push(panel('Kişisel izin ve yasaklar', 'pat-ov-panel', ...rows, ...legacy, rows.length + legacy.length ? null : h('div', { class: 'mut', 'data-testid': 'pat-ov-empty' }, 'Kişisel izin ya da yasak yok.')),
            panel('Yeni kişisel izin / yasak', 'pat-ov-new', h('div', { class: 'g2' }, aSel, eSel, sSel, h('label', { class: 'mut' }, 'Bitiş (boş = süresiz) ', until)), h('div', { class: 'row' }, why, btn('primary', 'pat-ov-save', 'Kaydet', () => {
                if (!aSel.value) { void go({ banner: { kind: 'error', text: 'Önce bir işlem seçin.' } }); return; }
                const r = need(why); if (!r) return;
                const exp = until.value ? new Date(`${until.value}T23:59:59+03:00`).toISOString() : null;
                void act(() => deps.api.requestOverride(id, aSel.value, eSel.value, sSel.value, exp, r), eSel.value === 'DENY' ? 'Yasak hemen geçerli.' : 'Kaydedildi (ikinci owner onayı gerekiyorsa "Onay bekliyor" görünür).');
            }, self)), h('div', { class: 'mut' }, 'Yasak her zaman izinden önce gelir ve owner için de geçerlidir. Sistem düzeyindeki işlemler (yetki yönetimi gibi) kişisel izinle verilemez.')));
    }
    // ---------------- ETKİN YETKİLER
    if (tab === 'etkin') {
        const mode = state.eff ?? 'all';
        const q = h('input', { type: 'search', placeholder: 'İşlem ara', 'data-testid': 'pat-eff-q', value: state.q ?? '', class: 'grow' });
        const list = effectiveFilter(c.effective ?? [], mode, state.q);
        const filt = (k, label) => h('button', { type: 'button', class: mode === k ? 'primary' : 'ghost', 'data-testid': `pat-eff-${k}`, onClick: () => void go({ tab, eff: k, q: q.value }) }, label);
        q.addEventListener('change', () => void go({ tab, eff: mode, q: q.value }));
        body.push(panel('Etkin yetkiler (sunucunun kararı)', 'pat-eff-panel', c.linked ? h('div', { class: 'row' }, filt('all', 'Tümü'), filt('yes', 'Açık'), filt('no', 'Kapalı'), q) : h('div', { class: 'warnbox' }, 'Giriş hesabı yok: kişi hiçbir işlem yapamaz.'),
            c.linked ? h('div', { class: 'pp-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'İşlem'), h('th', {}, 'Durum'), h('th', {}, 'Nereden'), h('th', {}, 'Kapsam'))),
                h('tbody', {}, ...list.map((r) => h('tr', { 'data-testid': 'pat-eff-row', 'data-allowed': String(r.allowed) }, h('td', {}, actTr(r.code), h('div', { class: 'mut' }, r.code)), h('td', {}, pill(r.allowed ? 'Açık' : 'Kapalı', r.allowed ? 'ok' : 'bad')),
                    h('td', {}, SOURCE_TR[r.source] ?? (String(r.source).startsWith('PIN_') ? 'PIN değişimi bekliyor' : r.source)), h('td', {}, r.allowed ? (SCOPE_TR[r.scope] ?? r.scope ?? '—') : '—')))))) : null,
            h('div', { class: 'mut' }, 'Bu liste her açılışta sunucunun yetki kararından hesaplanır (yasak › owner › kişisel izin › rol › görev profili › bölüm). Buradan değiştirilmez; değiştirmek için ilgili sekmeyi kullanın.')));
    }
    // ---------------- MODÜL İZİNLERİ
    if (tab === 'moduller') {
        const rows = (c.grants ?? []).map((g) => { const w = reasonIn('pat-gr-row-reason'); return h('div', { class: 'line', 'data-testid': 'pat-grant' }, h('div', {}, h('b', {}, `${g.module} · ${(c.verbs ?? []).find((v) => v.code === g.verb)?.label ?? g.verb}`), g.recordScope ? ` · kayıt: ${g.recordScope}` : '', g.fieldScope ? ` · alan: ${g.fieldScope}` : '', h('div', { class: 'mut' }, `${g.reason ?? ''} · ${dt(g.grantedAt)}`)),
            h('div', { class: 'row' }, w, btn('ghost', 'pat-gr-revoke', 'Geri al', () => { const r = need(w); if (r) void act(() => deps.api.revokeGrant(g.id, r), 'İzin geri alındı (iz kaydında kalır).'); }, self))); });
        const m = h('input', { list: 'pat-modules', 'data-testid': 'pat-gr-module', placeholder: 'Modül (ör. COST)', maxlength: 40 });
        const dl = h('datalist', { id: 'pat-modules' }, ...['COST', 'PRICING', 'PROFITABILITY', 'PURCHASING', 'ACCOUNTING', 'PERSONNEL', 'BONUS', 'PRODUCT_MASTER', 'DOCUMENTS', 'ORDERS'].map((x) => h('option', { value: x })));
        const v = h('select', { 'data-testid': 'pat-gr-verb' }, ...(c.verbs ?? []).map((x) => h('option', { value: x.code }, x.label)));
        const rec = h('input', { 'data-testid': 'pat-gr-record', placeholder: 'Kayıt kapsamı (boş = tümü)', maxlength: 80 });
        const fld = h('input', { 'data-testid': 'pat-gr-field', placeholder: 'Hassas alan (boş = yok)', maxlength: 40 });
        const why = reasonIn('pat-gr-reason');
        body.push(panel('Modül izinleri (maliyet, fiyat, maaş gibi hassas veriler)', 'pat-gr-panel', c.linked ? null : h('div', { class: 'warnbox' }, 'Giriş hesabı yok: modül izni hesaba verilir.'), ...rows,
            c.linked && !rows.length ? h('div', { class: 'mut', 'data-testid': 'pat-gr-empty' }, 'Modül izni yok.') : null,
            c.linked ? h('div', { class: 'g2' }, m, dl, v, rec, fld) : null,
            c.linked ? h('div', { class: 'row' }, why, btn('primary', 'pat-gr-save', 'İzin ver', () => { if (!m.value.trim()) { void go({ banner: { kind: 'error', text: 'Modül yazın.' } }); return; } const r = need(why); if (r) void act(() => deps.api.grant(c.authUserId, m.value.trim().toUpperCase(), v.value, r, rec.value.trim(), fld.value.trim().toUpperCase()), 'İzin verildi.'); }, self)) : null,
            h('div', { class: 'mut' }, 'Aynı izinler Yönetim › Yetki Yönetimi ekranında da görünür; iki ekran aynı kaydı kullanır.')));
    }
    // ---------------- MAKİNE VE VARDİYA
    if (tab === 'makine') {
        const sh = h('select', { 'data-testid': 'pat-shift' }, h('option', { value: '' }, '— vardiya yok —'), ...(c.shifts ?? []).map((s) => h('option', { value: s.code, selected: s.code === c.shiftCode ? 'selected' : undefined }, `${s.code}${s.production ? '' : ' (ofis)'}`)));
        const lv = h('select', { 'data-testid': 'pat-multi' }, h('option', { value: '' }, 'Tek makine (yetki yok)'), ...[2, 3].map((n) => h('option', { value: String(n), selected: c.multiMachineLevel === n ? 'selected' : undefined }, `En çok ${n} makine`)));
        const why = reasonIn('pat-multi-reason');
        body.push(panel('Vardiya', 'pat-shift-panel', h('div', { class: 'row' }, sh, btn('primary', 'pat-shift-save', 'Vardiyayı kaydet', () => void act(() => deps.api.setShift(id, sh.value || null), 'Vardiya kaydedildi.'), self))),
            panel('Çoklu makine yetkisi', 'pat-multi-panel', h('div', { class: 'row' }, lv, why, btn('primary', 'pat-multi-save', 'Kaydet', () => { const r = need(why); if (!r) return; void act(() => (lv.value ? deps.api.grantMulti(id, Number(lv.value), r) : deps.api.revokeMulti(id, r)), lv.value ? 'Çoklu makine yetkisi verildi.' : 'Çoklu makine yetkisi kaldırıldı.'); }, self))),
            panel('Diğer', 'pat-other-panel', h('div', { class: 'row' },
                h('a', { class: 'btn ghost', href: deps.hrefFor('yetki'), 'data-testid': 'pat-go-machines' }, 'Makine yetkileri ve eşleştirme ›'),
                h('a', { class: 'btn ghost', href: deps.hrefFor('kamera-erisimi'), 'data-testid': 'pat-go-camera' }, 'Kamera erişimi ›'),
                h('a', { class: 'btn ghost', href: '#/personel-makine' }, 'Personel – Makine eşleştirme ekranı ›'))));
    }
    // ---------------- GEÇMİŞ
    if (tab === 'gecmis') {
        body.push(panel('Yetki ve giriş geçmişi', 'pat-history', (c.history ?? []).length ? h('div', { class: 'pp-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Zaman'), h('th', {}, 'Olay'), h('th', {}, 'Yapan'), h('th', {}, 'Gerekçe'))),
            h('tbody', {}, ...c.history.map((x) => h('tr', { 'data-testid': 'pat-hist-row' }, h('td', {}, dt(x.at)), h('td', {}, EVENT_TR[x.event] ?? x.event, x.code ? h('div', { class: 'mut' }, actTr(x.code)) : null), h('td', {}, x.actor ?? '—'), h('td', {}, x.reason ?? '—'))))))
            : h('div', { class: 'mut', 'data-testid': 'pat-hist-empty' }, 'Kayıtlı değişiklik yok.'), h('div', { class: 'mut' }, 'Şifre ve PIN değerleri iz kaydına yazılmaz.')));
    }
    host.replaceChildren(h('div', { class: 'pat', 'data-testid': 'pat-root', 'data-tab': tab }, h('style', {}, CSS), tabs, banner, secret, ...body));
}
