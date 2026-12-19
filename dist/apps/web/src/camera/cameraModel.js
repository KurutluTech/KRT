// KMI r26 · Kamera Merkezi — saf (DOM'suz) model: kategori, ızgara, yetki kutuları ↔ sunucu kuralları, NFC adresi.
// Buradaki hiçbir şey yetki VERMEZ; yalnız ekranı sunucunun kararına göre çizer. Karar her zaman veritabanındadır (camera_* RPC'leri).
export const CATEGORIES = [
    { key: 'INDOOR', label: 'Bina içi' },
    { key: 'OUTDOOR', label: 'Bina dışı' },
    { key: 'CNC_INTERNAL', label: 'CNC içi' },
];
export const CATEGORY_TR = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));
export const ACTION_LABELS = [
    { key: 'view', label: 'Canlı izleme' },
    { key: 'ptz', label: 'PTZ kontrolü (döndürme / zoom)' },
    { key: 'sketch_view', label: 'Kroki izleme' },
    { key: 'sketch_edit', label: 'Kroki düzenleme' },
    { key: 'edit', label: 'Kamera düzenleme (ad, numara, makine, gizleme)' },
    { key: 'manage', label: 'Kamera yetkilerini yönetme' },
];
/** Aynı anda canlı oynatılabilecek en çok kamera: zayıf bilgisayar / telefon 4, güçlü bilgisayar 9. Köprü de ayrıca sınırlar. */
/** iPhone Safari canlı fMP4'ü (MSE yok / akış kısıtlı) güvenle oynatmaz: kamera görüntüsü saniyede bir yenilenen kare olarak gösterilir. */
export const isNoLiveVideo = (ua = '') => /iPhone|iPod/i.test(ua);
export function liveLimit(env = {}) {
    if (env.noLive) return 0;
    const cores = Number.isFinite(env.cores) ? env.cores : 4;
    if (env.mobile) return 4;
    return cores <= 4 ? 4 : 9;
}
export const GRID_SIZES = [1, 4, 9, 16];
/** r42 · ızgarada 'Hepsi': o anki süzgece uyan bütün kameralar tek ekranda (sayfa yok). */
export const GRID_ALL = 0;
export function gridOptions(limit) { return GRID_SIZES.map((n) => ({ n, liveCount: Math.min(n, limit), snapshotCount: Math.max(0, n - limit) })); }
export const gridColumns = (n) => Math.ceil(Math.sqrt(n));
export function pageOf(list, n, page) {
    if (n === GRID_ALL) return { page: 0, pages: 1, items: list.slice() };
    const pages = Math.max(1, Math.ceil(list.length / n));
    const p = Math.min(Math.max(0, page), pages - 1);
    return { page: p, pages, items: list.slice(p * n, p * n + n) };
}
/** Izgara kutusu görüntü kipi: ilk `limit` kutu canlı, kalanı anlık kare. Büyük görünüm her zaman canlıdır. */
export const tileMode = (index, limit) => (index < limit ? 'LIVE' : 'SNAPSHOT');
export function filterCameras(list, { category = null, q = '', source = null } = {}) {
    const s = String(q ?? '').trim().toLocaleLowerCase('tr-TR');
    return list.filter((c) => (!source || sourceOf(c) === source) && (!category || c.category === category) && (!s || String(c.cameraNo ?? '') === s || (c.name ?? '').toLocaleLowerCase('tr-TR').includes(s) || (c.code ?? '').toLowerCase().includes(s)));
}
// ------------------------------------------------------------------ yetki kutuları ↔ sunucu kuralları
export function emptyAccess() {
    return { enabled: false, all: false, categories: { INDOOR: false, OUTDOOR: false, CNC_INTERNAL: false }, assigned: false, allow: [], deny: [], actions: { view: false, ptz: false, edit: false, sketch_view: false, sketch_edit: false, manage: false } };
}
/** camera_access_get sonucu → ekran durumu */
export function accessFromServer(d) {
    const a = emptyAccess();
    if (!d) return a;
    a.enabled = !!d.enabled;
    const camel = (k) => k.replace(/_([a-z])/g, (_, c) => c.toUpperCase());   // data-client JSON anahtarlarını camelCase'e çevirir (sketch_view → sketchView)
    for (const k of Object.keys(a.actions)) a.actions[k] = !!(d.actions?.[k] ?? d.actions?.[camel(k)]);
    for (const r of d.rules ?? []) {
        if (r.effect === 'DENY' && r.kind === 'CAMERA') a.deny.push(r.cameraId ?? r.camera_id);
        else if (r.effect !== 'DENY') {
            if (r.kind === 'ALL') a.all = true;
            else if (r.kind === 'CATEGORY' && r.category in a.categories) a.categories[r.category] = true;
            else if (r.kind === 'MACHINE_ASSIGNED') a.assigned = true;
            else if (r.kind === 'CAMERA') a.allow.push(r.cameraId ?? r.camera_id);
        }
    }
    return a;
}
/** ekran durumu → camera_access_set argümanları. Ana anahtar kapalıysa bile kurallar saklanır (tekrar açınca geri gelir) ama sunucu her şeyi engeller. */
export function accessToServer(a) {
    const rules = [];
    if (a.all) rules.push({ kind: 'ALL' });
    for (const c of CATEGORIES) if (a.categories[c.key]) rules.push({ kind: 'CATEGORY', category: c.key });
    if (a.assigned) rules.push({ kind: 'MACHINE_ASSIGNED' });
    for (const id of [...new Set(a.allow)]) rules.push({ kind: 'CAMERA', camera_id: id });
    for (const id of [...new Set(a.deny)]) rules.push({ kind: 'CAMERA', camera_id: id, effect: 'DENY' });
    return { enabled: !!a.enabled, actions: { ...a.actions }, rules };
}
/** Bu kişi bu kamerayı görebilir mi? — YALNIZ önizleme (yöneticiye "şu kameraları görecek" demek için). Gerçek karar sunucudadır. */
export function previewVisible(a, cam, { assignedMachineIds = [] } = {}) {
    if (!a.enabled || !a.actions.view) return false;
    if (a.deny.includes(cam.id)) return false;
    return a.all || !!a.categories[cam.category] || a.allow.includes(cam.id) || (a.assigned && !!cam.machineId && assignedMachineIds.includes(cam.machineId));
}
export function accessSummary(a, cams, opts) {
    const n = cams.filter((c) => previewVisible(a, c, opts)).length;
    return { visible: n, total: cams.length };
}
/** Bir kategori kutusu "tümü" açıkken anlamsızdır: arayüz bunu gösterir ama kural olarak yine yazılabilir. */
export const categoryCovered = (a, key) => a.all || !!a.categories[key];
// ------------------------------------------------------------------ NFC / derin bağlantı (yetki VERMEZ)
export const cameraDeepLink = (cameraId, base = '') => `${base}#/kameralar?kamera=${encodeURIComponent(cameraId)}`;
export const machineLiveLink = (machineId, base = '') => `${base}#/kart?t=MACHINE&id=${encodeURIComponent(machineId)}&s=canli`;
export const parseCameraParam = (q) => { const v = q?.get?.('kamera'); return v && /^[0-9a-f-]{36}$/i.test(v) ? v : null; };
// ------------------------------------------------------------------ hata metni (sunucu mesajını sızdırmadan)
export function ticketErrorText(status) {
    if (status === 401) return { code: 'SESSION', text: 'Oturum süresi doldu. Yeniden giriş yapın.' };
    if (status === 403) return { code: 'DENIED', text: 'Bu kamerayı izleme yetkiniz yok ya da yetkiniz kaldırıldı.' };
    if (status === 429) return { code: 'BUSY', text: 'Canlı görüntü kapasitesi dolu. Birkaç saniye sonra tekrar deneyin.' };
    if (status === 503) return { code: 'UNCONFIGURED', text: 'Kamera köprüsü henüz yapılandırılmadı.' };
    return { code: 'ERROR', text: 'Görüntü bağlantısı kurulamadı.' };
}
/** camera_my_access sonucu (camelCase ya da snake_case) → düz bayraklar */
export function normalizeMyAccess(d) {
    const g = (a, b) => !!(d?.[a] ?? d?.[b]);
    return { enabled: !!d?.enabled, view: !!d?.view, ptz: !!d?.ptz, edit: !!d?.edit, sketchView: g('sketchView', 'sketch_view'), sketchEdit: g('sketchEdit', 'sketch_edit'), manage: !!d?.manage, cameraCount: Number(d?.cameraCount ?? d?.camera_count ?? 0) };
}

