// KMI r26 · KAMERA MERKEZİ  (#/kameralar). Tek ekran: ana sayfa butonu, sol menü, makine pasaportu ve NFC aynı yere açılır.
// Ekran yalnız sunucunun verdiği kameraları çizer (camera_list); yetkisiz kameranın görüntü/bilet/bağlantı bilgisi buraya hiç gelmez.
import { h } from '../../../../packages/ui/src/h.js';
import { CAMERA_CSS } from './cameraCss.js';
import { isNoLiveVideo, CATEGORIES, CATEGORY_TR, cameraDeepLink, GRID_SIZES, gridColumns, gridOptions, liveLimit, pageOf, tileMode, filterCameras, DEVRIYE_OPS, canShowDevriye, normalizeKonumlar } from './cameraModel.js';
import { createLiveSession, createSnapshotSession, watchStall } from './liveSession.js';
import { renderCameraSketch } from './cameraSketch.js';
import { renderNfcPanel } from './nfcPanel.js';

const LS = { n: 'kmi-cam-n', cat: 'kmi-cam-cat' };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* özel pencere: hatırlanmaz */ } };

export async function renderCameraCenterScreen(container, deps, opts = {}) {
    const { api, access } = deps; await api.loadGateway?.();                       // access = normalizeMyAccess(camera_my_access)
    const env = { noLive: isNoLiveVideo(navigator.userAgent), cores: navigator.hardwareConcurrency || 4, mobile: matchMedia?.('(max-width:760px)')?.matches || /iPhone|Android/i.test(navigator.userAgent) };
    const LIMIT = liveLimit(env);
    const st = { view: opts.view ?? 'LIVE', n: Math.min(lsGet(LS.n, 4), 16), cat: lsGet(LS.cat, null), q: '', page: 0, cams: [], tiles: [], big: null, tv: !!opts.tv, error: null };
    if (!GRID_SIZES.includes(st.n)) st.n = 4;
    const root = h('div', { class: 'cam', 'data-testid': 'cam-root' }, h('style', {}, CAMERA_CSS));
    container.replaceChildren(root);
    const body = h('div', { class: 'cam-main' }); const top = h('div', { class: 'cam-top' }); const banner = h('div');
    root.append(top, banner, body);
    let tvTimer = null; let disposed = false;
    const alive = () => !disposed && root.isConnected;

    const stopTiles = () => { st.tiles.forEach((t) => t.stop()); st.tiles = []; };
    async function load() {
        try { st.cams = await api.list(null, null); st.error = null; }
        catch (e) { st.cams = []; st.error = /FORBIDDEN|42501|permission/i.test(String(e?.message)) ? 'Kamera erişiminiz yok.' : 'Kamera listesi alınamadı.'; }
    }
    const visible = () => filterCameras(st.cams, { category: st.cat, q: st.q });

    // ------------------------------------------------------------------ üst çubuk
    function drawTop() {
        const gOpts = gridOptions(LIMIT);
        const catBtn = (key, label) => h('button', { type: 'button', class: st.cat === key ? 'on' : '', 'data-testid': `cam-cat-${key ?? 'all'}`, onClick: () => { st.cat = key; st.page = 0; lsSet(LS.cat, key); drawAll(); } }, label);
        top.replaceChildren(
            h('h2', {}, 'Kameralar', h('span', { 'data-testid': 'cam-count' }, `· ${visible().length} kamera`)),
            ...(st.view === 'LIVE' ? [
                h('div', { class: 'cam-grp', 'data-testid': 'cam-cats' }, catBtn(null, 'Tümü'), ...CATEGORIES.filter((c) => st.cams.some((x) => x.category === c.key)).map((c) => catBtn(c.key, c.label))),
                h('input', { type: 'search', placeholder: 'No veya ad ara…', 'aria-label': 'Kamera ara', 'data-testid': 'cam-search', value: st.q, onInput: (e) => { st.q = e.target.value; st.page = 0; drawGrid(); drawTopCount(); } }),
                h('div', { class: 'cam-grp', 'data-testid': 'cam-layout' }, ...gOpts.map((g) => h('button', { type: 'button', class: st.n === g.n ? 'on' : '', 'data-n': String(g.n), title: g.snapshotCount ? `Bu cihazda en çok ${LIMIT} canlı görüntü; kalanı anlık kare` : '', onClick: () => { st.n = g.n; st.page = 0; lsSet(LS.n, g.n); drawAll(); } }, String(g.n)))),
                h('div', { class: 'cam-grp' }, h('button', { type: 'button', 'aria-label': 'Önceki sayfa', 'data-testid': 'cam-prev', onClick: () => { st.page = Math.max(0, st.page - 1); drawGrid(); } }, '◀'), h('span', { 'data-testid': 'cam-page', style: 'min-width:60px;text-align:center;font-size:14px' }, ''), h('button', { type: 'button', 'aria-label': 'Sonraki sayfa', 'data-testid': 'cam-next', onClick: () => { st.page++; drawGrid(); } }, '▶')),
            ] : []),
            h('div', { class: 'cam-grp' },
                h('button', { type: 'button', class: st.view === 'LIVE' ? 'on' : '', 'data-testid': 'cam-tab-live', onClick: () => { st.view = 'LIVE'; drawAll(); } }, 'Canlı'),
                ...(access.sketchView ? [h('button', { type: 'button', class: st.view === 'SKETCH' ? 'on' : '', 'data-testid': 'cam-tab-sketch', onClick: () => { st.view = 'SKETCH'; drawAll(); } }, 'Kroki')] : [])),
            h('div', { class: 'cam-grp' },
                h('button', { type: 'button', 'data-testid': 'cam-fullscreen', title: 'Tam ekran (TV / büyük ekran)', onClick: () => { const r = root; (document.fullscreenElement ? document.exitFullscreen() : r.requestFullscreen?.())?.catch?.(() => { }); } }, '⛶ Büyük ekran'),
                h('button', { type: 'button', class: st.tv ? 'on' : '', 'data-testid': 'cam-tv', title: 'TV modu: sayfalar kendiliğinden döner', onClick: () => { st.tv = !st.tv; setTv(); drawAll(); } }, 'TV modu')),
            h('div', { class: 'cam-right' }, 'Kutuya tıklayın: büyüt · Esc: kapat'));
        if (st.tv) top.classList.add('tv'); drawTopCount();
    }
    const drawTopCount = () => { const c = top.querySelector('[data-testid="cam-count"]'); if (c) c.textContent = `· ${visible().length} kamera`; };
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
        const mode = api.configured ? tileMode(index, LIMIT) : 'NONE';
        const stateEl = h('div', { class: 'cam-state' }, h('b', {}, `${cam.cameraNo ?? ''} · ${cam.name}`), h('span', {}, api.configured ? 'bağlanıyor…' : 'köprü bekleniyor'));
        const tile = h('div', { class: 'cam-tile', 'data-testid': 'cam-tile', 'data-id': cam.id, 'data-mode': mode, tabindex: '0', role: 'button', 'aria-label': `${cam.name} kamerasını büyüt`, onClick: () => openBig(cam), onKeydown: (e) => { if (e.key === 'Enter') openBig(cam); } },
            stateEl, h('div', { class: 'cam-name' }, `${cam.cameraNo ?? ''}${cam.cameraNo ? ' · ' : ''}${cam.name}`), h('div', { class: 'cam-cat' }, CATEGORY_TR[cam.category] ?? cam.category));
        const ctl = { stop() { }, mode };
        if (mode === 'LIVE') {
            const v = h('video', { muted: true, autoplay: true, playsinline: true, 'data-testid': 'cam-video' }); v.muted = true;
            tile.prepend(v);
            const s = createLiveSession({ fetchTicket: () => api.ticket(cam.id), gatewayUrl: api.gatewayUrl, streamExtra: st.n > 1 ? '&q=k' : '', renew: api.renew, setSource: (u) => { if (u) { v.src = u; v.play?.().catch(() => { }); } else { v.removeAttribute('src'); v.load?.(); } }, onState: (x) => setTileState(stateEl, x) });
            v.addEventListener('playing', () => stateEl.style.display = 'none'); v.addEventListener('error', () => { if (v.getAttribute('src')) void s.onStreamError(); });
            const unwatch = watchStall(v, () => void s.onStreamError(), { isAlive: alive });
            void s.start(); ctl.stop = () => { unwatch(); s.stop(); };
        } else if (mode === 'SNAPSHOT') {
            const img = h('img', { class: 'cam-snap', alt: '', 'data-testid': 'cam-snap' }); tile.prepend(img); let stopped = false, tk = null, tkAt = 0;
            const tick = async () => {
                if (stopped || !alive()) return;
                if (!tk || Date.now() - tkAt > 30000) { const r = await api.ticket(cam.id); if (!r.ok) { setTileState(stateEl, { state: r.status === 403 ? 'REVOKED' : 'ERROR', text: r.status === 403 ? 'Erişim yok / kaldırıldı' : 'Görüntü alınamadı' }); return; } tk = r.ticket; tkAt = Date.now(); }
                img.onload = () => { stateEl.style.display = 'none'; }; img.src = api.frameUrl(tk) + `&_=${Date.now()}`;
                setTimeout(tick, 5000);
            };
            void tick(); ctl.stop = () => { stopped = true; img.removeAttribute('src'); };
        }
        st.tiles.push(ctl); return tile;
    }
    function setTileState(el, x) {
        el.style.display = ''; el.classList.toggle('bad', x.state === 'REVOKED' || x.state === 'ERROR');
        el.lastChild.textContent = x.state === 'CONNECTING' ? 'bağlanıyor…' : x.state === 'LIVE' ? 'görüntü bekleniyor…' : (x.text ?? '');
        if (x.state === 'LIVE') el.style.display = 'none';
    }
    function drawGrid() {
        stopTiles(); const list = visible(); const pg = pageOf(list, st.n, st.page); st.page = pg.page;
        const c = gridColumns(st.n);
        if (!list.length) { body.replaceChildren(h('div', { class: 'cam-empty', 'data-testid': 'cam-none' }, st.cams.length ? 'Bu filtreye uyan kamera yok.' : 'Görüntülemeye yetkili olduğunuz kamera yok.')); updPage(pg); return; }
        const grid = h('div', { class: 'cam-grid', 'data-testid': 'cam-grid', style: `grid-template-columns:repeat(${innerWidth < 700 && st.n > 1 ? 2 : c},1fr);grid-template-rows:${innerWidth < 700 ? 'auto' : `repeat(${Math.ceil(st.n / c)},1fr)`}` }, ...pg.items.map((cam, i) => tileFor(cam, i)));
        body.replaceChildren(grid); updPage(pg);
    }
    const updPage = (pg) => { const p = top.querySelector('[data-testid="cam-page"]'); if (p) p.textContent = `${pg.page + 1} / ${pg.pages}`; };

    // ------------------------------------------------------------------ büyük görünüm + PTZ
    let big = null;
    function openBig(cam) {
        closeBig(true); st.big = cam; stopTiles();
        const v = h('video', { muted: true, autoplay: true, playsinline: true, 'data-testid': 'cam-big-video' }); v.muted = true;
        const stateEl = h('div', { class: 'cam-state', style: 'z-index:2' }, h('b', {}, cam.name), h('span', {}, 'bağlanıyor…'));
        const ptz = h('div', { class: `cam-ptz${cam.canPtz && api.configured ? ' on' : ''}`, 'data-testid': 'cam-ptz' },
            ...[['↖', -1, 1], ['↑', 0, 1], ['↗', 1, 1], ['←', -1, 0]].map(([t, p, q]) => ptzBtn(t, p, q)), h('button', { type: 'button', class: 'dur', 'data-testid': 'cam-ptz-stop', onClick: () => ptzStop() }, 'DUR'), ...[['→', 1, 0], ['↙', -1, -1], ['↓', 0, -1], ['↘', 1, -1]].map(([t, p, q]) => ptzBtn(t, p, q)),
            h('button', { type: 'button', class: 'z', onPointerdown: (e) => { e.preventDefault(); ptzGo({ zoom: -1 }); }, onPointerup: ptzStop, onPointerleave: ptzStop }, '− Uzak'), h('span', {}), h('button', { type: 'button', class: 'z', onPointerdown: (e) => { e.preventDefault(); ptzGo({ zoom: 1 }); }, onPointerup: ptzStop, onPointerleave: ptzStop }, '+ Yakın'));
        // r35: devriye (başlat/durdur/başlangıç/bitiş/alan sil). Ayrı CAMERA_PTZ bileti; sunucu yetkiyi her seferinde yeniden denetler.
        let devNote = null, armed = null;
        const devSay = (t, bad) => { if (devNote) { devNote.textContent = t; devNote.style.color = bad ? '#fca5a5' : '#86efac'; } };
        const devRun = async (op) => { const t = await ptzTicket(); if (!t) { devSay('Yetki yok ya da köprüye ulaşılamadı.', true); return; } let ok = false; try { ok = await api.devriye(t, op); } catch { ok = false; } devSay(ok ? 'Tamam.' : 'Komut gönderilemedi.', !ok); };
        const devBtn = (o) => h('button', { type: 'button', class: o.danger ? 'dur' : '', 'data-testid': `cam-dev-${o.op}`, onClick: (e) => {
            if (o.danger) { if (armed !== o.op) { armed = o.op; e.currentTarget.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { armed = null; try { e.target.textContent = o.label; } catch { /* düğme kapandı */ } }, 4000); return; } armed = null; e.currentTarget.textContent = o.label; }
            void devRun(o.op); } }, o.label);
        devNote = h('div', { class: 'cam-dev-note', 'data-testid': 'cam-dev-note' }, '');
        // r37: Ev + kayıtlı konumlar (yalnız GİT). Liste köprüden okunur; konum kaydetme/silme bu ekranda yok.
        const konumBox = h('div', { class: 'cam-pos', 'data-testid': 'cam-pos', style: 'display:none' });
        const konumGit = async (hedef, ad) => { const t = await ptzTicket(); if (!t) { devSay('Yetki yok ya da köprüye ulaşılamadı.', true); return; } let ok = false; try { ok = await api.konumGit(t, hedef); } catch { ok = false; } devSay(ok ? `${ad}: gidiyor…` : `${ad}: komut gönderilemedi (konum kayıtlı mı?).`, !ok); };
        const konumYukle = async () => {
            const t = await ptzTicket(); if (!t) return; const k = normalizeKonumlar(await api.konumlar(t)); if (!ovAlive()) return;
            const btns = []; if (k.evKayitli) btns.push(h('button', { type: 'button', 'data-testid': 'cam-pos-ev', title: 'Ev konumuna git (devriye durur)', onClick: () => void konumGit('ev', 'Ev') }, '⌂ Ev'));
            for (const x of k.liste) btns.push(h('button', { type: 'button', 'data-testid': 'cam-pos-btn', onClick: () => void konumGit(x.k, x.ad) }, x.ad));
            if (!btns.length) return; konumBox.replaceChildren(h('b', {}, 'Konumlar'), ...btns); konumBox.style.display = '';
        };
        const dev = canShowDevriye(cam, api.configured) ? h('div', { class: 'cam-dev', 'data-testid': 'cam-dev' }, h('b', {}, 'Devriye'), ...DEVRIYE_OPS.map(devBtn), konumBox, devNote) : null;
        const edit = access.edit ? editPanel(cam) : null;
        const ov = h('div', { class: 'cam-big open', 'data-testid': 'cam-big', role: 'dialog', 'aria-label': `${cam.name} canlı görüntü` }, v, stateEl,
            h('div', { class: 'cam-bar' }, h('b', {}, `${cam.cameraNo ?? ''}${cam.cameraNo ? ' · ' : ''}${cam.name}`), h('span', { style: 'color:#93c5fd;font-size:12px' }, CATEGORY_TR[cam.category] ?? ''), h('span', { class: 'sp' }),
                ...(access.sketchView && cam.category !== 'CNC_INTERNAL' ? [h('button', { type: 'button', 'data-testid': 'cam-show-sketch', onClick: () => { closeBig(); st.view = 'SKETCH'; st.focus = cam.id; drawAll(); } }, 'Krokide göster')] : []),
                ...(edit ? [h('button', { type: 'button', 'data-testid': 'cam-edit-btn', onClick: () => edit.classList.toggle('open') }, 'Düzenle')] : []),
                h('button', { type: 'button', 'data-testid': 'cam-big-fs', onClick: () => { (document.fullscreenElement ? document.exitFullscreen() : ov.requestFullscreen?.())?.catch?.(() => { }); } }, '⛶'),
                h('button', { type: 'button', 'data-testid': 'cam-big-close', onClick: () => closeBig() }, 'Kapat ✕')),
            ptz, ...(dev ? [dev] : []), ...(edit ? [edit] : []), ...(cam.canPtz && api.configured ? [h('div', { class: 'cam-ptz-note' }, 'PTZ: basılı tutun, bırakınca durur')] : []));
        root.append(ov); requestAnimationFrame(() => ov.classList.add('show'));
        let s;
        if (env.noLive) {                                       // iPhone: canlı video yerine saniyede bir kare
            const img = h('img', { class: 'cam-snap', alt: '', 'data-testid': 'cam-big-snap', style: 'width:100%;height:100%;object-fit:contain' }); v.replaceWith(img);
            s = createSnapshotSession({ fetchTicket: () => api.ticket(cam.id), frameUrl: api.frameUrl, setImage: (u) => { if (u) img.src = u; else img.removeAttribute('src'); }, onState: (x) => { setTileState(stateEl, x); if (x.state === 'REVOKED') ptzStop(); } });
            img.addEventListener('load', () => { stateEl.style.display = 'none'; }); img.addEventListener('error', () => s.onImageError());
        } else {
            s = createLiveSession({ fetchTicket: () => api.ticket(cam.id), gatewayUrl: api.gatewayUrl, renew: api.renew, setSource: (u) => { if (u) { v.src = u; v.play?.().catch(() => { }); } else { v.removeAttribute('src'); v.load?.(); } }, onState: (x) => { setTileState(stateEl, x); if (x.state === 'REVOKED') ptzStop(); } });
            v.addEventListener('playing', () => { stateEl.style.display = 'none'; }); v.addEventListener('error', () => { if (v.getAttribute('src')) void s.onStreamError(); });
            watchStall(v, () => void s.onStreamError(), { isAlive: () => alive() && ov.isConnected });
        }
        if (api.configured) void s.start(); else setTileState(stateEl, { state: 'ERROR', text: 'Kamera köprüsü tanımlı değil' });
        // PTZ bileti: yalnız büyük görünüm açıkken, ayrı eylem (CAMERA_PTZ) için ve kısa aralıkla yenilenir
        let ptzT = null, ptzAt = 0, mv = null;
        const ptzTicket = async () => { if (!ptzT || Date.now() - ptzAt > 25000) { const r = await api.ticket(cam.id, 'CAMERA_PTZ'); if (!r.ok) { ptzT = null; return null; } ptzT = r.ticket; ptzAt = Date.now(); } return ptzT; };
        const send = async (v2) => { const t = await ptzTicket(); if (t) await api.ptz(t, v2).catch(() => { }); };
        function ptzGo(v2) { if (mv) clearInterval(mv); const body2 = { pan: 0, tilt: 0, zoom: 0, odak: 0, ...v2 }; void send(body2); mv = setInterval(() => void send(body2), 400); }
        function ptzStop() { if (mv) { clearInterval(mv); mv = null; } void send({ dur: true }); }
        function ptzBtn(t, p, q) { return h('button', { type: 'button', onPointerdown: (e) => { e.preventDefault(); ptzGo({ pan: p, tilt: q }); }, onPointerup: ptzStop, onPointerleave: ptzStop, onPointercancel: ptzStop }, t); }
        const ovAlive = () => ov.isConnected && big?.ov === ov;
        big = { s, ov, ptzStop, cam };
        if (dev) void konumYukle();
        history.replaceState(null, '', `#/kameralar?kamera=${encodeURIComponent(cam.id)}`);
    }
    function closeBig(silent) {
        if (!big) return; big.ptzStop(); big.s.stop(); big.ov.remove(); big = null; st.big = null;
        if (!silent) { history.replaceState(null, '', '#/kameralar'); drawGrid(); }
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
    const onKey = (e) => { if (!alive()) return; if (e.key === 'Escape' && big) closeBig(); if (!big && st.view === 'LIVE') { if (e.key === 'ArrowRight') { st.page++; drawGrid(); } if (e.key === 'ArrowLeft') { st.page = Math.max(0, st.page - 1); drawGrid(); } } };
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
    const dispose = () => { if (disposed) return; disposed = true; stopTiles(); closeBig(true); if (tvTimer) clearInterval(tvTimer); removeEventListener('keydown', onKey); clearInterval(wd); };
    // başka ekrana geçilince (kök DOM'dan çıkınca) açık tüm canlı görüntüler ve yenileme zamanlayıcıları kapanır
    const wd = setInterval(() => { if (!root.isConnected) dispose(); }, 1500);
    return dispose;
}
