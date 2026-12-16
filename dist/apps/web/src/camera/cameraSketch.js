// KMI r26 · Kamera kroki (2D zemin + asma kat, 3D). Ender'in onayladığı çizim (kroki.html) KMI'ye taşındı; geometri kmi_next.camera_sketch_layout'ta,
// kamera konumları kmi_next.cameras'ta durur (KMI kanoniktir, köprü JSON dosyalarıyla ikinci ana veri YOK).
// Yalnız yetkili kameralar çizilir; konumu DOĞRULANMAMIŞ olanlar turuncu ("yeri tahmini") görünür.
import { h } from '../../../../packages/ui/src/h.js';
import { CATEGORY_TR } from './cameraModel.js';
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
    const editMode = { on: false }; let kat = 'zemin', vb = null, secili = null, hl = null, placing = null;
    const camById = (id) => cameras.find((c) => c.id === id);
    const $ = (sel) => host.querySelector(sel);
    const plan = h('div', { class: 'plan', 'data-testid': 'sk-plan' }), plan3d = h('div', { class: 'plan3d', style: 'display:none', 'data-testid': 'sk-3d' }), side = h('div', { class: 'side' });
    const tip = h('div', { class: 'tip' }), hint = h('div', { class: 'hint' });
    const legend = h('div', { class: 'legend' }, h('i', { style: 'background:#2563eb' }), 'Yeri doğrulandı', h('i', { style: 'background:#d97706' }), 'Yeri tahmini');
    const tabs = h('div', { style: 'position:absolute;left:12px;top:46px;z-index:4;display:flex;gap:6px' });
    host.replaceChildren(plan, plan3d, side, legend, tabs, hint, tip);
    const tabBtn = (k, label) => h('button', { type: 'button', 'data-testid': `sk-tab-${k}`, class: kat === k ? 'on' : '', onClick: () => { kat = k; vb = null; drawAll(); } }, label);
    const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
    const list = () => marks.filter((m) => m.kat === kat);

    function draw2d() {
        plan.replaceChildren(); const W = bina.W, D = bina.D, m = 1.6;
        if (!vb) vb = [-m, -m - 1.4, W + 2 * m + 5, D + 2 * m + 2.4];
        const svg = el('svg', { viewBox: vb.join(' '), preserveAspectRatio: 'xMidYMid meet' }, plan);
        svg.innerHTML = '<defs><radialGradient id="koniMavi" cx="0" cy="0" r="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#3b82f6" stop-opacity=".55"/><stop offset="1" stop-color="#3b82f6" stop-opacity=".05"/></radialGradient><radialGradient id="koniTuruncu" cx="0" cy="0" r="1"><stop offset="0" stop-color="#f59e0b" stop-opacity=".32"/><stop offset="1" stop-color="#f59e0b" stop-opacity=".04"/></radialGradient><pattern id="tarali" width=".5" height=".5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".5" height=".5" fill="#111827"/><path d="M0 0V.5" stroke="#334155" stroke-width=".12"/></pattern><pattern id="izgara" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M1 0H0V1" fill="none" stroke="#16203a" stroke-width=".03"/></pattern></defs>';
        const g = el('g', {}, svg);
        el('rect', { x: 0, y: 0, width: W, height: D, fill: '#0f172a' }, g); el('rect', { x: 0, y: 0, width: W, height: D, fill: 'url(#izgara)' }, g);
        const ust = el('text', { x: 0, y: -.6, class: 'ust-yazi' }, g);
        ust.textContent = kat === 'zemin' ? `ZEMİN KAT · bina yaklaşık ${W.toFixed(0)} × ${D.toFixed(1).replace('.', ',')} m · üretim alanı ${(bina.W_uretim || W).toFixed(1).replace('.', ',')} m + giriş bölümü` : 'ASMA KAT · ofis katı, giriş bölümünün üstünde · ölçüler yaklaşık';
        if (kat === 'zemin') {
            const Z = bina.zemin, MK = Z.makineler || [];
            const icMak = (x, y) => MK.find((k) => x > k.x - .3 && x < k.x + k.w + .3 && y > k.y - .3 && y < k.y + k.h + .3);
            for (const o of Z.odalar || []) { const [x, y, w, hh] = o.r; el('rect', { x, y, width: w, height: hh, fill: o.cikis ? '#0f3d2a' : o.koridor ? '#111a2b' : o.ek ? '#1b2740' : '#162033', stroke: o.cikis ? '#22c55e' : '#334155', 'stroke-width': .08 }, g); }
            el('text', { x: 20, y: 11.35, class: 'etk baslik' }, g).textContent = 'ÜRETİM ALANI';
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
        const k1 = el('g', {}, g), k2 = el('g', {}, g);
        list().forEach((c, i) => {
            const cls = 'kam' + (c.ok ? '' : ' est') + (hl === c.id ? ' hl' : ''), a = c.yon * Math.PI / 180, R = 3.4, f = .5;
            const kk = el('g', { class: cls, transform: `translate(${c.x},${c.y})` }, k1); el('path', { class: 'koni', d: `M0 0L${R * Math.cos(a - f)} ${R * Math.sin(a - f)}A${R} ${R} 0 0 1 ${R * Math.cos(a + f)} ${R * Math.sin(a + f)}Z` }, kk);
            const k = el('g', { class: cls, transform: `translate(${c.x},${c.y})`, 'data-id': c.id, 'data-testid': 'sk-marker' }, k2); el('circle', { class: 'nokta', r: .5 }, k); el('text', { class: 'no', y: .22 }, k).textContent = camById(c.id)?.cameraNo ?? i + 1;
            k.addEventListener('pointerenter', (ev) => { hl = c.id; tip.innerHTML = ''; tip.append(h('b', {}, c.ad), h('br'), c.ok ? 'Yeri doğrulandı' : 'Yeri tahmini', h('br'), h('span', { style: 'color:#94a3b8' }, editMode.on ? 'Sürükleyin veya tıklayın' : 'Tıklayın: canlı görüntü')); tip.style.display = 'block'; tip.style.left = ev.clientX + 14 + 'px'; tip.style.top = ev.clientY - 10 + 'px'; });
            k.addEventListener('pointerleave', () => { hl = null; tip.style.display = 'none'; });
            k.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); if (editMode.on) { secili = c; drag(ev, c, svg); } });
            k.addEventListener('click', (ev) => { ev.stopPropagation(); if (!editMode.on) flyTo(svg, c, () => onOpenLive?.({ id: c.id })); });
        });
        if (editMode.on) svg.addEventListener('click', async (ev) => { if (!placing) return; const p = pt(svg, ev); const c = placing; placing = null; try { await api.setSketch(c.id, +p.x.toFixed(2), +p.y.toFixed(2), kat === 'asma' ? 'ASMA' : 'ZEMIN', 0, false); marks.push({ id: c.id, kat, x: +p.x.toFixed(2), y: +p.y.toFixed(2), yon: 0, ok: false, ad: c.name, category: c.category }); secili = marks.at(-1); } catch { hint.textContent = 'Konum kaydedilemedi (yetki?).'; } drawAll(); });
        pan(svg);
        hint.textContent = editMode.on ? 'Düzenleme: kamerayı sürükleyin · "Yeri doğrula" ile onaylayın · listeden yerleştirilmemiş kamerayı seçip plana tıklayın' : 'Numaraya tıklayın: canlı görüntü · tekerlek: yakınlaş · sürükle: kaydır';
    }
    const pt = (svg, ev) => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
    function drag(ev, c, svg) {
        ev.preventDefault(); const b = pt(svg, ev), ox = c.x, oy = c.y;
        const mv = (e) => { const p = pt(svg, e); c.x = +(ox + p.x - b.x).toFixed(2); c.y = +(oy + p.y - b.y).toFixed(2); draw2d(); };
        const up = async () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); c.ok = false; try { await api.setSketch(c.id, c.x, c.y, c.kat === 'asma' ? 'ASMA' : 'ZEMIN', (c.yon / DEG), false); } catch { hint.textContent = 'Konum kaydedilemedi.'; } drawAll(); };
        addEventListener('pointermove', mv); addEventListener('pointerup', up);
    }
    // sinematik geçiş: seçilen kameraya yakınlaş, sonra canlı görüntüyü aç
    function flyTo(svg, c, done) {
        const from = vb.slice(), w = from[2] * .22, hh = from[3] * .22, to = [c.x - w / 2, c.y - hh / 2, w, hh], t0 = performance.now(), ms = 650;
        const step = (n) => { const k = Math.min(1, (n - t0) / ms), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; vb = from.map((v, i) => v + (to[i] - v) * e); svg.setAttribute('viewBox', vb.join(' ')); if (k < 1) requestAnimationFrame(step); else done(); };
        requestAnimationFrame(step);
    }
    function pan(svg) {
        svg.addEventListener('wheel', (ev) => { ev.preventDefault(); const p = pt(svg, ev), z = ev.deltaY > 0 ? 1.15 : 1 / 1.15; vb = [p.x - (p.x - vb[0]) * z, p.y - (p.y - vb[1]) * z, vb[2] * z, vb[3] * z]; svg.setAttribute('viewBox', vb.join(' ')); }, { passive: false });
        svg.addEventListener('pointerdown', (ev) => { if (ev.button !== 0) return; const b = { x: ev.clientX, y: ev.clientY }, v0 = vb.slice(), r = svg.getBoundingClientRect(), olc = Math.max(vb[2] / r.width, vb[3] / r.height); const h2 = (e) => { vb = [v0[0] - (e.clientX - b.x) * olc, v0[1] - (e.clientY - b.y) * olc, v0[2], v0[3]]; svg.setAttribute('viewBox', vb.join(' ')); }; const s = () => { removeEventListener('pointermove', h2); removeEventListener('pointerup', s); }; addEventListener('pointermove', h2); addEventListener('pointerup', s); });
    }
    function drawSide() {
        const L2 = list(), placed = new Set(marks.map((m) => m.id)), unplaced = cameras.filter((c) => !placed.has(c.id) && c.category !== 'CNC_INTERNAL');
        const row = (m, i) => h('div', { class: `row${m.ok ? '' : ' est'}${hl === m.id ? ' hl' : ''}`, 'data-testid': 'sk-row', onMouseenter: () => { hl = m.id; draw2d(); }, onMouseleave: () => { hl = null; }, onClick: () => { if (editMode.on) { secili = m; drawAll(); } else onOpenLive?.({ id: m.id }); } }, h('div', { class: 'badge' }, camById(m.id)?.cameraNo ?? i + 1), h('div', {}, h('div', {}, m.ad), h('div', { class: 'alt' }, m.ok ? (CATEGORY_TR[m.category] ?? '') : 'yeri tahmini')));
        const sel = secili && marks.includes(secili) ? h('div', { style: 'margin:10px 0;padding:10px;border:1px solid #2a3547;border-radius:8px', 'data-testid': 'sk-edit' }, h('b', {}, secili.ad), h('label', { style: 'display:block;font-size:12px;color:#8b95a7;margin:8px 0 3px' }, `Baktığı yön: ${Math.round(secili.yon)}°`),
            h('input', { type: 'range', min: '-180', max: '180', step: '5', value: String(Math.round(secili.yon)), style: 'width:100%', onChange: async (e) => { secili.yon = +e.target.value; secili.ok = false; try { await api.setSketch(secili.id, secili.x, secili.y, secili.kat === 'asma' ? 'ASMA' : 'ZEMIN', secili.yon / DEG, false); } catch { /* yetki */ } drawAll(); } }),
            h('button', { type: 'button', style: 'margin-top:8px;width:100%', 'data-testid': 'sk-verify', onClick: async () => { try { await api.setSketch(secili.id, secili.x, secili.y, secili.kat === 'asma' ? 'ASMA' : 'ZEMIN', secili.yon / DEG, true); secili.ok = true; } catch { hint.textContent = 'Doğrulanamadı (yetki?).'; } drawAll(); } }, secili.ok ? 'Yeri doğrulandı ✓' : 'Yeri doğrula')) : null;
        side.replaceChildren(h('h3', {}, `${kat === 'zemin' ? 'Zemin kat' : 'Asma kat'} kameraları · ${L2.length}`), ...L2.map(row), ...(sel ? [sel] : []),
            ...(editMode.on && unplaced.length ? [h('h3', {}, 'Yerleştirilmemiş'), ...unplaced.map((c) => h('div', { class: 'row est', 'data-testid': 'sk-unplaced', onClick: () => { placing = c; hint.textContent = `"${c.name}" için plana tıklayın.`; } }, h('div', { class: 'badge' }, c.cameraNo ?? '?'), h('div', {}, c.name)))] : []));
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
            ...(access.sketchEdit && kat !== '3d' ? [h('button', { type: 'button', 'data-testid': 'sk-edit-toggle', class: editMode.on ? 'on' : '', onClick: () => { editMode.on = !editMode.on; placing = null; drawAll(); } }, editMode.on ? 'Düzenlemeyi bitir' : 'Düzenle')] : []));
        const flat = kat !== '3d'; plan.style.display = flat ? '' : 'none'; plan3d.style.display = flat ? 'none' : ''; side.style.display = '';
        if (flat) { draw2d(); } else { hint.textContent = 'Sürükle: döndür · sağ tuş: kaydır · tekerlek: yakınlaş · kameraya tıklayın: uçar ve canlı açar'; void draw3d(); }
        drawSide();
    }
    drawAll();
    if (deps.focusId) { const m = marks.find((x) => x.id === deps.focusId); if (m) { kat = m.kat; hl = m.id; drawAll(); } }
}