/** '#/kameralar?kamera=…' → https://…/#/kameralar?kamera=…  (NFC etiketine yazılacak tam adres; sorgu parametresi ve hash korunur) */
export const absoluteUrl = (hash, loc = globalThis.location) => `${loc.origin}${loc.pathname}${String(hash).startsWith('#') ? hash : `#${hash}`}`;

/** r35 · Devriye düğmeleri. Köprü (kamera_gecidi.py) yalnız bu 5 işlemi kabul eder; ekran da yalnız bunları gönderir. */
export const DEVRIYE_OPS = Object.freeze([
    { op: 'baslat', label: 'Devriyeyi başlat', danger: false },
    { op: 'durdur', label: 'Devriyeyi durdur', danger: false },
    { op: 'baslangic', label: 'Başlangıç işaretle', danger: false },
    { op: 'son', label: 'Bitiş işaretle', danger: false },
    { op: 'alan_sil', label: 'Devriye alanını sil', danger: true },
]);
export function isDevriyeOp(op) { return DEVRIYE_OPS.some((x) => x.op === op); }
/** Devriye paneli yalnız PTZ yetkisi olan, PTZ'li kamerada ve köprü tanımlıysa görünür; sunucu yine bilet ile karar verir. */
export function canShowDevriye(cam, gatewayConfigured) { return !!(cam && cam.canPtz && gatewayConfigured); }

