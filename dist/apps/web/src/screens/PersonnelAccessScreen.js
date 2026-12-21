// KMI NEXT — Personel Erişimi: kim hangi hesapla giriyor, hangi vardiyada, kaç makineyi birlikte kullanabilir.
// Bu ekran gerçek kullanıcıya geçişin yönetim yoludur (hesap bağlama elle SQL gerektirmesin). Hiçbir şey ad benzerliğiyle EŞLEŞTİRİLMEZ:
// hesabı yönetici açıkça seçer ve seçtiği hesabın rolleri yanında görünür. Yetki sunucuda (PERSONNEL_LOGIN_LINK / WORK_ORDER_ASSIGN_MACHINE /
// WORK_ORDER_MULTI_MACHINE_ASSIGN); burada olmayan yetkinin düğmeleri hiç gösterilmez. Maaş / prim katsayısı bu ekranda yoktur.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { errorText, isSetupPending } from '../errorText.js';
import { setupPending } from '../ds.js';
const CSS = `
.pa{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:12px;max-width:760px;margin:0 auto;box-sizing:border-box;color:#e2e8f0}
.pa h1{color:#fff;font-size:20px}
.pa button{min-height:44px;font-size:15px;font-weight:700;border-radius:10px;border:0;padding:0 14px;cursor:pointer}
.pa select,.pa input{min-height:44px;font-size:16px;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;padding:0 10px;box-sizing:border-box;width:100%}
.pa .card{background:linear-gradient(180deg,#111c2e,#0f172a);border:1px solid #1e293b;border-radius:14px;padding:14px;margin:10px 0;color:#e2e8f0}
.pa .chip{display:inline-block;padding:2px 9px;border-radius:999px;font-weight:800;font-size:11px;margin:2px 4px 2px 0;background:#1e293b;color:#e6edf7}
.pa .ok{background:#14532d;color:#bbf7d0}.pa .warn{background:#78350f;color:#fde68a}.pa .bad{background:#7f1d1d;color:#fecaca}.pa .info{background:#1e3a8a;color:#dbeafe}
.pa .card.bad{background:#7f1d1d;color:#fecaca;border-color:#991b1b}.pa .card.warn{background:#78350f;color:#fde68a;border-color:#92400e}
.pa .primary{background:#1d4ed8;color:#fff}.pa .ghost{background:#1e293b;color:#e2e8f0}
.pa .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pa .grid{display:grid;gap:8px;margin-top:8px}
.pa label{color:#cbd5e1;font-size:12px}
`;
const rid = () => Math.random().toString(36).slice(2);
export async function renderPersonnelAccessScreen(container, api, state = {}) {
    const go = (s) => renderPersonnelAccessScreen(container, api, s);
    let ov;
    let accounts = [];
    try {
        ov = await api.overview();
        if (ov.canLink)
            accounts = await api.accounts();
    }
    catch (e) {
        mount(container, h('div', { class: 'pa', 'data-testid': 'pa-root' }, h('style', {}, CSS), h('div', { class: 'card bad', 'data-testid': 'pa-error' }, `Yüklenemedi: ${errorText(e)}`)));
        return;
    }
    let creds = new Map();
    let operatorSetupPending = false;
    if (api.operator && ov.canLink) {
        try {
            creds = new Map((await api.operator.overview()).map((c) => [c.personnelId, c]));
        }
        catch (e) {
            operatorSetupPending = isSetupPending(e); /* otherwise the section shows an empty state */
        }
    }
    let busy = false;
    const act = async (fn, ok, keepOpen) => {
        if (busy)
            return;
        busy = true;
        container.querySelectorAll('.pa button').forEach((b) => (b.disabled = true));
        try {
            await fn();
            await go({ banner: { kind: 'info', text: ok } });
        }
        catch (e) {
            await go({ banner: { kind: 'error', text: errorText(e) }, open: keepOpen });
        }
    };
    const roleMismatch = (p) => p.linked && p.roles.length > 0 && !p.roles.some((r) => p.accountRoles.includes(r));
    const operatorSection = (p) => {
        const op = api.operator;
        if (!op || !ov.canLink || !p.roles.includes('OPERATOR'))
            return null;
        if (operatorSetupPending)
            return h('div', { 'data-testid': 'pa-operator' }, setupPending('Operatör girişi (sicil + rozet + PIN)', 'Operatör girişi henüz kurulmadı. E-posta ile giriş çalışmaya devam eder; mevcut hesaplar ve kayıtlar etkilenmedi.'));
        const c = creds.get(p.id);
        const pinIn = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', placeholder: '4 haneli yeni PIN', 'data-testid': 'pa-op-pin' });
        const why = h('input', { type: 'text', placeholder: c?.hasPin ? 'Gerekçe (PIN sıfırlama / iptal için zorunlu)' : 'Gerekçe (iptal / kapatma için)', 'data-testid': 'pa-op-reason' });
        const needReason = () => { const r = why.value.trim(); if (r.length < 5) {
            void go({ banner: { kind: 'error', text: 'Gerekçe zorunlu (en az 5 karakter).' }, open: p.id });
            return null;
        } return r; };
        const locked = c?.lockedUntil ? `kilitli (${new Date(c.lockedUntil).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}'e kadar)` : null;
        return h('div', { class: 'grid', 'data-testid': 'pa-operator' }, h('strong', {}, 'Operatör girişi (sicil + rozet + PIN)'), h('div', {}, h('span', { class: `chip ${p.employeeNo ? 'ok' : 'bad'}` }, p.employeeNo ? `sicil ${p.employeeNo}` : 'sicil yok — önce sicil girilmeli'), h('span', { class: `chip ${c?.hasPin && c.accessActive ? 'ok' : 'warn'}`, 'data-testid': 'pa-op-pin-chip' }, c?.hasPin ? (c.accessActive ? 'PIN tanımlı' : 'erişim kapalı') : 'PIN yok'), h('span', { class: `chip ${c?.activeBadgeId ? 'ok' : 'info'}`, 'data-testid': 'pa-op-badge-chip' }, c?.activeBadgeId ? 'rozet verildi' : 'rozet yok'), locked ? h('span', { class: 'chip bad' }, locked) : null), state.secret && state.secret.personId === p.id
            ? h('div', { class: 'card warn', 'data-testid': 'pa-op-secret' }, h('div', {}, 'Rozet kodu (bir kez gösterilir, sistemde saklanmaz — QR olarak yazdırın):'), h('code', { style: 'font-size:16px;word-break:break-all;font-weight:800' }, state.secret.value))
            : null, pinIn, why, h('button', { type: 'button', class: 'primary', 'data-testid': 'pa-op-setpin', onClick: () => {
                const reason = c?.hasPin ? needReason() : (why.value.trim() || null);
                if (c?.hasPin && !reason)
                    return;
                void act(() => op.setPin(p.id, pinIn.value, reason), c?.hasPin ? 'PIN sıfırlandı; kilit kalktı.' : 'PIN tanımlandı.', p.id);
            } }, c?.hasPin ? 'PIN’i sıfırla' : 'PIN tanımla'), h('button', { type: 'button', class: 'ghost', 'data-testid': 'pa-op-issue', onClick: () => {
                container.querySelectorAll('.pa button').forEach((b) => (b.disabled = true));
                op.issueBadge(p.id, null, !!c?.activeBadgeId).then((v) => go({ banner: { kind: 'info', text: 'Rozet verildi.' }, open: p.id, secret: { personId: p.id, value: v } }), (e) => go({ banner: { kind: 'error', text: errorText(e) }, open: p.id }));
            } }, c?.activeBadgeId ? 'Rozeti değiştir (eskisi iptal olur)' : 'Rozet ver'), c?.activeBadgeId ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'pa-op-revoke', onClick: () => { const r = needReason(); if (r)
                void act(() => op.revokeBadge(c.activeBadgeId, r), 'Rozet iptal edildi.', p.id); } }, 'Rozeti iptal et') : null, c?.hasPin && c.accessActive ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'pa-op-deactivate', onClick: () => { const r = needReason(); if (r)
                void act(() => op.deactivate(p.id, r), 'Operatör erişimi kapatıldı.', p.id); } }, 'Operatör erişimini kapat') : null);
    };
    const card = (p) => {
        const open = state.open === p.id;
        const accSel = h('select', { 'data-testid': 'pa-account' }, h('option', { value: '' }, '— hesap seçin —'), ...accounts.map((a) => h('option', { value: a.userId }, `${a.name} · ${a.roles.join(', ') || 'rol yok'}`)));
        const shiftSel = h('select', { 'data-testid': 'pa-shift' }, h('option', { value: '' }, '— vardiya yok —'), ...ov.shifts.map((s) => h('option', { value: s.code, selected: p.shiftCode === s.code ? 'selected' : undefined }, `${s.code}${s.production ? '' : ' (ofis)'}`)));
        const lvlSel = h('select', { 'data-testid': 'pa-multi-level' }, h('option', { value: '' }, 'Tek makine (yetki yok)'), h('option', { value: '2' }, 'En çok 2 makine'), h('option', { value: '3' }, 'En çok 3 makine'));
        const reasonIn = h('input', { type: 'text', 'data-testid': 'pa-multi-reason', placeholder: 'Gerekçe (zorunlu)' });
        return h('div', { class: 'card', 'data-testid': 'pa-person', 'data-person': p.id }, h('div', { class: 'row', style: 'justify-content:space-between' }, h('strong', { style: 'font-size:18px' }, p.name), h('span', { class: `chip ${p.active ? 'ok' : 'warn'}` }, p.active ? 'aktif' : 'pasif')), h('div', {}, h('span', { class: 'chip info' }, p.roles.join(', ') || 'rol yok'), p.employeeNo ? h('span', { class: 'chip info' }, `sicil ${p.employeeNo}`) : null, h('span', { class: `chip ${p.shiftCode ? 'ok' : 'warn'}`, 'data-testid': 'pa-shift-chip' }, p.shiftCode ?? 'vardiya yok'), h('span', { class: `chip ${p.multiMachineLevel ? 'ok' : 'info'}`, 'data-testid': 'pa-multi-chip' }, p.multiMachineLevel ? `${p.multiMachineLevel} makine yetkisi` : '1 makine')), p.linked
            ? h('div', {}, h('span', { class: 'chip ok', 'data-testid': 'pa-linked' }, `Hesap: ${p.accountName ?? '—'}`), p.accountRoles.map((r) => h('span', { class: 'chip info' }, r)), roleMismatch(p) ? h('div', { class: 'chip bad', 'data-testid': 'pa-role-mismatch' }, 'Hesabın rolleri personelin rolüyle uyuşmuyor') : null)
            : h('div', { class: 'chip warn', 'data-testid': 'pa-unlinked' }, p.active ? 'Hesap bağlı değil — giriş yapamaz' : 'Hesap bağlı değil'), h('div', { class: 'row', style: 'margin-top:6px' }, h('button', { type: 'button', class: 'ghost', 'data-testid': 'pa-toggle', onClick: () => void go({ open: open ? null : p.id }) }, open ? 'Kapat' : 'Düzenle'),
            // r73: aynı kişinin bütün giriş ve yetki ayarları personel pasaportunda (owner); bu ekran aynen çalışmaya devam eder
            h('a', { class: 'chip info', style: 'min-height:36px;display:inline-flex;align-items:center;text-decoration:none;font-size:13px', 'data-testid': 'pa-passport', href: `#/kart?t=PERSONNEL&id=${encodeURIComponent(p.id)}&s=erisim-giris` }, 'Pasaportta yetki ve giriş (owner) ›')), open
            ? h('div', { class: 'grid', 'data-testid': 'pa-edit' }, ov.canLink
                ? (p.linked
                    ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'pa-unlink', onClick: () => void act(() => api.link(p.id, null), 'Hesap bağlantısı kaldırıldı.', p.id) }, 'Hesap bağlantısını kaldır')
                    : h('div', { class: 'grid' }, accSel, h('button', { type: 'button', class: 'primary', 'data-testid': 'pa-link', onClick: () => {
                            if (!accSel.value) {
                                void go({ banner: { kind: 'error', text: 'Önce bir hesap seçin.' }, open: p.id });
                                return;
                            }
                            void act(() => api.link(p.id, accSel.value), 'Hesap bağlandı.', p.id);
                        } }, 'Seçili hesabı bağla')))
                : h('div', { class: 'chip warn' }, 'Hesap bağlama yetkiniz yok'), ov.canShift
                ? h('div', { class: 'grid' }, shiftSel, h('button', { type: 'button', class: 'primary', 'data-testid': 'pa-shift-save', onClick: () => void act(() => api.setShift(p.id, shiftSel.value || null), 'Vardiya kaydedildi.', p.id) }, 'Vardiyayı kaydet'))
                : h('div', { class: 'chip warn' }, 'Vardiya atama yetkiniz yok'), operatorSection(p), ov.canMulti && p.roles.includes('OPERATOR')
                ? h('div', { class: 'grid' }, lvlSel, reasonIn, h('button', { type: 'button', class: 'primary', 'data-testid': 'pa-multi-save', onClick: () => {
                        const reason = reasonIn.value.trim();
                        if (!reason) {
                            void go({ banner: { kind: 'error', text: 'Gerekçe zorunlu.' }, open: p.id });
                            return;
                        }
                        if (!lvlSel.value)
                            void act(() => api.revokeMulti(p.id, reason), 'Çoklu makine yetkisi kaldırıldı.', p.id);
                        else
                            void act(() => api.grantMulti(p.id, Number(lvlSel.value), reason), 'Çoklu makine yetkisi verildi.', p.id);
                    } }, 'Çoklu makine yetkisini kaydet'))
                : null)
            : null);
    };
    const people = ov.people;
    mount(container, h('div', { class: 'pa', 'data-testid': 'pa-root' }, h('style', {}, CSS), h('h1', {}, 'Personel Erişimi'), h('p', { style: 'color:#94a3b8' }, 'Hesap bağlama, vardiya ve çoklu makine yetkisi. Eşleştirme ad benzerliğiyle yapılmaz; hesabı siz seçersiniz.'), state.banner ? h('div', { class: `card ${state.banner.kind === 'error' ? 'bad' : 'ok'}`, 'data-testid': 'pa-banner', 'data-kind': state.banner.kind }, state.banner.text) : null, h('div', { 'data-testid': 'pa-summary', style: 'color:#cbd5e1;font-size:13px' }, `${people.filter((p) => p.active).length} aktif · ${people.filter((p) => p.active && !p.linked).length} hesabı bağlı değil`), ...people.map(card)));
}
