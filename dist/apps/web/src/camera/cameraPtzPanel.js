// r42 · Döner kamera kumandası: PTZ Kamera Merkezi'ndeki K1 panelinin KMI karşılığı (yön, zoom, devriye, adımlar, ev, hızlı konumlar).
// Her istek ayrı CAMERA_PTZ bileti taşır; hangi işlemin geçeceğine köprünün izin listesi karar verir.
import { h } from '../../../../packages/ui/src/h.js';
import { DEVRIYE_OPS, normalizeKonumlar, normalizePtz, ptzHint } from './cameraModel.js';

export function createPtzPanel({ api, cam, isAlive, ptz2 }) {
    let T = null, tAt = 0, mv = null, D = null, busy = false, poll = null, disposed = false;
    const ticket = async () => { if (!T || Date.now() - tAt > 25000) { const r = await api.ticket(cam.id, 'CAMERA_PTZ'); if (!r.ok) { T = null; return null; } T = r.ticket; tAt = Date.now(); } return T; };
    const B = (label, id, onClick, o = {}) => h('button', { type: 'button', 'data-testid': id, title: o.title, class: o.cls ?? '', onClick }, label);
    const note = h('div', { class: 'pz-note', 'data-testid': 'cam-dev-note', role: 'status' }, '');
    const say = (t, bad) => { note.textContent = t; note.classList.toggle('bad', !!bad); };

    // ---- yön / zoom: basılı tutunca hareket, bırakınca DUR. DUR yalnız elle hareket sürüyorsa gider (DUR devriyeyi kapatır).
    let moveId = 0;
    const send = async (v, id) => { const t = await ticket(); if (id !== undefined && id !== moveId) return; if (!t) { say('Yetki yok ya da köprüye ulaşılamadı.', true); return; } await api.ptz(t, v).catch(() => { }); };
    const halt = () => { if (mv) { clearInterval(mv); mv = null; } moveId++; void send({ dur: true }); };
    const release = () => { if (mv) halt(); };
    const go = (v) => { if (mv) clearInterval(mv); const id = ++moveId, b = { pan: 0, tilt: 0, zoom: 0, odak: 0, ...v }; void send(b, id); mv = setInterval(() => { if (!isAlive()) { release(); return; } void send(b, id); }, 400); };
    const hold = (label, v, id, cls) => h('button', { type: 'button', class: cls ?? '', 'data-testid': id, onPointerdown: (e) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* eski tarayıcı */ } go(v); }, onPointerup: release, onPointercancel: release, onLostpointercapture: release }, label);
    const pad = h('div', { class: 'pz-pad' }, ...[['↖', -1, 1, 'ul'], ['▲', 0, 1, 'u'], ['↗', 1, 1, 'ur'], ['◀', -1, 0, 'l'], ['▶', 1, 0, 'r'], ['↙', -1, -1, 'dl'], ['▼', 0, -1, 'd'], ['↘', 1, -1, 'dr']].map(([t, p, q, c]) => hold(t, { pan: p, tilt: q }, `cam-ptz-${c}`, `p-${c}`)), B('DUR', 'cam-ptz-stop', halt, { cls: 'p-dur' }));
    const zoom = h('div', { class: 'pz-row2' }, hold('− Uzak', { zoom: -1 }, 'cam-ptz-out'), hold('+ Yakın', { zoom: 1 }, 'cam-ptz-in'));
    const onHide = () => { if (document.hidden) release(); };
    globalThis.addEventListener?.('blur', release); document.addEventListener('visibilitychange', onHide);

    // ---- panel içi soru (tam ekrandan çıkarmasın diye tarayıcının kendi onay penceresi kullanılmaz)
    const ask = h('div', { class: 'pz-ask', 'data-testid': 'cam-ask', style: 'display:none' }); let askDone = null;
    const question = (text, { input = null, yes = 'Evet' } = {}) => new Promise((res) => {
        askDone?.(null); const inp = input === null ? null : h('input', { value: input, maxlength: '20', 'data-testid': 'cam-ask-input', 'aria-label': text });
        const done = (v) => { if (askDone !== done) return; askDone = null; ask.style.display = 'none'; ask.replaceChildren(); res(v); }; askDone = done;
        const ok = () => { if (inp && !inp.value.trim()) { inp.focus(); return; } done(inp ? inp.value.trim() : true); };
        inp?.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') { e.stopPropagation(); done(null); } });
        ask.replaceChildren(h('div', {}, text), ...(inp ? [inp] : []), h('div', { class: 'pz-row2' }, B('Vazgeç', 'cam-ask-no', () => done(null)), B(yes, 'cam-ask-yes', ok, { cls: 'mavi' }))); ask.style.display = ''; inp?.focus(); ask.scrollIntoView?.({ block: 'nearest' });
    });

    const body = h('div', { class: 'pz-body' }); const el = h('div', { class: 'cam-pz', 'data-testid': 'cam-ptz' }, h('div', { class: 'pz-head' }, h('i', { class: 'pz-led', 'data-testid': 'cam-led' }), 'KUMANDA'), pad, zoom, body, ask, note);

    // ------------------------------------------------------------------ yeni köprü: tam K1 paneli
    async function op(islem, deger, okText) {
        if (busy) return; busy = true; el.classList.add('busy'); release();
        try {
            const t = await ticket(); if (!t) { say('Yetki yok ya da köprüye ulaşılamadı.', true); return; }
            const r = await api.ptzIslem(t, islem, deger); const d = normalizePtz(r.body);
            if (r.ok && d) { D = d; draw(); say(okText ?? ptzHint(d)); return; }
            if (r.status === 409 && r.body?.hata === 'LISTE_DEGISTI') { await refresh(true); say('Liste bu sırada başka biri tarafından değişti; güncellendi. Tekrar deneyin.', true); return; }
            say(r.body?.mesaj || (r.status === 403 ? 'Bu işlem için PTZ yetkiniz yok.' : 'Komut gönderilemedi.'), true);
        } finally { busy = false; el.classList.remove('busy'); }
    }
    async function refresh(force) { if (busy && !force) return; const t = await ticket(); if (!t) { if (!D) say('Yetki yok ya da köprüye ulaşılamadı.', true); return; } const d = normalizePtz(await api.ptzDurum(t)); if (disposed || (busy && !force)) return; if (!d) { if (!D) say('Kumanda durumu okunamadı.', true); return; } const first = !D; D = d; draw(); if (first) say(ptzHint(d), d.sim); }
    const count = () => D.adimlar.length; const stepWait = () => (D.adim === 0 ? D.ev.bekle : D.adimlar[D.adim - 1] ?? 15);
    const ui = {}; let wTimer = null, favSig = '';
    function build() {
        ui.dev = B('▶ Devriye başlat', 'cam-dev-toggle', () => void op(D?.devriye ? 'devriye/durdur' : 'devriye/baslat', {}), { cls: 'dev' });
        ui.no = h('span', { class: 'now', 'data-testid': 'cam-step-now' }); ui.steps = h('div', { class: 'pz-steps', 'data-testid': 'cam-steps' });
        ui.wait = h('input', { type: 'number', min: '1', max: '600', 'data-testid': 'cam-step-wait', 'aria-label': 'Adımda bekleme (saniye)', onChange: () => void setWait(Number(ui.wait.value)) });
        ui.ev = B('🔒 Ev', 'cam-ev-save', async () => { const k = D?.ev.kayitli; if (await question(k ? 'Ev konumu kilitli. Kilit açılıp kameranın ŞU ANKİ yeri yeni ev olarak kaydedilsin mi?' : 'Kameranın şu anki yeri ev (0. adım) olarak kaydedilsin mi?', { yes: 'Kaydet' })) void op('ev/kaydet', k ? { kilit_ac: true } : {}, 'Ev konumu kaydedildi ve kilitlendi.'); }, { title: 'Ev konumunu değiştir' });
        ui.gen = B('Adımları oluştur', 'cam-step-gen', async () => { if (await question('Kamera eski devriye yolunu bir kez gezip her durağı adım olarak kaydedecek (1-2 dakika). Başlasın mı?', { yes: 'Başlat' })) void op('adim/olustur', {}); });
        ui.favs = h('div', { class: 'pz-favs', 'data-testid': 'cam-favs' });
        body.replaceChildren(h('div', { class: 'pz-row2 ana' }, ui.dev, B('⌂ Eve dön', 'cam-ev-go', () => void op('ev/git', {}, 'Ev konumuna gidiyor…'))),
            h('div', { class: 'pz-sec' }, 'DEVRİYE ADIMLARI', ui.no), ui.steps,
            h('div', { class: 'pz-row3' }, B('◀ Önceki', 'cam-step-prev', () => step(-1)), B('✔ Kaydet', 'cam-step-save', () => { if (!D) return; if (D.adim === 0) { say('0. adım ev konumudur; değiştirmek için "🔒 Ev" düğmesini kullanın.', true); return; } void op('adim/kaydet', { i: D.adim, beklenen: count() }, `${D.adim}. adımın yeri kaydedildi.`); }, { cls: 'mavi', title: 'Kameranın şu anki yerini bu adıma kaydet' }), B('Sonraki ▶', 'cam-step-next', () => step(1))),
            h('div', { class: 'pz-row3' }, B('＋ Ekle', 'cam-step-add', () => { if (D) void op('adim/ekle', { sonra: Math.min(D.adim, count()), beklenen: count() }, 'Yeni adım eklendi.'); }, { title: 'Şu anki yeri, bu adımdan sonraya yeni adım olarak ekle' }), B('✕ Sil', 'cam-step-del', async () => { if (!D) return; const i = D.adim, n = count(); if (i < 1) { say('Ev konumu (0. adım) silinemez.', true); return; } if (await question(`${i}. adım silinsin mi?`, { yes: 'Sil' })) void op('adim/sil', { i, beklenen: n }, `${i}. adım silindi.`); }), ui.ev),
            h('div', { class: 'pz-wait' }, 'Bekleme', B('−', 'cam-wait-minus', () => void setWait(Number(ui.wait.value) - 5)), ui.wait, B('+', 'cam-wait-plus', () => void setWait(Number(ui.wait.value) + 5)), 'sn', ui.gen),
            h('div', { class: 'pz-sec' }, 'HIZLI KONUMLAR'), ui.favs, B('＋ Yeni konum ekle', 'cam-fav-add', async () => { const ad = await question('Kameranın şu anki yeri yeni konum olarak kaydedilecek. Konumun adı:', { input: '', yes: 'Ekle' }); if (ad) void op('konum/ekle', { ad }, `"${ad}" eklendi.`); }, { cls: 'ekle' }));
    }
    const step = (d) => { if (D) { const n = count() + 1; void op('adim/git', { i: (D.adim + d + n) % n }); } };
    const setWait = (sn) => { if (!D || !Number.isFinite(sn)) return; const v = Math.min(600, Math.max(1, Math.round(sn))), i = D.adim; ui.wait.value = v; clearTimeout(wTimer); wTimer = setTimeout(() => { wTimer = null; void op('adim/bekle', { i, sn: v }, `Bekleme ${v} sn.`); }, 350); };
    function draw() {
        el.querySelector('.pz-led').classList.toggle('on', D.devriye);
        ui.dev.textContent = D.devriye ? '■ Devriyeyi durdur' : '▶ Devriye başlat'; ui.dev.classList.toggle('on', D.devriye);
        ui.no.textContent = D.adim === 0 ? 'Şu an: ⌂ ev (0)' : `Şu an: ${D.adim}. adım`;
        ui.steps.replaceChildren(...Array.from({ length: count() + 1 }, (_, i) => h('button', { type: 'button', class: `${i === 0 ? 'ev ' : ''}${i === D.adim ? (D.devriye ? 'dv' : 'on') : ''}`, 'data-testid': 'cam-step', 'data-i': String(i), title: `${i === 0 ? 'Ev konumu' : `${i}. adım`} · ${i === 0 ? D.ev.bekle : D.adimlar[i - 1]} sn`, onClick: () => void op('adim/git', { i }) }, i === 0 ? '⌂ 0' : String(i))));
        if (document.activeElement !== ui.wait && !wTimer) ui.wait.value = stepWait();
        ui.ev.textContent = D.ev.kayitli ? '🔒 Ev' : '⌂ Ev burası'; ui.gen.style.display = !count() && D.eskiAlan ? '' : 'none';
        const sig = JSON.stringify([D.konumlar, D.konumAktif]); if (sig === favSig || (ui.favs.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && !busy)) return; favSig = sig;
        ui.favs.replaceChildren(...D.konumlar.map((f) => {
            const ex = { k: f.k, beklenen: f.ad };
            return h('div', { class: `fav${f.k === D.konumAktif ? ' akt' : ''}`, 'data-testid': 'cam-fav' },
                h('button', { type: 'button', class: `git${f.kayitli ? '' : ' bos'}`, 'data-testid': 'cam-fav-go', title: 'Bu konuma git', onClick: () => (f.kayitli ? void op('konum/git', ex, `${f.ad}: gidiyor…`) : say('Önce kamerayı çevirip 💾 ile kaydedin.', true)) }, `★ ${f.ad}${f.kayitli ? '' : ' (boş)'}`),
                B('✎', 'cam-fav-name', async () => { const ad = await question('Konumun yeni adı (en fazla 20 harf):', { input: f.ad, yes: 'Kaydet' }); if (ad && ad !== f.ad) void op('konum/ad', { ...ex, ad }, 'Ad değişti.'); }, { title: 'Adını değiştir' }),
                B('💾', 'cam-fav-save', async () => { if (await question(`Kameranın şu anki yeri "${f.ad}" olarak kaydedilsin mi?`, { yes: 'Kaydet' })) void op('konum/kaydet', ex, `"${f.ad}" kaydedildi.`); }, { title: 'Şu anki yeri bu konuma kaydet' }),
                B('✕', 'cam-fav-del', async () => { if (await question(`"${f.ad}" konumu silinsin mi?`, { yes: 'Sil' })) void op('konum/sil', ex, `"${f.ad}" silindi.`); }, { cls: 'sil', title: 'Bu konumu sil' }),
                h('label', { title: 'Bekleme (sn). 0 = orada kalır; ör. 30 = 30 sn bakıp devriyeye/eve döner' }, h('input', { type: 'number', min: '0', max: '3600', value: f.bekle, 'data-testid': 'cam-fav-wait', 'aria-label': `${f.ad} bekleme (saniye)`, onChange: (e) => { const sn = Math.min(3600, Math.max(0, Math.round(Number(e.target.value) || 0))); e.target.blur(); void op('konum/bekle', { ...ex, sn }, `${f.ad}: bekleme ${sn} sn.`); } }), '″'));
        }));
    }

    // ------------------------------------------------------------------ eski köprü (r42 yaması kurulmadan): r35/r37 düğmeleri
    function buildLegacy() {
        let armed = null; const run = async (fn, okT, badT) => { const t = await ticket(); if (!t) { say('Yetki yok ya da köprüye ulaşılamadı.', true); return; } let ok = false; try { ok = await fn(t); } catch { ok = false; } say(ok ? okT : badT, !ok); };
        const ops = DEVRIYE_OPS.map((o) => B(o.label, `cam-dev-${o.op}`, (e) => { const b = e.currentTarget; if (o.danger && armed !== o.op) { armed = o.op; b.textContent = 'Emin misiniz? Tekrar basın'; setTimeout(() => { armed = null; b.textContent = o.label; }, 4000); return; } armed = null; b.textContent = o.label; void run((t) => api.devriye(t, o.op), 'Tamam.', 'Komut gönderilemedi.'); }, { cls: o.danger ? 'sil' : '' }));
        const pos = h('div', { class: 'pz-favs', 'data-testid': 'cam-pos', style: 'display:none' });
        body.replaceChildren(h('div', { class: 'pz-sec' }, 'DEVRİYE'), h('div', { class: 'pz-favs', 'data-testid': 'cam-dev' }, ...ops), pos, h('div', { class: 'pz-old', 'data-testid': 'cam-old-bridge' }, 'Adım ve konum düzenleme, kamera köprüsü güncellenince açılır.'));
        void (async () => { const t = await ticket(); if (!t) return; const k = normalizeKonumlar(await api.konumlar(t)); if (disposed) return; const git = (hedef, ad) => void run((x) => api.konumGit(x, hedef), `${ad}: gidiyor…`, `${ad}: komut gönderilemedi (konum kayıtlı mı?).`);
            const l = [...(k.evKayitli ? [B('⌂ Ev', 'cam-pos-ev', () => git('ev', 'Ev'))] : []), ...k.liste.map((x) => B(x.ad, 'cam-pos-btn', () => git(x.k, x.ad)))]; if (l.length) { pos.replaceChildren(h('div', { class: 'pz-sec' }, 'KONUMLAR'), ...l); pos.style.display = ''; } })();
    }
    if (ptz2) { build(); void refresh(); poll = setInterval(() => { if (isAlive() && !document.hidden) void refresh(); }, 2500); } else buildLegacy();
    return { el, release, dispose: () => { release(); disposed = true; if (poll) clearInterval(poll); clearTimeout(wTimer); askDone?.(null); globalThis.removeEventListener?.('blur', release); document.removeEventListener('visibilitychange', onHide); } };
}