/** r37 · Kayıtlı konumlar. Köprü yanıtı ({ev:{kayitli}, konumlar:[{k,ad,kayitli}]}) güvenli listeye çevrilir: yalnız kayıtlı konumlar, en çok 12, ad en çok 20 karakter. */
export function normalizeKonumlar(b) {
    const ok = b && typeof b === 'object' && b.ok === true;
    const evKayitli = !!(ok && b.ev && b.ev.kayitli === true);
    const liste = [];
    if (ok && Array.isArray(b.konumlar)) {
        for (const x of b.konumlar) {
            if (liste.length >= 12) break;
            if (x && Number.isInteger(x.k) && x.k >= 0 && x.k < 20 && x.kayitli === true) liste.push({ k: x.k, ad: String(x.ad ?? '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 20) || `Konum ${x.k + 1}` });
        }
    }
    return { evKayitli, liste };
}

// ------------------------------------------------------------------ r42 · görüntü kaynağı (kayıt cihazı). Adres/IP bu dosyaya YAZILMAZ (site herkese açık); ayrım kamera kodundan yapılır.
export const SOURCES = Object.freeze([{ key: 'UNV', label: 'UniEase NVR', prefix: 'unv_' }, { key: 'DVR', label: 'Eski NVR', prefix: 'dvr_' }]);
export const sourceOf = (cam) => SOURCES.find((s) => String(cam?.code ?? '').startsWith(s.prefix))?.key ?? 'OTHER';
export const sourceLabel = (cam) => SOURCES.find((s) => s.key === sourceOf(cam))?.label ?? 'Diğer kaynak';
// ------------------------------------------------------------------ r42 · kayıt cihazının görüntüye bastığı yazılar (CAM01, tarih-saat) üst ve alt kenardadır: bu iki bant gösterilmez
export const OSD_DEFAULT = Object.freeze({ hide: true, UNV: { t: 10, b: 10 }, DVR: { t: 10, b: 10 }, OTHER: { t: 10, b: 10 } });
export const OSD_MAX = 25;
const pct = (v, d) => (Number.isFinite(v) ? Math.min(OSD_MAX, Math.max(0, Math.round(v))) : d);
export function normalizeOsd(o) {
    const r = { hide: o?.hide !== false };
    for (const k of ['UNV', 'DVR', 'OTHER']) r[k] = { t: pct(o?.[k]?.t, OSD_DEFAULT[k].t), b: pct(o?.[k]?.b, OSD_DEFAULT[k].b) };
    return r;
}
export const osdFor = (osd, cam) => (osd.hide ? osd[sourceOf(cam)] : { t: 0, b: 0 });
/** Kutuya sığan görünür alan + içindeki tam görüntünün yeri (piksel). Üstten t, alttan b yüzde kesilir; en-boy oranı bozulmaz. */
export function cropRect(boxW, boxH, vidW, vidH, { t = 0, b = 0 } = {}) {
    if (!(boxW > 0 && boxH > 0 && vidW > 0 && vidH > 0)) return null;
    const keep = 1 - (t + b) / 100, scale = Math.min(boxW / vidW, boxH / (vidH * keep));
    const w = vidW * scale, full = vidH * scale, h = full * keep;
    return { left: (boxW - w) / 2, top: (boxH - h) / 2, width: w, height: h, mediaTop: -full * t / 100, mediaHeight: full };
}
/** n kutuyu W×H alana en büyük kutuyla sığdıran sütun sayısı (kutu = 16:9 görüntü + altında ad/saat şeridi). */
export function bestColumns(n, W, H, strip = 24, gap = 6) {
    let best = 1, bw = 0;
    for (let c = 1; c <= Math.max(1, n); c++) {
        const r = Math.ceil(n / c), cw = (W - gap * (c - 1)) / c, ch = (H - gap * (r - 1)) / r - strip, w = Math.min(cw, ch * 16 / 9);
        if (w > bw + 0.01) { bw = w; best = c; }
    }
    return best;
}
// ------------------------------------------------------------------ r42 · TV / ikinci ekran adresi
export function wallHash({ source = null, n = GRID_ALL, category = null, cameraId = null } = {}) {
    const q = new URLSearchParams({ ekran: 'tv', n: String(n) });
    if (source) q.set('kaynak', source); if (category) q.set('kategori', category); if (cameraId) q.set('kamera', cameraId);
    return `#/kameralar?${q}`;
}
export function parseWall(hash) {
    const q = new URLSearchParams(String(hash ?? '').split('?')[1] ?? ''), n = Number(q.get('n') ?? GRID_ALL);
    return { wall: q.get('ekran') === 'tv', source: SOURCES.some((s) => s.key === q.get('kaynak')) ? q.get('kaynak') : null, category: CATEGORIES.some((c) => c.key === q.get('kategori')) ? q.get('kategori') : null, n: n === GRID_ALL || GRID_SIZES.includes(n) ? n : GRID_ALL };
}
export const clockText = (ms) => { const d = new Date(ms); return { date: d.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric' }), time: d.toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour12: false }) }; };
// ------------------------------------------------------------------ r42 · kumanda durumu (köprü {durum:true} yanıtı) → güvenli model
export function normalizePtz(b) {
    if (!b || b.ok !== true || !Array.isArray(b.adimlar) || !Array.isArray(b.konumlar)) return null;
    const num = (v, d = 0) => (Number.isInteger(v) ? v : d), clean = (s) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').slice(0, 20);
    return { sim: b.sim === true, devriye: b.devriye === true, adim: num(b.adim), olusturuluyor: b.olusturuluyor === true, ev: { kayitli: b.ev?.kayitli === true, bekle: num(b.ev?.bekle, 15) }, adimlar: b.adimlar.map((x) => num(x, 15)),
        eskiAlan: (b.eski_alan ?? b.eskiAlan) === true, konumAktif: Number.isInteger(b.konum_aktif) ? b.konum_aktif : null, konumlar: b.konumlar.map((x, i) => ({ k: num(x?.k, i), ad: clean(x?.ad) || `Konum ${i + 1}`, kayitli: x?.kayitli === true, bekle: num(x?.bekle) })) };
}
export function ptzHint(d) {
    if (d.sim) return 'Kumanda simülasyonda: kameranın seri bağlantısı yok, kamera hareket etmez.';
    if (d.olusturuluyor) return 'Adımlar oluşturuluyor; kamera eski devriye yolunu bir kez geziyor (1-2 dk)…';
    if (!d.ev.kayitli) return 'Önce kamerayı ev konumuna çevirip "⌂ Ev burası"na basın.';
    if (!d.adimlar.length) return 'Henüz adım yok. Kamerayı çevirip "＋ Ekle" ile adım ekleyin.';
    return d.devriye ? 'Devriye çalışıyor. Bir adıma ya da oka basınca devriye durur.' : 'Okla ince ayar yapın, "✔ Kaydet"e basın. Sıra: ⌂0 → 1 → 2 … → ⌂0';
}
