// KMI r47 · "Bu telefonda hatırla": yalnız e-posta girişinde ve kişinin açık isteğiyle, SÜRELİ. Tablet/kiosk ve Sicil+PIN oturumlarında hiç kullanılmaz (çağıran denetler).
export const REMEMBER_KEY = 'kmi-next.remembered';
export const REMEMBER_DAYS = 7;
const store = () => { try {
    return globalThis.localStorage ?? null;
}
catch {
    return null;
} };
/** { state: 'NONE' | 'ACTIVE' | 'EXPIRED', session?, until? } — bozuk kayıt NONE sayılır. */
export function readRemembered(now = Date.now(), s = store()) {
    try {
        const r = JSON.parse(s?.getItem(REMEMBER_KEY) ?? 'null');
        if (!r || !r.session?.accessToken || !r.session.refreshToken || !r.session.user?.id || !Number.isFinite(r.until))
            return { state: 'NONE' };
        // ileri alınmış süre (elle değiştirme / saat oynaması) güvenilmez
        return { state: now < r.until && r.until - now <= REMEMBER_DAYS * 86400000 + 60000 ? 'ACTIVE' : 'EXPIRED', session: r.session, until: r.until };
    }
    catch {
        return { state: 'NONE' };
    }
}
export function startRemember(session, now = Date.now(), s = store()) {
    try {
        s?.setItem(REMEMBER_KEY, JSON.stringify({ session, until: now + REMEMBER_DAYS * 86400000 }));
    }
    catch { /* depolama kapalı: hatırlanmaz */ }
}
export function forget(s = store()) { try {
    s?.removeItem(REMEMBER_KEY);
}
catch { /* yok */ } }
/** Yenilenen anahtarları aynı kişinin hatırlanan kaydına yazar; süre UZAMAZ. */
export function updateRemembered(session, now = Date.now(), s = store()) {
    const r = readRemembered(now, s);
    if (r.state !== 'ACTIVE' || r.session.user.id !== session?.user?.id)
        return;
    try {
        s.setItem(REMEMBER_KEY, JSON.stringify({ session, until: r.until }));
    }
    catch { /* yok */ }
}
/** Başka sekme anahtarı yenilediyse bu sekme onu devralır (eski anahtarı sunmak oturumu tümden kapattırır). */
export function adoptRemembered(current, now = Date.now(), s = store()) {
    const r = readRemembered(now, s);
    if (!current || r.state !== 'ACTIVE' || r.session.user.id !== current.user?.id || r.session.refreshToken === current.refreshToken)
        return false;
    current.accessToken = r.session.accessToken;
    current.refreshToken = r.session.refreshToken;
    return true;
}
/** JWT'nin süresi dolmamış mı (30 sn pay). Okunamazsa false. */
export function tokenAlive(jwt, now = Date.now()) {
    try {
        return JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 > now + 30000;
    }
    catch {
        return false;
    }
}
