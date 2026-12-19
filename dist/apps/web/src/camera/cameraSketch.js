// KMI r26 · Kamera kroki (2D zemin + asma kat, 3D). Ender'in onayladığı çizim (kroki.html) KMI'ye taşındı; geometri kmi_next.camera_sketch_layout'ta,
// kamera konumları kmi_next.cameras'ta durur (KMI kanoniktir, köprü JSON dosyalarıyla ikinci ana veri YOK).
// Yalnız yetkili kameralar çizilir; konumu DOĞRULANMAMIŞ olanlar turuncu ("yeri tahmini") görünür.
import { h } from '../../../../packages/ui/src/h.js';
import { CATEGORY_TR } from './cameraModel.js';
import { createSnapshotSession } from './liveSession.js';
import { clampPoint, normDeg, angleTo, cleanName, unplacedList, zoomBox } from './sketchEdit.js';
const NS = 'http://www.w3.org/2000/svg';
const DEG = 180 / Math.PI;
const markerOf = (p) => ({ id: p.id, kat: p.floor === 'ASMA' ? 'asma' : 'zemin', x: Number(p.sketchX), y: Number(p.sketchY), yon: (Number(p.directionRad) || 0) * DEG, ok: !!p.sketchVerified, ad: p.name, category: p.category });

