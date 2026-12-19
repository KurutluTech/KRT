// KMI r26 · KAMERA MERKEZİ  (#/kameralar). Tek ekran: ana sayfa butonu, sol menü, makine pasaportu ve NFC aynı yere açılır.
// Ekran yalnız sunucunun verdiği kameraları çizer (camera_list); yetkisiz kameranın görüntü/bilet/bağlantı bilgisi buraya hiç gelmez.
import { h } from '../../../../packages/ui/src/h.js';
import { CAMERA_CSS } from './cameraCss.js';
import { isNoLiveVideo, CATEGORIES, CATEGORY_TR, cameraDeepLink, GRID_SIZES, GRID_ALL, gridOptions, liveLimit, pageOf, tileMode, filterCameras, canShowDevriye, SOURCES, sourceOf, sourceLabel, normalizeOsd, osdFor, OSD_MAX, bestColumns, wallHash, parseWall, clockText } from './cameraModel.js';
import { createSnapshotPool, attachCrop } from './cameraFeeds.js';
import { createPtzPanel } from './cameraPtzPanel.js';
import { createLiveSession, createSnapshotSession, watchStall } from './liveSession.js';
import { renderCameraSketch } from './cameraSketch.js';
import { renderNfcPanel } from './nfcPanel.js';

const LS = { n: 'kmi-cam-n', cat: 'kmi-cam-cat', src: 'kmi-cam-src', osd: 'kmi-cam-osd' };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* özel pencere: hatırlanmaz */ } };