export async function renderCameraSketch(host, deps) {
    const { api, cameras, access, onOpenLive } = deps;
    host.replaceChildren(h('div', { style: 'padding:30px;color:#8b95a7' }, 'Kroki yükleniyor…'));
    let L, pts;
    try { const [lay, p] = await Promise.all([api.sketchLayout(), api.sketchPoints()]); L = lay; pts = p; }
    catch { host.replaceChildren(h('div', { class: 'cam-empty', 'data-testid': 'sk-denied' }, 'Krokiyi görme yetkiniz yok.')); return; }
    if (!L?.layout) { host.replaceChildren(h('div', { class: 'cam-empty', 'data-testid': 'sk-nolayout' }, 'Bina krokisi henüz yüklenmemiş.')); return; }
    const bina = L.layout; let marks = pts.map(markerOf);
    const editMode = { on: false }; let kat = 'zemin', vb = null, secili = null, hl = null, placing = null, arama = '', kare = null, cur = null, surukle = false;
    const geri = [];                                                       // son işlemler (Geri al)
    const camById = (id) => cameras.find((c) => c.id === id);
    const $ = (sel) => host.querySelector(sel);
    const plan = h('div', { class: 'plan', 'data-testid': 'sk-plan' }), plan3d = h('div', { class: 'plan3d', style: 'display:none', 'data-testid': 'sk-3d' }), side = h('div', { class: 'side' });
    const tip = h('div', { class: 'tip' }), hint = h('div', { class: 'hint' });
    const legend = h('div', { class: 'legend' }, h('i', { style: 'background:#2563eb' }), 'Yeri doğrulandı', h('i', { style: 'background:#d97706' }), 'Yeri tahmini');
    const tabs = h('div', { style: 'position:absolute;left:12px;top:46px;z-index:4;display:flex;gap:6px' });
    host.replaceChildren(plan, plan3d, side, legend, tabs, hint, tip);
    const tabBtn = (k, label) => h('button', { type: 'button', 'data-testid': `sk-tab-${k}`, class: kat === k ? 'on' : '', onClick: () => { if (secili && secili.kat !== k) secili = null; if (k === '3d' && editMode.on) { kat = k; duzenleKapat(); } kat = k; vb = null; drawAll(); } }, label);
    const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
    const list = () => marks.filter((m) => m.kat === kat);
    const adKutu = h('div', { class: 'ad-kutu', style: 'display:none' }); const arac = h('div', { class: 'arac' }); host.append(adKutu, arac);

    function draw2d() {
        plan.replaceChildren(); const W = bina.W, D = bina.D, m = 1.6;
        if (!vb) vb = [-m, -m - 1.4, W + 2 * m + (editMode.on ? 3 : 5), D + 2 * m + 2.4];
        const svg = el('svg', { viewBox: vb.join(' '), preserveAspectRatio: 'xMidYMid meet' }, plan);
        svg.innerHTML = '<defs><radialGradient id="koniMavi" cx="0" cy="0" r="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#3b82f6" stop-opacity=".55"/><stop offset="1" stop-color="#3b82f6" stop-opacity=".05"/></radialGradient><radialGradient id="koniTuruncu" cx="0" cy="0" r="1"><stop offset="0" stop-color="#f59e0b" stop-opacity=".32"/><stop offset="1" stop-color="#f59e0b" stop-opacity=".04"/></radialGradient><pattern id="tarali" width=".5" height=".5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".5" height=".5" fill="#111827"/><path d="M0 0V.5" stroke="#334155" stroke-width=".12"/></pattern><pattern id="izgara" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#16203a" stroke-width=".03"/></pattern></defs>';
        const g = el('g', {}, svg);
        el('rect', { x: 0, y: 0, width: W, height: D, fill: '#0f172a' }, g); el('rect', { x: 0, y: 0, width: W, height: D, fill: 'url(#izgara)' }, g);
        const ust = el('text', { x: 0, y: -.6, class: 'ust-yazi' }, g);
        ust.textContent = kat === 'zemin' ? `ZEMİN KAT · bina yaklaşık ${W.toFixed(0)} × ${D.toFixed(1).replace('.', ',')} m · üretim alanı ${(bina.W_uretim || W).toFixed(1).replace('.', ',')} m + giriş bölümü${bina.olcum ? ' · dış ölçü uydudan, iç bölmeler yaklaşık' : ''}` : 'ASMA KAT · ofis katı, giriş bölümünün üstünde · ölçüler yaklaşık';
        if (kat === 'zemin') {
            const Z = bina.zemin, MK = Z.makineler || [];
            const icMak = (x, y) => MK.find((k) => x > k.x - .3 && x < k.x + k.w + .3 && y > k.y - .3 && y < k.y + k.h + .3);
            for (const o of Z.odalar || []) { const [x, y, w, hh] = o.r; el('rect', { x, y, width: w, height: hh, fill: o.cikis ? '#0f3d2a' : o.koridor ? '#111a2b' : o.ek ? '#1b2740' : '#162033', stroke: o.cikis ? '#22c55e' : '#334155', 'stroke-width': .08 }, g); }
            el('text', { x: (bina.W_uretim || W) * .47, y: D * .624, class: 'etk baslik' }, g).textContent = 'ÜRETİM ALANI';
            for (const k of MK) el('rect', { x: k.x, y: k.y, width: k.w, height: k.h, rx: .35, fill: k.cikacak ? 'url(#tarali)' : '#1b2a44', 'fill-opacity': k.cikacak ? 1 : .9, stroke: k.cikacak ? '#64748b' : '#eab308', 'stroke-opacity': k.cikacak ? .8 : .55, 'stroke-width': .07, 'stroke-dasharray': k.cikacak ? '.3 .2' : 'none' }, g);
            for (const p of Z.lines) { const mx = p.reduce((t, q) => t + q[0], 0) / p.length, my = p.reduce((t, q) => t + q[1], 0) / p.length; const k = icMak(mx, my); el('polyline', { points: p.map((q) => q.join(',')).join(' '), fill: 'none', stroke: k ? (k.cikacak ? '#475569' : '#94a3b8') : '#5b6b84', 'stroke-width': k ? .06 : .1, 'stroke-opacity': k ? .75 : 1, 'stroke-linejoin': 'round' }, g); }
            for (const d of Z.duvarlar || []) el('line', { x1: d[0], y1: d[1], x2: d[2], y2: d[3], stroke: '#cbd5e1', 'stroke-width': .16 }, g);
            for (const k of Z.kapilar || []) { const Lk = k.L || 1.4, tr = k.tur === 'turnike', renk = tr ? '#f59e0b' : '#22c55e'; el('rect', k.dik ? { x: k.x - .2, y: k.y - Lk / 2, width: .4, height: Lk, fill: renk, rx: .08 } : { x: k.x - Lk / 2, y: k.y - .2, width: Lk, height: .4, fill: renk, rx: .08 }, g); if (!k.metin) continue; el('text', { x: k.dik ? (k.ic ? k.x : k.x + .45) : k.x, y: k.dik ? (k.ic ? k.y - Lk / 2 - .3 : k.y + .15) : k.y - .45, class: 'kapi' + (tr ? ' turnike' : ''), 'text-anchor': k.dik && !k.ic ? 'start' : 'middle' }, g).textContent = k.metin; }
            for (const c of Z.cols) el('rect', { x: c[0], y: c[1], width: c[2], height: c[3], fill: '#475569', rx: .05 }, g);
            for (const t of Z.masalar || []) { const kp = t.tur === 'kompresor'; el(kp ? 'circle' : 'rect', kp ? { cx: t.x + t.w / 2, cy: t.y + t.h / 2, r: t.w / 2, fill: '#1e3a5f', stroke: '#38bdf8', 'stroke-width': .05 } : { x: t.x, y: t.y, width: t.w, height: t.h, rx: .15, fill: '#3a2f1a', stroke: '#d6a24a', 'stroke-width': .05 }, g); el('text', { x: t.x + t.w / 2, y: t.y + t.h / 2 + (kp ? .1 : .14), class: 'mak-model', style: kp ? 'fill:#bae6fd;font-size:.24px;font-weight:600' : 'fill:#f3d9a4;font-size:.38px;font-weight:600' }, g).textContent = t.metin; }
            for (const o of Z.odalar || []) { const [x, y, w, hh] = o.r; o.metin.split('\n').forEach((mm, i, a) => { el('text', { x: x + w / 2, y: y + hh / 2 + .18 + (i - (a.length - 1) / 2) * .62, class: 'etk oda' }, g).textContent = mm; }); }
            for (const k of MK) {
                const cx = k.x + k.w / 2, cy = k.y + k.h / 2, bw = Math.max(2.2, k.model.length * .21 + .5);
                el('rect', { x: cx - bw / 2, y: cy - .78, width: bw, height: 1.45, rx: .3, fill: '#0b1220', 'fill-opacity': .88, stroke: k.cikacak ? '#64748b' : '#eab308', 'stroke-opacity': .6, 'stroke-width': .04 }, g);
                el('text', { x: cx, y: cy + .05, class: 'mak-no' + (k.cikacak ? ' cik' : '') }, g).textContent = k.cikacak ? 'ÇIKACAK' : k.no + (k.emin ? '' : ' ?');
                el('text', { x: cx, y: cy + .5, class: 'mak-model' }, g).textContent = k.cikacak ? 'yerinden kalkacak' : k.model;
            }
        } else {
            el('text', { x: (bina.W_uretim || W) / 2, y: D / 2, class: 'etk baslik' }, g).textContent = 'ÜRETİM ALANI (alt kat)';
            el('polygon', { points: bina.asma.taban.map((q) => q.join(',')).join(' '), fill: '#172235', stroke: '#cbd5e1', 'stroke-width': .1 }, g);
            for (const o of bina.asma.odalar) el('rect', { x: o.x + .08, y: o.y + .08, width: o.w - .16, height: o.h - .16, rx: .2, fill: '#1e3a5f', 'fill-opacity': .55, stroke: '#64748b', 'stroke-width': .05 }, g);
            for (const o of bina.asma.odalar) el('text', { x: o.x + o.w / 2, y: o.y + o.h / 2 + .18, class: 'etk oda' }, g).textContent = o.metin;
        }
        el('rect', { x: 0, y: 0, width: W, height: D, fill: 'none', stroke: '#cbd5e1', 'stroke-width': .2 }, g);
        const oy = D + 1; el('path', { d: `M0 ${oy}h10M0 ${oy - .25}v.5M5 ${oy - .18}v.36M10 ${oy - .25}v.5`, stroke: '#94a3b8', 'stroke-width': .06, fill: 'none' }, g); el('text', { x: 10.4, y: oy + .22, class: 'ust-yazi' }, g).textContent = '10 m';
        for (const e of (bina.etiketler || []).filter((x) => x.kat === 'zemin' && kat === 'zemin' && x.tur !== 'baslik')) el('text', { x: e.x, y: e.y, class: 'etk ' + (e.tur || '') }, g).textContent = e.metin;
        cur = { svg, k1: el('g', {}, g), k2: el('g', {}, g), uc: el('g', {}, g), dugum: new Map() };
        drawMarks();
        svg.addEventListener('click', (ev) => { if (!editMode.on || surukle) return; if (placing) { const p = pt(svg, ev), c = placing; placing = null; yerlestir(c, p); } else if (secili) { secili = null; drawMarks(); drawSide(); } });
        pan(svg); ipucu();
    }
    function ipucu(t) { hint.textContent = t ?? (editMode.on ? (placing ? `"${placing.name}" için plana dokunun.` : secili ? 'Noktayı sürükleyin: yer · uçtaki halkayı çevirin: bakış yönü · adı yanındaki kutudan değiştirin' : 'Kamerayı listeden plana sürükleyin ya da krokideki bir kameraya dokunun') : 'Numaraya tıklayın: canlı görüntü · tekerlek: yakınlaş · sürükle: kaydır'); }
    // Yalnız kamera işaretleri çizilir (bina çizimi durur). Sürüklerken düğümler YENİDEN KURULMAZ, yerleri güncellenir: dokunmatikte parmak bağlantısı kopmaz.
    const koniD = (c) => { const a = c.yon * Math.PI / 180, R = 3.4, f = .5; return `M0 0L${R * Math.cos(a - f)} ${R * Math.sin(a - f)}A${R} ${R} 0 0 1 ${R * Math.cos(a + f)} ${R * Math.sin(a + f)}Z`; };
    function drawMarks() {
        if (!cur) return; cur.k1.replaceChildren(); cur.k2.replaceChildren(); cur.uc.replaceChildren(); cur.dugum.clear();
        list().forEach((c, i) => {
            const cls = 'kam' + (c.ok ? '' : ' est') + (hl === c.id || (editMode.on && secili === c) ? ' hl' : '');
            const kk = el('g', { class: cls }, cur.k1), koni = el('path', { class: 'koni' }, kk);
            const k = el('g', { class: cls, 'data-id': c.id, 'data-testid': 'sk-marker' }, cur.k2); if (editMode.on) el('circle', { r: 1.1, fill: 'transparent' }, k); el('circle', { class: 'nokta', r: .5 }, k); el('text', { class: 'no', y: .22 }, k).textContent = camById(c.id)?.cameraNo ?? i + 1;
            cur.dugum.set(c.id, { kk, koni, k });
            k.addEventListener('pointerenter', (ev) => { if (surukle || ev.pointerType === 'touch' || (editMode.on && secili === c)) return; hl = c.id; tip.innerHTML = ''; tip.append(h('b', {}, c.ad), h('br'), c.ok ? 'Yeri doğrulandı' : 'Yeri tahmini', h('br'), h('span', { style: 'color:#94a3b8' }, editMode.on ? 'Sürükleyin veya dokunun' : 'Tıklayın: canlı görüntü')); tip.style.display = 'block'; tip.style.left = ev.clientX + 14 + 'px'; tip.style.top = ev.clientY - 10 + 'px'; });
            k.addEventListener('pointerleave', () => { hl = null; tip.style.display = 'none'; });
            k.addEventListener('pointerdown', (ev) => { if (!editMode.on || ev.button > 0) return; ev.stopPropagation(); ev.preventDefault(); tasi(ev, c); });
            k.addEventListener('click', (ev) => { ev.stopPropagation(); if (!editMode.on) flyTo(cur.svg, c, () => onOpenLive?.({ id: c.id })); });
        });
        if (editMode.on && secili && secili.kat === kat) {
            const c = secili, d = cur.dugum.get(c.id); if (d) {
                d.hat = el('line', { class: 'uc-hat' }, cur.uc); d.uc = el('g', { class: 'uc', 'data-testid': 'sk-rotate' }, cur.uc); el('circle', { r: 1.3, fill: 'transparent' }, d.uc); el('circle', { r: .5, class: 'uc-nokta' }, d.uc);
                d.uc.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; ev.stopPropagation(); ev.preventDefault(); cevir(ev, c); });
                d.uc.addEventListener('click', (ev) => ev.stopPropagation());
            }
        }
        list().forEach(guncelle); adYeri();
    }
    function guncelle(c) {
        const d = cur?.dugum.get(c.id); if (!d) return; const t = `translate(${c.x},${c.y})`; d.kk.setAttribute('transform', t); d.k.setAttribute('transform', t); d.koni.setAttribute('d', koniD(c));
        if (d.uc) { const a = c.yon * Math.PI / 180, R = 4.2, x = c.x + R * Math.cos(a), y = c.y + R * Math.sin(a); d.uc.setAttribute('transform', `translate(${x},${y})`); for (const [n, v] of [['x1', c.x + .5 * Math.cos(a)], ['y1', c.y + .5 * Math.sin(a)], ['x2', x], ['y2', y]]) d.hat.setAttribute(n, v); }
        if (c === secili) { adYeri(); const g = $('[data-testid="sk-angle"]'); if (g) g.textContent = `${Math.round(c.yon)}°`; }
    }
    // ---- ad kutusu: seçili kameranın hemen yanında (bakış yönünün tersinde) durur
    let adAlan = null, adKim = null;
    function adYeri() {
        if (!editMode.on || !secili || secili.kat !== kat || !cur?.svg.isConnected || kat === '3d') { adKutu.style.display = 'none'; adKim = null; return; }
        if (adKim !== secili) {
            const c = secili; adKim = c; adAlan = h('input', { value: c.ad, maxlength: '40', 'data-testid': 'sk-name', 'aria-label': 'Kamera adı', ...(access.edit ? {} : { readonly: 'readonly', title: 'Ad değiştirmek için kamera düzenleme yetkisi gerekir' }) });
            adAlan.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') adAlan.blur(); if (e.key === 'Escape') { adAlan.value = c.ad; adAlan.blur(); } });
            const alan = adAlan; alan.addEventListener('blur', () => { if (access.edit) void adKaydet(c, alan); }); adKutu.replaceChildren(adAlan);
        }
        const m = cur.svg.getScreenCTM(); if (!m) return; const b = host.getBoundingClientRect(), p = plan.getBoundingClientRect(), asagi = Math.sin(secili.yon * Math.PI / 180) <= 0, x = m.a * secili.x + m.e - b.left, y = m.d * (secili.y + (asagi ? .9 : -.9)) + m.f - b.top;
        adKutu.style.display = ''; const w = adKutu.offsetWidth || 180, hh = adKutu.offsetHeight || 32;
        adKutu.style.left = Math.max(4, Math.min(p.right - b.left - w - 4, x - w / 2)) + 'px'; adKutu.style.top = Math.max(4, Math.min(p.bottom - b.top - hh - 4, asagi ? y : y - hh)) + 'px';
    }
    function adKaydet(c, alan) {
        const yeni = cleanName(alan.value); if (yeni === null) { alan.value = c.ad; ipucu('Ad boş olamaz.'); return undefined; } if (yeni === c.ad) { alan.value = c.ad; return undefined; }
        const eski = c.ad; return adYaz(c, yeni, () => geri.push({ ad: 'ad', run: () => adYaz(c, eski) }));
    }
    const adUygula = (c, v) => { c.ad = v; const k = camById(c.id); if (k) k.name = v; if (adKim === c && adAlan && document.activeElement !== adAlan) adAlan.value = v; };
    function adYaz(c, yeni, tamam) {
        const eski = c.ad; adUygula(c, yeni);
        return sirala(async () => { try { await api.cameraUpdate(c.id, { name: yeni }); tamam?.(); ipucu(`Ad kaydedildi: ${yeni}`); } catch { if (c.ad === yeni) adUygula(c, eski); ipucu('Ad kaydedilemedi (yetki ya da bağlantı).'); } drawSide(); });
    }
    // ---- kayıt: istekler sırayla gider; sunucu reddederse ekran eski yerine döner
    let zincir = Promise.resolve();
    const sirala = (f) => { zincir = zincir.then(f, f); return zincir; };
    const anlik = (c) => ({ x: c.x, y: c.y, yon: c.yon, kat: c.kat, ok: c.ok });
    function kaydet(c, once, { dogrula = false, geriAl = true, mesaj = 'Kaydedildi.', katYaz = false } = {}) {
        const son = anlik(c); if (geriAl) geri.push({ ad: 'yer', run: () => { const o = anlik(c); Object.assign(c, once); if (kat !== '3d' && c.kat !== kat) kat = c.kat; secili = c; return kaydet(c, o, { geriAl: false, dogrula: once.ok, katYaz: o.kat !== once.kat, mesaj: 'Geri alındı.' }); } });
        drawMarks(); drawSide();
        return sirala(async () => { try { await api.setSketch(c.id, son.x, son.y, katYaz ? (son.kat === 'asma' ? 'ASMA' : 'ZEMIN') : null, son.yon / DEG, dogrula); ipucu(mesaj); } catch { if (JSON.stringify(anlik(c)) === JSON.stringify(son)) Object.assign(c, once); if (geriAl) geri.pop(); ipucu('Kaydedilemedi (yetki ya da bağlantı). Eski haline döndü.'); } drawMarks(); drawSide(); });
    }
    function yerlestir(cam, p, yon = 0) {
        const q = clampPoint(p.x, p.y, bina.W, bina.D), m = { id: cam.id, kat, ...q, yon, ok: false, ad: cam.name, category: cam.category }; marks.push(m); secili = m; placing = null; drawMarks(); drawSide();
        const al = () => { marks = marks.filter((x) => x !== m); if (secili === m) secili = null; };
        return sirala(async () => { try { await api.setSketch(m.id, q.x, q.y, m.kat === 'asma' ? 'ASMA' : 'ZEMIN', yon / DEG, false); geri.push({ ad: 'yerleştirme', run: () => kaldir(m, false) }); ipucu(); } catch { al(); ipucu('Yerleştirilemedi (yetki ya da bağlantı).'); } drawMarks(); drawSide(); });
    }
    function kaldir(m, geriAl = true) {
        const cam = camById(m.id); marks = marks.filter((x) => x !== m); if (secili === m) secili = null; drawMarks(); drawSide();
        return sirala(async () => { try { await api.setSketch(m.id, null, null, null, null, false); if (geriAl && cam) geri.push({ ad: 'kaldırma', run: () => { kat = m.kat; const s = yerlestir(cam, m, m.yon); return s; } }); ipucu('Krokiden kaldırıldı.'); } catch { marks.push(m); ipucu('Kaldırılamadı (yetki ya da bağlantı).'); } drawMarks(); drawSide(); });
    }
    function geriAl() { const g = geri.pop(); if (!g) return; const n = geri.length; void Promise.resolve(g.run()).then(() => { geri.length = Math.min(geri.length, n); drawAll(); }); }
    // ---- parmak/fare hareketi
    function izle(ev, hareket, bitir) {
        surukle = true; tip.style.display = 'none'; const id = ev.pointerId;
        const mv = (e) => { if (e.pointerId === id) hareket(e); }, son = (e) => { if (e.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', son); removeEventListener('pointercancel', son); setTimeout(() => { surukle = false; }, 0); bitir(e, e.type === 'pointercancel'); };
        addEventListener('pointermove', mv); addEventListener('pointerup', son); addEventListener('pointercancel', son);
    }
    function sec(c) { tip.style.display = 'none'; if (secili === c) return; secili = c; placing = null; drawMarks(); drawSide(); ipucu(); }
    function tasi(ev, c) {
        const once = anlik(c), b = pt(cur.svg, ev), bx = ev.clientX, by = ev.clientY; let oynadi = false; document.activeElement?.blur?.();
        izle(ev, (e) => { if (!oynadi && Math.hypot(e.clientX - bx, e.clientY - by) < 4) return; oynadi = true; const p = pt(cur.svg, e); Object.assign(c, clampPoint(once.x + p.x - b.x, once.y + p.y - b.y, bina.W, bina.D)); guncelle(c); },
            (e, iptal) => { if (iptal) { Object.assign(c, once); guncelle(c); return; } if (secili !== c) sec(c); if (oynadi && (c.x !== once.x || c.y !== once.y)) { c.ok = false; void kaydet(c, once); } });
    }
    function cevir(ev, c) {
        const once = anlik(c); document.activeElement?.blur?.();
        izle(ev, (e) => { const p = pt(cur.svg, e); c.yon = angleTo(c.x, c.y, p.x, p.y, e.shiftKey ? 1 : 5, c.yon); guncelle(c); }, (e, iptal) => { if (iptal) { c.yon = once.yon; guncelle(c); return; } if (c.yon !== once.yon) void kaydet(c, once); });
    }
    const yonDegis = (c, d) => { const once = anlik(c); c.yon = normDeg(c.yon + d); void kaydet(c, once); };
    /** Listeden plana sürükleme: hayalet numara parmağı izler; plan üstünde bırakılınca yerleşir. Kısa dokunuş: kamera "elde" kalır, plana dokununca yerleşir. */
    function listedenSurukle(ev, cam) {
        if (ev.button > 0) return; ev.preventDefault(); document.activeElement?.blur?.(); const hay = h('div', { class: 'hayalet' }, cam.cameraNo ?? '?'); const bx = ev.clientX, by = ev.clientY; let oynadi = false;
        izle(ev, (e) => { if (!oynadi) { if (Math.hypot(e.clientX - bx, e.clientY - by) < 5) return; oynadi = true; host.append(hay); } hay.style.left = e.clientX + 'px'; hay.style.top = e.clientY + 'px'; },
            (e, iptal) => { hay.remove(); if (iptal) return; if (!oynadi) { placing = cam; secili = null; drawMarks(); drawSide(); ipucu(); return; } const r = plan.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) void yerlestir(cam, pt(cur.svg, e)); });
    }
    const pt = (svg, ev) => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
    // sinematik geçiş: seçilen kameraya yakınlaş, sonra canlı görüntüyü aç
    function flyTo(svg, c, done) {
        const from = vb.slice(), w = from[2] * .22, hh = from[3] * .22, to = [c.x - w / 2, c.y - hh / 2, w, hh], t0 = performance.now(), ms = 650;
        const step = (n) => { const k = Math.min(1, (n - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; vb = from.map((v, i) => v + (to[i] - v) * e); svg.setAttribute('viewBox', vb.join(' ')); if (k < 1) requestAnimationFrame(step); else done(); };
        requestAnimationFrame(step);
    }
    const uygula = () => { cur?.svg.setAttribute('viewBox', vb.join(' ')); adYeri(); };
    function pan(svg) {
        const par = new Map(); let onceki = null;
        svg.addEventListener('wheel', (ev) => { ev.preventDefault(); const p = pt(svg, ev); vb = zoomBox(vb, p.x, p.y, ev.deltaY > 0 ? 1.15 : 1 / 1.15, bina.W); uygula(); }, { passive: false });
        svg.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; par.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); onceki = null; if (par.size > 1) return; const bx = ev.clientX, by = ev.clientY;
            const mv = (e) => { if (!par.has(e.pointerId)) return; const eski = par.get(e.pointerId), r = svg.getBoundingClientRect(), olc = Math.max(vb[2] / r.width, vb[3] / r.height); par.set(e.pointerId, { x: e.clientX, y: e.clientY });
                if (par.size === 1) { if (Math.hypot(e.clientX - bx, e.clientY - by) > 4) surukle = true; vb = [vb[0] - (e.clientX - eski.x) * olc, vb[1] - (e.clientY - eski.y) * olc, vb[2], vb[3]]; }
                else { surukle = true; const [a, b] = [...par.values()], m = Math.hypot(a.x - b.x, a.y - b.y); if (onceki && m > 10) { const p = pt(svg, { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 }); vb = zoomBox(vb, p.x, p.y, onceki / m, bina.W); } onceki = m; }
                uygula(); };
            const s = (e) => { par.delete(e.pointerId); onceki = null; if (par.size) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', s); removeEventListener('pointercancel', s); setTimeout(() => { surukle = false; }, 0); };
            addEventListener('pointermove', mv); addEventListener('pointerup', s); addEventListener('pointercancel', s); });
    }
    const yakin = (z) => { vb = zoomBox(vb, vb[0] + vb[2] / 2, vb[1] + vb[3] / 2, z, bina.W); uygula(); };
    // ---- seçili kameranın küçük görüntüsü: doğru kamerayı, doğru yöne çevirdiğinizi görürsünüz (2 saniyede bir kare; seçim bitince durur)
    function kareAc(id) {
        if (kare?.id === id) return kare.el; kareKapat(); if (!id || !api.configured || !api.ticket || !api.frameUrl) return null;
        const img = h('img', { alt: '', 'data-testid': 'sk-still' }), yazi = h('span', {}, 'Görüntü alınıyor…'), e = h('div', { class: 'kare' }, img, yazi);
        const s = createSnapshotSession({ everyMs: 2000, frameUrl: (t) => api.frameUrl(t), fetchTicket: () => (host.isConnected ? api.ticket(id) : Promise.resolve({ ok: false, status: 403 })), setImage: (u) => { if (!host.isConnected) { s.stop(); return; } if (u) img.src = u; else img.removeAttribute('src'); }, onState: (x) => { if (x.state === 'REVOKED' || x.state === 'ERROR') yazi.textContent = x.text ?? 'Görüntü yok'; } });
        img.addEventListener('load', () => { yazi.textContent = ''; }); img.addEventListener('error', () => { if (img.getAttribute('src')) { yazi.textContent = 'Görüntü alınamadı'; s.onImageError(); } });
        kare = { id, el: e, s }; s.start(); return e;
    }
    function kareKapat() { const k = kare; kare = null; k?.s.stop(); }
    const tus = (e) => {
        if (!host.isConnected) { removeEventListener('keydown', tus); removeEventListener('resize', adYeri); kareKapat(); return; }
        if (!editMode.on || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); geriAl(); return; }
        if (e.key === 'Escape') { e.preventDefault(); if (placing || secili) { placing = null; secili = null; drawMarks(); drawSide(); ipucu(); } else duzenle(false); return; }
        const ok = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!ok || !secili || kat === '3d') return; e.preventDefault();
        if (e.shiftKey && ok[0]) { yonDegis(secili, ok[0] * 5); return; } const once = anlik(secili); Object.assign(secili, clampPoint(secili.x + ok[0] * .1, secili.y + ok[1] * .1, bina.W, bina.D)); secili.ok = false; void kaydet(secili, once);
    };
    addEventListener('keydown', tus); addEventListener('resize', adYeri);
    function duzenleKapat() { editMode.on = false; placing = null; secili = null; host.classList.remove('edit'); }
    function duzenle(v) { editMode.on = v; placing = null; secili = null; arama = ''; vb = null; host.classList.toggle('edit', v); if (kat === '3d') kat = 'zemin'; drawAll(); }
    function drawSide() {
        if (editMode.on && kat !== '3d') { drawEditSide(); return; } kareKapat();
        const L2 = list(), yok = unplacedList(cameras, new Set(marks.map((m) => m.id))).length;
        const row = (m, i) => h('div', { class: `row${m.ok ? '' : ' est'}${hl === m.id ? ' hl' : ''}`, 'data-testid': 'sk-row', onMouseenter: () => { hl = m.id; drawMarks(); }, onMouseleave: () => { hl = null; drawMarks(); }, onClick: () => onOpenLive?.({ id: m.id }) }, h('div', { class: 'badge' }, camById(m.id)?.cameraNo ?? i + 1), h('div', {}, h('div', {}, m.ad), h('div', { class: 'alt' }, m.ok ? (CATEGORY_TR[m.category] ?? '') : 'yeri tahmini')));
        side.replaceChildren(h('h3', {}, `${kat === 'asma' ? 'Asma kat' : 'Zemin kat'} kameraları · ${L2.length}`), ...L2.map(row),
            ...(yok ? [h('div', { class: 'alt-not', 'data-testid': 'sk-missing' }, `${yok} kamera henüz krokide değil.`, ...(access.sketchEdit && kat !== '3d' ? [h('button', { type: 'button', 'data-testid': 'sk-start', onClick: () => duzenle(true) }, 'Yerleştir')] : []))] : []));
    }
    function drawEditSide() {
        const eskiListe = $('.liste')?.scrollTop ?? 0, odak = document.activeElement?.dataset?.testid === 'sk-search', c = secili, bekleyen = unplacedList(cameras, new Set(marks.map((m) => m.id)), arama), hepsi = unplacedList(cameras, new Set(marks.map((m) => m.id))).length;
        if (!c && !placing) kareKapat(); const g = c || placing ? kareAc((c ?? placing).id) : null;
        const btn = (id, yazi, f, cls = '') => h('button', { type: 'button', class: cls, 'data-testid': id, onClick: f }, yazi);
        const kart = c ? h('div', { class: 'kart', 'data-testid': 'sk-edit' }, ...(g ? [g] : []), h('div', { class: 'kart-ad' }, `${camById(c.id)?.cameraNo ?? ''} ${c.ad}`.trim()),
            h('div', { class: 'sira' }, btn('sk-left', '↺ 5°', () => yonDegis(c, -5)), h('b', { 'data-testid': 'sk-angle' }, `${Math.round(c.yon)}°`), btn('sk-right', '5° ↻', () => yonDegis(c, 5))),
            h('div', { class: 'sira' }, btn('sk-verify', c.ok ? 'Yeri doğru ✓' : 'Yeri doğru', () => { if (c.ok) return; const once = anlik(c); c.ok = true; void kaydet(c, once, { dogrula: true, geriAl: false, mesaj: 'Yeri doğrulandı.' }); }, c.ok ? 'on' : '')),
            h('div', { class: 'sira' }, btn('sk-floor', c.kat === 'asma' ? 'Zemin kata taşı' : 'Asma kata taşı', () => { const once = anlik(c); c.kat = c.kat === 'asma' ? 'zemin' : 'asma'; c.x = +(c.x + (c.x > bina.W / 2 ? -.01 : .01)).toFixed(2); c.ok = false; kat = c.kat; vb = null; void kaydet(c, once, { katYaz: true }); drawAll(); }), btn('sk-remove', 'Krokiden kaldır', () => void kaldir(c))))   // 1 cm kayma: sunucu "doğrulandı" işaretini yalnız yer değişince düşürür
            : placing ? h('div', { class: 'kart', 'data-testid': 'sk-placing' }, ...(g ? [g] : []), h('div', { class: 'kart-ad' }, `${placing.cameraNo ?? ''} ${placing.name}`.trim()), h('div', { class: 'alt' }, 'Planda yerine dokunun.')) : null;
        const ara = h('input', { type: 'search', placeholder: 'Ad veya numara ara', 'data-testid': 'sk-search', value: arama }); ara.addEventListener('input', () => { arama = ara.value; drawEditSide(); });
        const liste = h('div', { class: 'liste' }, ...bekleyen.map((k) => { const r = h('div', { class: `row est${placing === k ? ' hl' : ''}`, 'data-testid': 'sk-unplaced', 'data-id': k.id }, h('div', { class: 'badge tut' }, k.cameraNo ?? '?'), h('div', {}, k.name)); r.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'touch' && !ev.target.closest('.tut')) return; listedenSurukle(ev, k); }); r.addEventListener('click', (ev) => { if (ev.target.closest('.tut') || surukle || placing === k) return; placing = k; secili = null; drawMarks(); drawSide(); ipucu(); }); return r; }),
            ...(hepsi === 0 ? [h('div', { class: 'alt-not', 'data-testid': 'sk-all-placed' }, 'Tüm kameralar krokide.')] : bekleyen.length === 0 ? [h('div', { class: 'alt-not' }, 'Aramaya uyan kamera yok.')] : []));
        side.replaceChildren(...(kart ? [kart] : []), h('h3', { 'data-testid': 'sk-count' }, `Yerleştirilecek · ${hepsi} / ${hepsi + marks.length}`), ...(hepsi > 6 || arama ? [ara] : []), liste); liste.scrollTop = eskiListe; if (odak) { ara.focus(); ara.setSelectionRange(arama.length, arama.length); }
    }
    // ---- 3D (yalnız sekme açılınca yüklenir)
    let g3 = null;
    async function draw3d() {
        if (g3) { g3.refresh(); return; }
        plan3d.replaceChildren(h('div', { style: 'padding:30px;color:#8b95a7' }, '3B yükleniyor…'));
        const THREE = await import('../../vendor/three/three.module.min.js'); const { OrbitControls } = await import('../../vendor/three/OrbitControls.js');
        plan3d.replaceChildren();
        const W = bina.W, D = bina.D, AH = bina.asma.yukseklik, kap = plan3d;
        const sahne = new THREE.Scene(); sahne.background = new THREE.Color(0x0b0f17); sahne.fog = new THREE.Fog(0x0b0f17, 60, 140);
        const kam = new THREE.PerspectiveCamera(45, kap.clientWidth / kap.clientHeight, .1, 500);
        const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(kap.clientWidth, kap.clientHeight); kap.appendChild(r.domElement);
        const kont = new OrbitControls(kam, r.domElement); kont.target.set(W / 2, 0, D / 2); kont.maxPolarAngle = Math.PI / 2.05; kont.enableDamping = true;
        const bas = { p: new THREE.Vector3(W / 2, 46, D + 24), t: new THREE.Vector3(W / 2, 0, D / 2 + 1) }; kam.position.copy(bas.p);
        sahne.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.1)); const gun = new THREE.DirectionalLight(0xffffff, .9); gun.position.set(10, 40, 20); sahne.add(gun);
        const zemin = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: 0x1b2536 })); zemin.rotation.x = -Math.PI / 2; zemin.position.set(W / 2, 0, D / 2); sahne.add(zemin);
        const duvar = (x1, z1, x2, z2, hh, mat, y0 = 0, kal = .12, hedef = sahne) => { const Ld = Math.hypot(x2 - x1, z2 - z1); if (Ld < .05) return; const m = new THREE.Mesh(new THREE.BoxGeometry(Ld, hh, kal), mat); m.position.set((x1 + x2) / 2, y0 + hh / 2, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); hedef.add(m); };
        const dis = new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: .28 }), ic = new THREE.MeshStandardMaterial({ color: 0x64748b }), kol = new THREE.MeshStandardMaterial({ color: 0x475569 });
        [[0, 0, W, 0], [W, 0, W, D], [0, D, 0, 0]].forEach((s) => duvar(...s, 2.6, dis, 0, .25)); duvar(W, D, 0, D, .6, dis, 0, .25);
        const MK3 = bina.zemin.makineler || []; const icinde = (x, z) => MK3.some((k) => x > k.x - .2 && x < k.x + k.w + .2 && z > k.y - .2 && z < k.y + k.h + .2);
        for (const p of bina.zemin.lines) for (let i = 0; i < p.length - 1; i++) { const [x1, z1] = p[i], [x2, z2] = p[i + 1]; if (icinde((x1 + x2) / 2, (z1 + z2) / 2)) continue; duvar(x1, z1, x2, z2, 2.4, ic, 0, .1); }
        const makMat = new THREE.MeshStandardMaterial({ color: 0x2a3d5e }), kenar = new THREE.LineBasicMaterial({ color: 0xeab308 });
        for (const k of MK3) { const geo = new THREE.BoxGeometry(k.w - .3, 2.2, k.h - .3); const m = new THREE.Mesh(geo, makMat); m.position.set(k.x + k.w / 2, 1.1, k.y + k.h / 2); sahne.add(m); const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), kenar); e.position.copy(m.position); sahne.add(e); }
        for (const c of bina.zemin.cols) { const m = new THREE.Mesh(new THREE.BoxGeometry(c[2], 4, c[3]), kol); m.position.set(c[0] + c[2] / 2, 2, c[1] + c[3] / 2); sahne.add(m); }
        for (const o of bina.zemin.odalar || []) { const [x, y, w, hh] = o.r; const m = new THREE.Mesh(new THREE.BoxGeometry(w, .04, hh), new THREE.MeshStandardMaterial({ color: o.cikis ? 0x166534 : 0x22314d })); m.position.set(x + w / 2, .02, y + hh / 2); sahne.add(m); [[x, y, x + w, y], [x + w, y, x + w, y + hh], [x + w, y + hh, x, y + hh], [x, y + hh, x, y]].forEach((q) => duvar(...q, 2.4, ic, 0, .1)); }
        for (const d of bina.zemin.duvarlar || []) duvar(d[0], d[1], d[2], d[3], 2.6, dis, 0, .25);
        for (const k of bina.zemin.kapilar || []) { const Lk = k.L || 1.4, tr = k.tur === 'turnike'; const m = new THREE.Mesh(new THREE.BoxGeometry(k.dik ? .35 : Lk, 2.2, k.dik ? Lk : .35), new THREE.MeshStandardMaterial({ color: tr ? 0xf59e0b : 0x22c55e, emissive: tr ? 0x78350f : 0x166534 })); m.position.set(k.x, 1.1, k.y); sahne.add(m); }
        for (const k of MK3) {
            const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d');
            x.fillStyle = 'rgba(11,18,32,.88)'; x.strokeStyle = k.cikacak ? '#64748b' : '#eab308'; x.lineWidth = 4; x.beginPath(); x.roundRect(6, 6, 244, 116, 22); x.fill(); x.stroke();
            x.fillStyle = k.cikacak ? '#94a3b8' : '#f8fafc'; x.textAlign = 'center'; x.font = `800 ${k.cikacak ? 38 : 58}px system-ui`; x.fillText(k.cikacak ? 'ÇIKACAK' : k.no, 128, 70); x.fillStyle = '#94a3b8'; x.font = '500 24px system-ui'; x.fillText(k.cikacak ? '' : k.model, 128, 104);
            const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true })); sp.scale.set(2.8, 1.4, 1); sp.position.set(k.x + k.w / 2, 3.1, k.y + k.h / 2); sp.renderOrder = 5; sahne.add(sp);
        }
        const sh = new THREE.Shape(bina.asma.taban.map((q) => new THREE.Vector2(q[0], q[1]))); const dg = new THREE.ExtrudeGeometry(sh, { depth: .25, bevelEnabled: false }); dg.rotateX(Math.PI / 2);
        const asmaGrup = new THREE.Group(); asmaGrup.visible = false; sahne.add(asmaGrup);
        const doseme = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: 0x334155, transparent: true, opacity: .85 })); doseme.position.y = AH + .25; asmaGrup.add(doseme);
        const om = new THREE.MeshStandardMaterial({ color: 0x3b5b8a, transparent: true, opacity: .45 });
        for (const o of bina.asma.odalar) [[o.x, o.y, o.x + o.w, o.y], [o.x + o.w, o.y, o.x + o.w, o.y + o.h], [o.x + o.w, o.y + o.h, o.x, o.y + o.h], [o.x, o.y + o.h, o.x, o.y]].forEach((s) => duvar(...s, 2.6, om, AH + .25, .1, asmaGrup));
        const kamGrup = new THREE.Group(); sahne.add(kamGrup);
        const kameralar = () => { kamGrup.clear(); for (const c of marks) { if (c.kat === 'asma' && !asmaGrup.visible) continue; const yuk = c.kat === 'asma' ? AH + 2.6 : 3.4, renk = c.ok ? 0x3b82f6 : 0xf59e0b; const g = new THREE.Group(); g.position.set(c.x, yuk, c.y); g.rotation.y = -c.yon * Math.PI / 180; const gv = new THREE.Mesh(new THREE.SphereGeometry(.35, 16, 12), new THREE.MeshStandardMaterial({ color: renk, emissive: renk, emissiveIntensity: .5 })); g.add(gv); const koni = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4, 24, 1, true), new THREE.MeshBasicMaterial({ color: renk, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); koni.rotation.z = Math.PI / 2; koni.position.x = 2; g.add(koni); g.children.forEach((m) => { m.userData = c; }); kamGrup.add(g); } };
        kameralar();
        const ray = new THREE.Raycaster(), fare = new THREE.Vector2();
        const hedef = (ev) => { const b = r.domElement.getBoundingClientRect(); fare.set((ev.clientX - b.left) / b.width * 2 - 1, -(ev.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(fare, kam); const hh = ray.intersectObjects(kamGrup.children, true); return hh.length ? hh[0].object.userData : null; };
        r.domElement.addEventListener('pointermove', (ev) => { const c = hedef(ev); tip.style.display = c ? 'block' : 'none'; if (c) { tip.textContent = `${c.ad}${c.ok ? '' : ' (yeri tahmini)'}`; tip.style.left = ev.clientX + 12 + 'px'; tip.style.top = ev.clientY - 40 + 'px'; } r.domElement.style.cursor = c ? 'pointer' : ''; });
        let ucus = null;
        const uc = (p, t, ms, sonra) => { const p0 = kam.position.clone(), t0 = kont.target.clone(), s = performance.now(); ucus = (n) => { const k = Math.min(1, (n - s) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; kam.position.lerpVectors(p0, p, e); kont.target.lerpVectors(t0, t, e); if (k >= 1) { ucus = null; sonra && sonra(); } }; };
        r.domElement.addEventListener('click', (ev) => { const c = hedef(ev); if (!c) return; const yuk = c.kat === 'asma' ? AH + 2.6 : 3.4, a = c.yon * Math.PI / 180; uc(new THREE.Vector3(c.x - Math.cos(a) * 3, yuk + 1.5, c.y - Math.sin(a) * 3), new THREE.Vector3(c.x + Math.cos(a) * 4, yuk - 1.2, c.y + Math.sin(a) * 4), 1400, () => { onOpenLive?.({ id: c.id }); uc(bas.p, bas.t, 1200); }); });
        let run = true; const don = () => { if (!run || !kap.isConnected) { r.dispose(); return; } requestAnimationFrame(don); if (ucus) ucus(performance.now()); kont.update(); r.render(sahne, kam); }; don();
        addEventListener('resize', () => { if (!kap.isConnected) return; kam.aspect = kap.clientWidth / kap.clientHeight; kam.updateProjectionMatrix(); r.setSize(kap.clientWidth, kap.clientHeight); });
        g3 = { asma: (v) => { asmaGrup.visible = v; kameralar(); }, refresh: kameralar }; kam.position.set(W / 2, 80, D / 2 + 1); uc(bas.p, bas.t, 2200);
    }
    function drawAll() {
        tabs.replaceChildren(tabBtn('zemin', 'Zemin kat'), tabBtn('asma', 'Asma kat'), tabBtn('3d', '3D'),
            ...(kat === '3d' ? [h('button', { type: 'button', 'data-testid': 'sk-asma-toggle', onClick: (e) => { const on = !e.target.classList.contains('on'); e.target.classList.toggle('on', on); g3?.asma(on); } }, 'Asma katı göster')] : []),
            ...(access.sketchEdit && kat !== '3d' ? [h('button', { type: 'button', 'data-testid': 'sk-edit-toggle', class: editMode.on ? 'on' : '', onClick: () => duzenle(!editMode.on) }, editMode.on ? 'Bitti' : 'Düzenle')] : []));
        const ab = (id, yazi, baslik, f) => h('button', { type: 'button', 'data-testid': id, title: baslik, 'aria-label': baslik, onClick: f }, yazi);
        arac.replaceChildren(...(kat === '3d' ? [] : [...(editMode.on ? [ab('sk-undo', '↶ Geri al', 'Son işlemi geri al', geriAl)] : []), ab('sk-zoom-in', '+', 'Yakınlaş', () => yakin(1 / 1.35)), ab('sk-zoom-out', '−', 'Uzaklaş', () => yakin(1.35)), ab('sk-fit', 'Sığdır', 'Tüm binayı göster', () => { vb = null; draw2d(); })]));
        const flat = kat !== '3d'; plan.style.display = flat ? '' : 'none'; plan3d.style.display = flat ? 'none' : ''; side.style.display = '';
        adYeri(); if (flat) { draw2d(); } else { hint.textContent = 'Sürükle: döndür · sağ tuş: kaydır · tekerlek: yakınlaş · kameraya tıklayın: uçar ve canlı açar'; void draw3d(); }
        drawSide();
    }
    drawAll();
    if (deps.focusId) { const m = marks.find((x) => x.id === deps.focusId); if (m) { kat = m.kat; hl = m.id; drawAll(); } }
}