export async function renderCameraCenterScreen(container, deps, opts = {}) {
    const { api, access } = deps; await api.loadGateway?.();                       // access = normalizeMyAccess(camera_my_access)
    const env = { noLive: isNoLiveVideo(navigator.userAgent), cores: navigator.hardwareConcurrency || 4, mobile: matchMedia?.('(max-width:760px)')?.matches || /iPhone|Android/i.test(navigator.userAgent) };
    const LIMIT = liveLimit(env);
    const W = parseWall(globalThis.location?.hash);                                // r42: ikinci ekran / TV penceresi (#/kameralar?ekran=tv&…)
    const savedN = lsGet(LS.n, 4), savedSrc = lsGet(LS.src, null);
    const st = { view: opts.view ?? 'LIVE', n: W.wall ? W.n : savedN === GRID_ALL || GRID_SIZES.includes(savedN) ? savedN : 4, cat: W.wall ? W.category : lsGet(LS.cat, null), src: W.wall ? W.source : SOURCES.some((x) => x.key === savedSrc) ? savedSrc : null, q: '', page: 0, cams: [], tiles: [], big: null, tv: !!opts.tv || W.wall, error: null };
    let osd = normalizeOsd(lsGet(LS.osd, null)); let health = { ptz2: false, saatFarki: 0 };
    const healthP = api.configured && api.health ? api.health().then((x) => { health = x; tickClock(); }).catch(() => { }) : Promise.resolve();
    const root = h('div', { class: `cam${W.wall ? ' wall' : ''}`, 'data-testid': 'cam-root' }, h('style', {}, CAMERA_CSS));
    container.replaceChildren(root);
    const body = h('div', { class: 'cam-main' }); const top = h('div', { class: 'cam-top' }); const banner = h('div');
    root.append(top, banner, body);
    let tvTimer = null; let disposed = false;
    const alive = () => !disposed && root.isConnected;
    // r42: tarih-saat görüntünün ÜSTÜNDE değil yanında/altında. Saat köprü bilgisayarının saatine göre düzeltilir (TV'nin saati yanlış olabilir).
    const clock = (kind) => h('span', { class: 'cam-clock', 'data-clock': kind, 'data-testid': 'cam-clock' }, '');
    const tickClock = () => { const c = clockText(Date.now() + health.saatFarki); for (const e of root.querySelectorAll('[data-clock]')) { const t = e.dataset.clock === 'date' ? c.date : e.dataset.clock === 'time' ? c.time : `${c.date} ${c.time}`; if (e.textContent !== t) e.textContent = t; } };
    const clockT = setInterval(tickClock, 1000);
    const crops = new Set(); const recrop = () => crops.forEach((c) => c.apply());
    const withCrop = (box, frame, media, cam) => { const c = attachCrop(box, frame, media, () => osdFor(osd, cam)); crops.add(c); return () => { c.dispose(); crops.delete(c); }; };
    const pool = createSnapshotPool({ fetchTickets: (ids) => (api.tickets ? api.tickets(ids) : Promise.all(ids.map(async (i) => [i, await api.ticket(i)])).then((x) => new Map(x))), isPaused: () => document.hidden || !!st.big });

    const stopTiles = () => { st.tiles.forEach((t) => t.stop()); st.tiles = []; };
    async function load() {
        try { st.cams = await api.list(null, null); st.error = null; }
        catch (e) { st.cams = []; st.error = /FORBIDDEN|42501|permission/i.test(String(e?.message)) ? 'Kamera erişiminiz yok.' : 'Kamera listesi alınamadı.'; }
    }
    const visible = () => filterCameras(st.cams, { category: st.cat, q: st.q, source: st.src });

    // ------------------------------------------------------------------ üst çubuk
    function drawTop() {
        const gOpts = gridOptions(LIMIT);
        const catBtn = (key, label) => h('button', { type: 'button', class: st.cat === key ? 'on' : '', 'data-testid': `cam-cat-${key ?? 'all'}`, onClick: () => { st.cat = key; st.page = 0; lsSet(LS.cat, key); drawAll(); } }, label);
        const srcBtn = (key, label) => h('button', { type: 'button', class: st.src === key ? 'on' : '', 'data-testid': `cam-src-${key ?? 'all'}`, onClick: () => { st.src = key; st.page = 0; if (!W.wall) lsSet(LS.src, key); drawAll(); } }, label);
        top.replaceChildren(
            h('h2', {}, 'Kameralar', h('span', { 'data-testid': 'cam-count' }, `· ${visible().length} kamera`)),
            ...(st.view === 'LIVE' ? [
                h('div', { class: 'cam-grp', 'data-testid': 'cam-sources', role: 'group', 'aria-label': 'Görüntü kaynağı' }, srcBtn(null, 'Tüm kaynaklar'), ...SOURCES.filter((x) => st.cams.some((c) => sourceOf(c) === x.key)).map((x) => srcBtn(x.key, x.label))),
                h('div', { class: 'cam-grp', 'data-testid': 'cam-cats' }, catBtn(null, 'Tümü'), ...CATEGORIES.filter((c) => st.cams.some((x) => x.category === c.key)).map((c) => catBtn(c.key, c.label))),
                h('input', { type: 'search', placeholder: 'No veya ad ara…', 'aria-label': 'Kamera ara', 'data-testid': 'cam-search', value: st.q, onInput: (e) => { st.q = e.target.value; st.page = 0; drawGrid(); drawTopCount(); } }),
                h('div', { class: 'cam-grp', 'data-testid': 'cam-layout' }, ...gOpts.map((g) => h('button', { type: 'button', class: st.n === g.n ? 'on' : '', 'data-n': String(g.n), title: g.snapshotCount ? `Bu cihazda en çok ${LIMIT} canlı görüntü; kalanı anlık kare` : '', onClick: () => { st.n = g.n; st.page = 0; lsSet(LS.n, g.n); drawAll(); } }, String(g.n))), h('button', { type: 'button', class: st.n === GRID_ALL ? 'on' : '', 'data-n': '0', 'data-testid': 'cam-all', title: `Süzgece uyan bütün kameralar tek ekranda; ilk ${LIMIT} kutu canlı, kalanı birkaç saniyede bir yenilenir`, onClick: () => { st.n = GRID_ALL; st.page = 0; lsSet(LS.n, GRID_ALL); drawAll(); } }, 'Hepsi')),
                h('div', { class: 'cam-grp' }, h('button', { type: 'button', 'aria-label': 'Önceki sayfa', 'data-testid': 'cam-prev', onClick: () => { st.page = Math.max(0, st.page - 1); drawGrid(); } }, '◀'), h('span', { 'data-testid': 'cam-page', style: 'min-width:60px;text-align:center;font-size:14px' }, ''), h('button', { type: 'button', 'aria-label': 'Sonraki sayfa', 'data-testid': 'cam-next', onClick: () => { st.page++; drawGrid(); } }, '▶')),
            ] : []),
            h('div', { class: 'cam-grp' },
                h('button', { type: 'button', class: st.view === 'LIVE' ? 'on' : '', 'data-testid': 'cam-tab-live', onClick: () => { st.view = 'LIVE'; drawAll(); } }, 'Canlı'),
                ...(access.sketchView ? [h('button', { type: 'button', class: st.view === 'SKETCH' ? 'on' : '', 'data-testid': 'cam-tab-sketch', onClick: () => { st.view = 'SKETCH'; drawAll(); } }, 'Kroki')] : [])),
            h('div', { class: 'cam-grp' },
                h('button', { type: 'button', 'data-testid': 'cam-fullscreen', title: 'Bu ekranı tam ekran yap', onClick: () => fullscreen(root) }, '⛶ Tam ekran'),
                h('button', { type: 'button', 'data-testid': 'cam-second', title: 'Görüntüyü bağlı ikinci monitörde / HDMI TV\'de ayrı pencerede aç', onClick: () => void openSecond() }, '🖥 2. monitöre ver'),
                h('button', { type: 'button', 'data-testid': 'cam-cast', onClick: () => castHelp() }, '📺 TV\'ye yansıt'),
                h('button', { type: 'button', class: st.tv ? 'on' : '', 'data-testid': 'cam-tv', title: 'Sayfalar 20 saniyede bir kendiliğinden döner', onClick: () => { st.tv = !st.tv; setTv(); drawAll(); } }, 'Sayfa döndür'),
                h('button', { type: 'button', 'data-testid': 'cam-osd', title: 'Kameranın görüntüye bastığı yazıların gizlenmesi', onClick: () => osdDialog() }, 'Görüntü ayarı')),
            h('div', { class: 'cam-right' }, 'Kutuya tıklayın: büyüt · Esc: kapat'));
        if (st.tv) top.classList.add('tv'); drawTopCount();
    }
    const drawTopCount = () => { const c = top.querySelector('[data-testid="cam-count"]'); if (c) c.textContent = `· ${visible().length} kamera`; };
    // ------------------------------------------------------------------ r42: tam ekran, ikinci monitör, TV
    const fullscreen = (el) => { (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen?.())?.catch?.(() => { }); };
    let dlg = null; const closeDlg = () => { dlg?.remove(); dlg = null; };
    const dialog = (title, id, ...kids) => { closeDlg(); dlg = h('div', { class: 'cam-dlg', 'data-testid': id, role: 'dialog', 'aria-label': title }, h('div', { class: 'box' }, h('h3', {}, title), ...kids, h('button', { type: 'button', class: 'on', 'data-testid': 'cam-dlg-close', onClick: closeDlg }, 'Kapat'))); root.append(dlg); };
    const wallUrl = (cameraId) => `${location.origin}${location.pathname}${wallHash({ source: st.src, n: st.n, category: st.cat, cameraId })}`;
    async function openSecond(cameraId = null) {
        let f = 'popup,width=1280,height=720', found = false;
        try { if (globalThis.getScreenDetails) { const d = await globalThis.getScreenDetails(); const o = d.screens.find((x) => x !== d.currentScreen); if (o) { found = true; f = `popup,left=${o.availLeft},top=${o.availTop},width=${o.availWidth},height=${o.availHeight}`; } } } catch { /* ekran izni verilmedi: normal pencere */ }
        const w = globalThis.open(wallUrl(cameraId), 'kmiKameraEkrani', f);
        if (!w) dialog('Pencere açılamadı', 'cam-popup-blocked', h('p', {}, 'Tarayıcı yeni pencereyi engelledi. Adres çubuğundaki engellenen pencere simgesinden bu siteye izin verip tekrar deneyin.'));
        else if (!found) dialog('Kamera penceresi açıldı', 'cam-second-help', h('p', {}, 'İkinci ekran kendiliğinden bulunamadı. Açılan pencereyi 2. monitöre sürükleyip çift tıklayın; tam ekran olur.'));
    }
    function castHelp(cameraId = null) {
        dialog('TV\'ye yansıtma', 'cam-cast-help', h('p', {}, h('b', {}, 'HDMI ile bağlı TV: '), '"2. monitöre ver" düğmesini kullanın.'),
            h('p', {}, h('b', {}, 'Chromecast / Google TV: '), 'Chrome\'da sağ üstteki ⋮ → Yayınla, kaydet ve paylaş → Yayınla → TV\'yi seçin. Sonra bu ekranda "Tam ekran"a basın.'),
            h('p', {}, h('b', {}, 'Mac → Apple TV / AirPlay destekli TV: '), 'Menü çubuğu → Denetim Merkezi → Ekran Yansıtma → TV\'yi seçin.'),
            h('p', {}, h('b', {}, 'Windows → kablosuz TV: '), 'Windows + K tuşlarına basıp TV\'yi seçin, sonra "2. monitöre ver".'),
            h('p', { class: 'mute' }, 'TV\'nin kendi tarayıcısı yalnız KMI oturumu açıksa ve cihaz şirketin Tailscale ağındaysa görüntü alabilir.'),
            h('button', { type: 'button', 'data-testid': 'cam-cast-second', onClick: () => { closeDlg(); void openSecond(cameraId); } }, '🖥 2. monitöre ver'));
    }
    function osdDialog() {
        const save = () => { lsSet(LS.osd, osd); recrop(); };
        const row = (key, label) => h('fieldset', {}, h('legend', {}, label), ...[['t', 'Üstten'], ['b', 'Alttan']].map(([k, l]) => { const out = h('output', {}, `%${osd[key][k]}`); return h('label', {}, l, h('input', { type: 'range', min: '0', max: String(OSD_MAX), value: osd[key][k], 'data-testid': `cam-osd-${key}-${k}`, onInput: (e) => { osd[key][k] = Number(e.target.value); out.textContent = `%${osd[key][k]}`; save(); } }), out); }));
        dialog('Görüntü ayarı', 'cam-osd-dlg', h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: osd.hide, 'data-testid': 'cam-osd-hide', onChange: (e) => { osd.hide = e.target.checked; save(); } }), 'Kameranın bastığı yazıları gizle (CAM01, tarih-saat)'),
            h('p', { class: 'mute' }, 'Yazılar görüntünün üst ve alt kenarındadır; bu kenarlar gösterilmez. Kayıt cihazındaki kayıt değişmez. Ayar bu tarayıcıda saklanır.'), row('UNV', 'UniEase NVR'), row('DVR', 'Eski NVR'));
    }
    let wake = null; const keepAwake = () => { if (W.wall && !document.hidden) navigator.wakeLock?.request?.('screen').then((x) => { wake = x; }).catch(() => { }); };
    document.addEventListener('visibilitychange', keepAwake); keepAwake();
    let idleT = null; const wakeUi = () => { if (!W.wall) return; root.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (!dlg && !root.querySelector('.pz-ask:not([style*="none"])')) root.classList.add('idle'); }, 4000); };
    if (W.wall) { root.addEventListener('pointermove', wakeUi); root.addEventListener('pointerdown', wakeUi); root.addEventListener('dblclick', (e) => { if (!e.target.closest('button,input,.cam-side,.cam-dlg')) fullscreen(root); }); wakeUi(); }
    function setTv() { if (tvTimer) clearInterval(tvTimer); tvTimer = null; if (st.tv) tvTimer = setInterval(() => { if (!alive() || st.big) return; const p = pageOf(visible(), st.n, st.page); st.page = p.page + 1 >= p.pages ? 0 : p.page + 1; drawGrid(); }, 20000); }

    // ------------------------------------------------------------------ ızgara
    function gatewayForm() {
        const inp = h('input', { value: api.gatewayUrl, placeholder: 'https://lenovo.xxxx.ts.net', style: 'width:min(420px,100%)', 'data-testid': 'cam-gw-input' }); const msg = h('span', { 'data-testid': 'cam-gw-msg', style: 'margin-left:8px;font-size:12px' });
        return h('div', { style: 'margin-top:8px' }, inp, h('button', { type: 'button', 'data-testid': 'cam-gw-save', style: 'margin-left:8px', onClick: async () => { try { await api.setGateway(inp.value, 'Kamera Merkezi ekranından'); msg.textContent = 'Kaydedildi.'; await drawAll(); } catch (e) { msg.textContent = /ADRES_GECERSIZ/.test(String(e?.message)) ? 'Adres https://alanadi biçiminde olmalı.' : 'Kaydedilemedi (yetki?).'; } } }, 'Kaydet'), msg);
    }
    function drawBanner() {
        const msgs = [];
        if (!api.configured) msgs.push(h('div', { class: 'cam-banner', 'data-testid': 'cam-nogw' }, 'Kamera köprüsü adresi henüz tanımlı değil: kamera listesi görünür, canlı görüntü köprü bağlanınca açılır.', ...(access.manage ? [gatewayForm()] : [])));
        else if (access.manage) msgs.push(h('details', { class: 'cam-banner', style: 'opacity:.8' }, h('summary', {}, 'Köprü adresi'), gatewayForm()));
        if (st.error) msgs.push(h('div', { class: 'cam-banner bad', 'data-testid': 'cam-error' }, st.error));
        banner.replaceChildren(...msgs);
    }
    function tileFor(cam, index) {
        const mode = api.configured ? tileMode(index, LIMIT) : 'NONE'; const label = `${cam.cameraNo ?? ''}${cam.cameraNo ? ' · ' : ''}${cam.name}`;
        const stateEl = h('div', { class: 'cam-state' }, h('b', {}, label), h('span', {}, api.configured ? 'bağlanıyor…' : 'köprü bekleniyor'));
        const frame = h('div', { class: 'cam-frame' }), pic = h('div', { class: 'cam-pic' }, frame, stateEl), tag = h('span', { class: 'cam-tag', 'data-testid': 'cam-tag' }, '');
        const tile = h('div', { class: 'cam-tile', 'data-testid': 'cam-tile', 'data-id': cam.id, 'data-mode': mode, tabindex: '0', role: 'button', 'aria-label': `${cam.name} kamerasını büyüt`, onClick: () => openBig(cam), onKeydown: (e) => { if (e.key === 'Enter') openBig(cam); } },
            pic, h('div', { class: 'cam-strip' }, h('span', { class: 'cam-name', title: `${sourceLabel(cam)} · ${CATEGORY_TR[cam.category] ?? cam.category}` }, label), tag, clock('full')));
        let undo = () => { };
        const snapshot = () => {
            tile.dataset.mode = 'SNAPSHOT'; tag.textContent = 'kare'; tag.title = 'Canlı değil: birkaç saniyede bir yenilenen anlık kare. Canlı izlemek için kutuya tıklayın.';
            const img = h('img', { class: 'cam-snap', alt: '', 'data-testid': 'cam-snap' }); frame.replaceChildren(img); const uncrop = withCrop(pic, frame, img, cam); let cancel = null;
            const leave = pool.add(cam.id, {
                load: (t) => new Promise((res) => { const end = (ok) => { clearTimeout(to); img.onload = img.onerror = null; cancel = null; res(ok); }; const to = setTimeout(() => end(false), 10000); cancel = () => end(false);
                    img.onload = () => { stateEl.style.display = 'none'; end(true); }; img.onerror = () => { setTileState(stateEl, { state: 'ERROR', text: 'Görüntü alınamadı, yeniden denenecek' }); end(false); }; img.src = `${api.frameUrl(t)}&_=${Date.now()}`; }),
                denied: (status) => { if (status === 403) { img.removeAttribute('src'); frame.classList.remove('ready'); } setTileState(stateEl, { state: status === 403 ? 'REVOKED' : 'ERROR', text: status === 403 ? 'Erişim yok / kaldırıldı' : 'Görüntü alınamadı, yeniden denenecek' }); },
            });
            undo = () => { leave(); cancel?.(); uncrop(); img.removeAttribute('src'); };
        };
        if (mode === 'LIVE') {
            const v = h('video', { muted: true, autoplay: true, playsinline: true, 'data-testid': 'cam-video' }); v.muted = true; frame.append(v); const uncrop = withCrop(pic, frame, v, cam); let gone = false, unwatch = () => { };
            const drop = () => { if (gone) return false; gone = true; unwatch(); uncrop(); return true; };
            const s = createLiveSession({ fetchTicket: () => api.ticket(cam.id), gatewayUrl: api.gatewayUrl, streamExtra: st.n !== 1 ? '&q=k' : '', renew: api.renew, setSource: (u) => { if (u) { v.src = u; v.play?.().catch(() => { }); } else { v.removeAttribute('src'); v.load?.(); } },
                onState: (x) => { if (gone) return; setTileState(stateEl, x); if (x.state === 'REVOKED') frame.classList.remove('ready'); if (x.state === 'ERROR' && x.reason !== 'SESSION' && drop()) { stateEl.style.display = ''; stateEl.classList.remove('bad'); snapshot(); } } });   // köprü canlı kapasitesi doluysa kutu ölmez, anlık kareye geçer
            v.addEventListener('playing', () => { stateEl.style.display = 'none'; }); v.addEventListener('error', () => { if (v.getAttribute('src')) void s.onStreamError(); });
            unwatch = watchStall(v, () => void s.onStreamError(), { isAlive: alive });
            undo = () => { drop(); s.stop(); }; void s.start();
        } else if (mode === 'SNAPSHOT') snapshot();
        st.tiles.push({ stop: () => undo(), mode }); return tile;
    }
    function setTileState(el, x) {
        el.style.display = ''; el.classList.toggle('bad', x.state === 'REVOKED' || x.state === 'ERROR');
        el.lastChild.textContent = x.state === 'CONNECTING' ? 'bağlanıyor…' : x.state === 'LIVE' ? 'görüntü bekleniyor…' : (x.text ?? '');
        if (x.state === 'LIVE') el.style.display = 'none';
    }
    function drawGrid() {
        stopTiles(); const list = visible(); const pg = pageOf(list, st.n, st.page); st.page = pg.page;
        if (!list.length) { body.replaceChildren(h('div', { class: 'cam-empty', 'data-testid': 'cam-none' }, st.cams.length ? 'Bu filtreye uyan kamera yok.' : 'Görüntülemeye yetkili olduğunuz kamera yok.')); updPage(pg); return; }
        const grid = h('div', { class: `cam-grid${st.n === GRID_ALL ? ' all' : ''}`, 'data-testid': 'cam-grid' }, ...pg.items.map((cam, i) => tileFor(cam, i)));
        body.replaceChildren(grid); updPage(pg); layout(); tickClock();
    }
    /** Kutuları kaydırma olmadan alana sığdırır (telefonda 2 sütun, kaydırmalı). */
    function layout() {
        const g = body.querySelector('.cam-grid'); if (!g) return; const n = st.n === GRID_ALL ? g.children.length : st.n, phone = innerWidth < 700;
        const cols = phone ? (n > 1 ? 2 : 1) : bestColumns(n, body.clientWidth - 16, body.clientHeight - 16);
        g.style.gridTemplateColumns = `repeat(${cols},minmax(0,1fr))`; g.style.gridTemplateRows = phone ? 'none' : `repeat(${Math.ceil(n / cols)},minmax(0,1fr))`;
    }
    const layoutRo = typeof ResizeObserver === 'function' ? new ResizeObserver(() => layout()) : null; layoutRo?.observe(body);
    const updPage = (pg) => { const p = top.querySelector('[data-testid="cam-page"]'); if (p) p.textContent = `${pg.page + 1} / ${pg.pages}`; };

    // ------------------------------------------------------------------ büyük görünüm + PTZ
    let big = null;
    function openBig(cam) {
        closeBig(true); st.big = cam; stopTiles();
        const v = h('video', { muted: true, autoplay: true, playsinline: true, 'data-testid': 'cam-big-video' }); v.muted = true;
        const stateEl = h('div', { class: 'cam-state', style: 'z-index:2' }, h('b', {}, cam.name), h('span', {}, 'bağlanıyor…'));
        const frame = h('div', { class: 'cam-frame' }, v), pic = h('div', { class: 'cam-pic' }, frame, stateEl); let uncrop = withCrop(pic, frame, v, cam), ptz = null;
        const edit = access.edit ? editPanel(cam) : null; const ptzHost = h('div'); const mode = h('div', { class: 'cam-mode', 'data-testid': 'cam-big-mode' }, '');
        const side = h('aside', { class: 'cam-side', 'data-testid': 'cam-side' }, h('div', { class: 'cam-when', 'data-testid': 'cam-when' }, clock('time'), clock('date')), h('div', { class: 'cam-meta' }, `${sourceLabel(cam)} · ${CATEGORY_TR[cam.category] ?? ''}`, mode), ptzHost, ...(edit ? [edit] : []));
        const ov = h('div', { class: `cam-big open${W.wall ? ' noside' : ''}`, 'data-testid': 'cam-big', role: 'dialog', 'aria-label': `${cam.name} canlı görüntü` },
            h('div', { class: 'cam-bar' }, h('b', {}, `${cam.cameraNo ?? ''}${cam.cameraNo ? ' · ' : ''}${cam.name}`), h('span', { class: 'cam-barclock' }, clock('full')), h('span', { class: 'sp' }),
                ...(access.sketchView && cam.category !== 'CNC_INTERNAL' && !W.wall ? [h('button', { type: 'button', 'data-testid': 'cam-show-sketch', onClick: () => { closeBig(); st.view = 'SKETCH'; st.focus = cam.id; drawAll(); } }, 'Krokide göster')] : []),
                ...(edit ? [h('button', { type: 'button', 'data-testid': 'cam-edit-btn', onClick: () => { edit.classList.toggle('open'); if (edit.classList.contains('open')) ov.classList.remove('noside'); } }, 'Düzenle')] : []),
                h('button', { type: 'button', 'data-testid': 'cam-side-toggle', title: 'Yan paneli gizle / göster', onClick: () => ov.classList.toggle('noside') }, 'Panel'),
                ...(W.wall ? [] : [h('button', { type: 'button', 'data-testid': 'cam-big-second', onClick: () => void openSecond(cam.id) }, '🖥 2. monitöre ver'), h('button', { type: 'button', 'data-testid': 'cam-big-cast', onClick: () => castHelp(cam.id) }, '📺 TV\'ye yansıt')]),
                h('button', { type: 'button', 'data-testid': 'cam-big-fs', onClick: () => fullscreen(root) }, '⛶ Tam ekran'),
                h('button', { type: 'button', 'data-testid': 'cam-big-close', onClick: () => closeBig() }, 'Kapat ✕')),
            h('div', { class: 'cam-stage' }, pic, side));
        root.append(ov); tickClock(); requestAnimationFrame(() => ov.classList.add('show'));
        let s;
        const ovAlive = () => alive() && ov.isConnected && big?.ov === ov;
        const revokedNow = (x) => { if (x.state === 'REVOKED') { frame.classList.remove('ready'); ptz?.release(); } };
        const snap = () => {                                    // canlı video yerine saniyede bir kare: iPhone ya da köprünün canlı kapasitesi dolu
            const img = h('img', { class: 'cam-snap', alt: '', 'data-testid': 'cam-big-snap' }); uncrop(); v.replaceWith(img); uncrop = withCrop(pic, frame, img, cam);
            const q = createSnapshotSession({ fetchTicket: () => api.ticket(cam.id), frameUrl: api.frameUrl, setImage: (u) => { if (u) img.src = u; else img.removeAttribute('src'); }, onState: (x) => { setTileState(stateEl, x); revokedNow(x); } });
            img.addEventListener('load', () => { stateEl.style.display = 'none'; }); img.addEventListener('error', () => q.onImageError()); return q;
        };
        if (env.noLive) s = snap();
        else {
            const live = s = createLiveSession({ fetchTicket: () => api.ticket(cam.id), gatewayUrl: api.gatewayUrl, renew: api.renew, setSource: (u) => { if (u) { v.src = u; v.play?.().catch(() => { }); } else { v.removeAttribute('src'); v.load?.(); } },
                onState: (x) => { if (s !== live) return; setTileState(stateEl, x); revokedNow(x); if (x.state === 'ERROR' && x.reason === 'STREAM' && ovAlive()) { big.s = s = snap(); mode.textContent = 'Canlı kapasite dolu: saniyede bir kare'; s.start(); } } });
            v.addEventListener('playing', () => { stateEl.style.display = 'none'; }); v.addEventListener('error', () => { if (v.getAttribute('src')) void live.onStreamError(); });
            watchStall(v, () => void live.onStreamError(), { isAlive: () => alive() && v.isConnected });
        }
        big = { s, ov, cam, close: () => { ptz?.dispose(); uncrop(); } };
        if (api.configured) void s.start(); else setTileState(stateEl, { state: 'ERROR', text: 'Kamera köprüsü tanımlı değil' });
        if (canShowDevriye(cam, api.configured)) void healthP.then(() => { if (!ovAlive()) return; ptz = createPtzPanel({ api, cam, isAlive: ovAlive, ptz2: health.ptz2 }); ptzHost.replaceChildren(ptz.el); });
        if (!W.wall) history.replaceState(null, '', `#/kameralar?kamera=${encodeURIComponent(cam.id)}`);
    }
    function closeBig(silent) {
        if (!big) return; const b = big; big = null; st.big = null; b.close(); b.s.stop(); b.ov.remove();      // devriye sürer: DUR yalnız elle hareket sürüyorsa gönderilir
        if (!silent) { if (!W.wall) history.replaceState(null, '', '#/kameralar'); drawGrid(); }
    }
    function editPanel(cam) {
        const f = { name: h('input', { value: cam.name, maxlength: '40', 'data-testid': 'cam-edit-name' }), no: h('input', { value: cam.cameraNo ?? '', type: 'number', min: '1', 'data-testid': 'cam-edit-no' }), cat: h('select', { 'data-testid': 'cam-edit-cat' }, ...CATEGORIES.map((c) => h('option', { value: c.key, ...(c.key === cam.category ? { selected: true } : {}) }, c.label))),
            mach: h('select', { 'data-testid': 'cam-edit-machine' }, h('option', { value: '' }, '— makine yok —')), hid: h('input', { type: 'checkbox', 'data-testid': 'cam-edit-hidden' }), act: h('input', { type: 'checkbox', checked: true, 'data-testid': 'cam-edit-active' }), msg: h('div', { style: 'font-size:12px;margin-top:8px;color:#93c5fd', 'data-testid': 'cam-edit-msg' }) };
        api.machineOptions().then((ms) => { for (const m of ms ?? []) f.mach.append(h('option', { value: m.id, ...(m.id === cam.machineId ? { selected: true } : {}) }, `${m.code} · ${m.name}`)); }).catch(() => { });
        f.act.checked = cam.active !== false;
        const box = h('div', { class: 'cam-edit', 'data-testid': 'cam-edit' }, h('b', {}, 'Kamera düzenle'), h('label', {}, 'Ad'), f.name, h('label', {}, 'Numara'), f.no, h('label', {}, 'Kategori (CNC içi: makine bağlantısı gerekir)'), f.cat, h('label', {}, 'Bağlı makine'), f.mach,
            h('label', { class: 'chk' }, f.act, 'Aktif'),
            h('button', { type: 'button', style: 'margin-top:10px', 'data-testid': 'cam-edit-save', onClick: async () => {
                try { await api.cameraUpdate(cam.id, { name: f.name.value, camera_no: f.no.value === '' ? null : Number(f.no.value), category: f.cat.value, machine_id: f.mach.value || null, active: f.act.checked }); f.msg.textContent = 'Kaydedildi.'; await load(); drawTop(); }
                catch (e) { f.msg.textContent = /check|CNC/i.test(String(e?.message)) ? 'CNC içi kamera için önce makine bağlanmalı.' : 'Kaydedilemedi (yetki ya da değer hatası).'; } } }, 'Kaydet'), f.msg);
        renderNfcPanel(box, { title: `${cam.cameraNo ?? ''} ${cam.name}`.trim(), hash: cameraDeepLink(cam.id) });
        return box;
    }
    const onKey = (e) => { if (!alive() || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return; if (e.key === 'Escape' && dlg) { closeDlg(); return; } if (e.key === 'Escape' && big) { closeBig(); return; } if (!big && st.view === 'LIVE') { if (e.key === 'ArrowRight') { st.page++; drawGrid(); } if (e.key === 'ArrowLeft') { st.page = Math.max(0, st.page - 1); drawGrid(); } } };
    addEventListener('keydown', onKey);

    // ------------------------------------------------------------------ kroki
    function drawSketch() {
        stopTiles(); const host = h('div', { class: 'cam-sk', 'data-testid': 'cam-sketch' }); body.replaceChildren(host);
        void renderCameraSketch(host, { api, cameras: st.cams, access, focusId: st.focus ?? null, onOpenLive: (cam) => { const c = st.cams.find((x) => x.id === cam.id); if (c) { st.view = 'LIVE'; drawAll(); openBig(c); } } });
        st.focus = null;
    }
    function drawAll() { drawTop(); drawBanner(); if (st.view === 'SKETCH' && access.sketchView) drawSketch(); else { st.view = 'LIVE'; drawGrid(); } }
    setTv(); await load(); drawAll();
    if (opts.cameraId) { const c = st.cams.find((x) => x.id === opts.cameraId); if (c) openBig(c); else banner.append(h('div', { class: 'cam-banner bad', 'data-testid': 'cam-deeplink-denied' }, 'Bu kameraya erişiminiz yok ya da kamera bulunamadı.')); }
    const dispose = () => { if (disposed) return; disposed = true; stopTiles(); closeBig(true); pool.stop(); clearInterval(clockT); clearTimeout(idleT); layoutRo?.disconnect(); document.removeEventListener('visibilitychange', keepAwake); wake?.release?.().catch?.(() => { }); if (tvTimer) clearInterval(tvTimer); removeEventListener('keydown', onKey); clearInterval(wd); };
    // başka ekrana geçilince (kök DOM'dan çıkınca) açık tüm canlı görüntüler ve yenileme zamanlayıcıları kapanır
    const wd = setInterval(() => { if (!root.isConnected) dispose(); }, 1500);
    return dispose;
}
