// KMI-CARD-COMPLETION-001 — card gallery for registered entities (machines, personnel, products, customers).
// DEFAULT view of the screen is the card grid; every card is one link to the passport / workspace. A state filter only narrows the view — the
// full count and "all" are always one click away, and a machine is NEVER dropped because of its status (BAKIMDA, ARIZA, BEKLETME…).
import { TOOL_LOC_TR } from '../../../../packages/domain/src/toolState.js';
import { h, mount } from '../../../../packages/ui/src/h.js';
import { machineStateOf, HEADLINE_TR, MACHINE_CLASS_TR } from '../../../../packages/domain/src/machineState.js';
import { ENTITY_CARD_CSS, dateTr, entityCard, initialsOf, photoSlot } from '../cardKit.js';
import { MACHINE_CARD_CSS, machineIdentityCard, sinceText } from '../machineCard.js';
import { watchCncExpiry, attachCncAge, bindCncAges, startCncLightPoll, pickNewerCnc, cncSig } from '../cncLive.js';
import { errorText } from '../errorText.js';
import { DEPT_TR, ROLE_TR } from '../ds.js';
const TITLE = { SUPPLIER: ['Tedarikçi kartları', 'Her kart tedarikçinin dijital kartına açılır (yalnız satınalma / muhasebe / yönetim).'], TOOL: ['Takım kartları', 'Her kart takımın pasaportuna ve hareket geçmişine açılır. Kayıtlar elle girilendir; LockCell bağlı değildir.'],
    MEASUREMENT: ['Ölçüm ekipmanı', 'Kayıtlı ölçüm cihazları. Kalibrasyon tarihi yalnız yüklenmiş sertifikadan okunur; sertifika yoksa “VERİ YOK” yazar.'], MACHINE: ['Makineler', 'Kayıtlı tüm makine ve ekipman — durum kartı gizlemez.'], PERSONNEL: ['Personel kartları', 'Her kart personelin dijital pasaportuna açılır.'],
    PRODUCT: ['Ürün kartları', 'Her kart ürün çalışma alanına açılır (çizim, CAD/CAM, takım, BOM, rota, kalite planı).'], CUSTOMER: ['Müşteri kartları', 'Her kart müşterinin dijital kartına açılır.'] };
const REV_TR = { DRAFT: 'Taslak', SUBMITTED: 'Onayda', APPROVED: 'Onaylı', RELEASED: 'Yayında', SUPERSEDED: 'Geçersiz', OBSOLETE: 'Geçersiz', NO_REVISION: 'Revizyon yok' };
const faceVal = (f, code) => f.face.find((x) => x.code === code)?.value ?? null;
const str = (v) => (typeof v === 'string' && v.trim() ? v : null);
const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
/** The data client camelizes every RPC key (machine_class → machineClass); the card code reads the server's snake_case names, so both spellings are made available once, here. */
const withSnake = (o) => { const out = { ...o }; for (const [k, v] of Object.entries(o))
    out[k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)] = v; return out; };
const norm = (s) => s.toLocaleLowerCase('tr-TR');
/** "3 iş sırada (1 acil)" */
const jobNote = (js) => { const hot = js.filter((j) => j.overdue || j.priority === 'URGENT').length; return js.length ? `${js.length} iş sırada${hot ? ` (${hot} acil/geciken)` : ''}` : null; };
export async function renderEntityGalleryScreen(container, deps, opts) {
    const { kind } = opts;
    const cat = opts.catalog;
    const [title, sub] = TITLE[kind];
    const dataKind = kind === 'MEASUREMENT' ? 'MACHINE' : kind;
    const root = h('div', { class: 'kx eg', 'data-testid': 'eg-root', 'data-kind': kind }, h('style', {}, ENTITY_CARD_CSS + MACHINE_CARD_CSS), h('h1', { class: 'eg-h1' }, title), h('p', { class: 'eg-note' }, 'Yükleniyor…'));
    // P1: __cached = re-evaluate the SAME data locally (no network); __silent = keep the current cards on screen while re-reading
    const cachedIn = opts.__cached ?? null;
    // 2M: automatic (expiry / poll driven) renders belong to the screen that scheduled them: once the shared content host shows another screen they do nothing
    const alive = () => container.__egRoot?.isConnected === true;
    if (opts.__auto && !alive())
        return;
    if (!opts.__silent)
        mount(container, root);
    let faces;
    let board = null;
    try {
        faces = cachedIn ? cachedIn.faces : (await deps.faces(dataKind)).map((f) => ({ ...f, extra: withSnake(f.extra ?? {}) }));
        if (kind === 'MEASUREMENT')
            faces = faces.filter((f) => f.extra.machine_class === 'MEASUREMENT');
    }
    catch (e) {
        if (opts.__silent)
            return; // background re-read failed: the cards on screen stay (and keep ageing locally)
        const denied = /FORBIDDEN|42501|403/.test(String(e instanceof Error ? e.message : e));
        const msg = denied && kind === 'CUSTOMER' ? 'Müşteri kartlarını görme yetkiniz yok. Müşteri yönetimi veya müşteri iletişim görüntüleme yetkisi gerekir; gerekliyse sistem sahibine başvurun.' : denied && kind === 'SUPPLIER' ? 'Tedarikçi kartlarını görme yetkiniz yok. Satınalma, muhasebe veya yönetim yetkisi gerekir.' : errorText(e);
        mount(container, h('div', { class: 'kx eg', 'data-testid': 'eg-root', 'data-kind': kind }, h('h1', { class: 'eg-h1' }, title), h('div', { class: denied ? 'banner' : 'banner bad', role: 'alert', 'data-testid': 'eg-error', 'data-denied': String(denied) }, msg)));
        return;
    }
    let activeWork = null;
    if (kind === 'PERSONNEL' && deps.activeWork) {
        try {
            activeWork = await deps.activeWork();
        }
        catch {
            activeWork = null;
        }
    }
    const jobsRead = kind === 'MACHINE' && !cachedIn && deps.jobs ? Promise.resolve(deps.jobs()).catch(() => null) : null; // okunamazsa kart işsiz çizilir
    if (kind === 'MACHINE' && cachedIn)
        board = cachedIn.board;
    else if (kind === 'MACHINE' && deps.board) {
        try {
            board = await deps.board();
        }
        catch {
            // a failed silent re-read never swaps good cards for a blank/"no CNC" view: keep the previous rows, which keep ageing locally
            board = opts.__silent && container.__egCache ? container.__egCache.board : null;
        }
    }
    if (kind === 'MACHINE')
        container.__egCache = { faces, board, jobs: cachedIn ? cachedIn.jobs : await jobsRead };
    const jobRows = kind === 'MACHINE' ? container.__egCache.jobs?.rows ?? [] : [];
    if (opts.__auto && !alive())
        return; // the user left while this read was in flight
    const nowIso = board?.generatedAt ?? new Date().toISOString();
    const hrefOf = (f) => `#/kart?t=${dataKind}&id=${f.id}`;
    const build = (f) => {
        const x = f.extra;
        let node;
        let slot = null;
        let fill = null;
        let stateKey = f.state;
        if (kind === 'MACHINE') {
            const live = board?.machines.find((m) => m.code === f.code);
            const ms = machineStateOf({ status: f.state, active: live?.active ?? [], cnc: live?.cnc ?? null });
            stateKey = ms.headline;
            const a = live?.active[0];
            const cls = str(x.machine_class) && x.machine_class in MACHINE_CLASS_TR ? MACHINE_CLASS_TR[x.machine_class] : null;
            const open = Number(x.open_tickets ?? 0);
            node = machineIdentityCard({ code: f.code ?? '—', name: f.title, classTr: cls, headline: ms.headline, stale: ms.stale, size: 'compact', passportHref: hrefOf(f), testid: 'eg-card', fresh: !!board,
                sinceLabel: sinceText(str(x.down_since) ?? live?.since ?? null, nowIso) ? `${sinceText(str(x.down_since) ?? live?.since ?? null, nowIso)} süredir` : null,
                conflictNote: ms.conflict ? 'Kayıt: kullanılamaz — ama aktif iş emri var' : null, shift: board?.shift ?? null,
                wo: a ? { no: a.wo, product: a.productCode, operator: a.operator, planned: null, produced: null, scrap: null } : null, woCount: live?.active.length ?? 0,
                alert: [open > 0 ? `${open} açık bakım / arıza kaydı` : null, jobNote(jobRows.filter((j) => j.machineId === f.id))].filter(Boolean).join(' · ') || null });
            fill = (src) => { const ico = node.querySelector('.mc-ico'); if (!ico)
                return; ico.replaceChildren(h('img', { src, alt: f.title, loading: 'lazy', style: 'width:100%;height:100%;object-fit:cover;border-radius:10px;display:block', 'data-testid': 'ec-photo-img' })); ico.setAttribute('data-has-photo', 'true'); };
            if (live?.cnc)
                attachCncAge(node, live.cnc);
            node.setAttribute('data-id', f.id);
            node.setAttribute('data-headline', ms.headline);
            node.setAttribute('data-registered-status', f.state);
        }
        else if (kind === 'PERSONNEL') {
            const ph = photoSlot(initialsOf(f.title), 'round');
            slot = ph;
            const skills = arr(x.skills);
            const roles = arr(x.roles);
            const facts = [{ label: 'BÖLÜM', value: str(x.department) ? DEPT_TR[x.department] ?? x.department : null }, { label: 'GÖREV / ROL', value: roles.length ? roles.map((r) => ROLE_TR[r] ?? r).join(', ') : null }, { label: 'VARDİYA', value: str(x.shift_code) },
                { label: 'YETKİNLİK', value: skills.length ? `${skills.length} kayıtlı` : null },
                { label: 'AKTİF İŞ EMRİ', value: activeWork === null ? null : (activeWork[f.id] ?? 0), tone: activeWork && (activeWork[f.id] ?? 0) > 0 ? 'ok' : undefined }];
            node = entityCard({ kind, id: f.id, href: hrefOf(f), title: f.title, subtitle: faceVal(f, 'JOB_TITLE'), subtitleUnknown: 'İş unvanı doğrulanmamış (veri eksik)', code: f.code, initials: initialsOf(f.title), shape: 'round', badge: f.active ? { text: 'AKTİF', tone: 'ok' } : { text: 'PASİF', tone: 'mut' },
                facts, chips: skills.slice(0, 3), updated: dateTr(x.updated_at), testid: 'eg-card' }, ph);
        }
        else if (kind === 'PRODUCT') {
            const ph = photoSlot(initialsOf(f.code ?? f.title), 'square');
            slot = ph;
            const rev = str(x.revision);
            const missing = [];
            if (!str(x.family_code))
                missing.push('aile');
            if (!str(x.material))
                missing.push('malzeme');
            if (f.state === 'NO_REVISION')
                missing.push('revizyon');
            const released = f.state === 'RELEASED' || f.state === 'APPROVED';
            node = entityCard({ kind, id: f.id, href: hrefOf(f), title: f.title, subtitle: str(x.customer_part_no) ? `Müşteri parça no: ${x.customer_part_no}` : null, code: f.code, initials: initialsOf(f.code ?? f.title), shape: 'square',
                badge: { text: (REV_TR[f.state] ?? f.state).toLocaleUpperCase('tr-TR'), tone: released ? 'ok' : f.state === 'NO_REVISION' ? 'bad' : 'warn' },
                facts: [{ label: 'REVİZYON', value: rev ? `Rev ${rev}` : null }, { label: 'AİLE', value: str(x.family_code) }, { label: 'MALZEME', value: str(x.material) }, { label: 'REVİZYON SAYISI', value: Number(x.revisions ?? 0) },
                    ...(cat?.productInfo ? [{ label: 'KAYIT', value: cat.productInfo[f.id]?.status === 'PASSIVE' ? 'Pasif' : 'Aktif', tone: cat.productInfo[f.id]?.status === 'PASSIVE' ? 'warn' : undefined }, ...(cat.productInfo[f.id]?.customerName ? [{ label: 'MÜŞTERİ', value: cat.productInfo[f.id].customerName }] : [])] : [])],
                alert: !released ? `Üretime serbest değil (${REV_TR[f.state] ?? f.state})${missing.length ? ` · eksik: ${missing.join(', ')}` : ''}` : missing.length ? `Eksik: ${missing.join(', ')}` : null,
                updated: dateTr(x.created_at), action: 'Çalışma alanını aç →', testid: 'eg-card' }, ph);
        }
        else if (kind === 'MEASUREMENT') {
            const ph = photoSlot(initialsOf(f.code ?? f.title), 'square');
            slot = ph;
            const until = str(x.calibration_valid_until);
            const docs = Number(x.calibration_docs ?? 0);
            const days = until ? Math.floor((Date.parse(until) - Date.parse(nowIso.slice(0, 10))) / 86400000) : null;
            const cal = docs === 0 ? { k: 'NO_CERT', t: 'KALİBRASYON VERİ YOK', tone: 'warn' } : days === null ? { k: 'NO_DATE', t: 'GEÇERLİLİK TARİHİ YOK', tone: 'warn' }
                : days < 0 ? { k: 'EXPIRED', t: 'SÜRESİ GEÇMİŞ', tone: 'bad' } : days <= 30 ? { k: 'SOON', t: `${days} GÜN KALDI`, tone: 'warn' } : { k: 'VALID', t: 'KALİBRASYON GEÇERLİ', tone: 'ok' };
            stateKey = cal.k;
            node = entityCard({ kind: 'MACHINE', id: f.id, href: hrefOf(f), title: f.title, subtitle: 'Ölçüm ekipmanı', code: f.code, initials: initialsOf(f.code ?? f.title), shape: 'square', badge: { text: cal.t, tone: cal.tone },
                facts: [{ label: 'KAYITLI DURUM', value: f.state }, { label: 'KALİBRASYON GEÇERLİLİK', value: until ? dateTr(until) : null }, { label: 'SERTİFİKA', value: docs }],
                alert: docs === 0 ? 'Yüklenmiş kalibrasyon sertifikası yok — geçerlilik doğrulanamaz' : null, testid: 'eg-card' }, ph);
        }
        else if (kind === 'SUPPLIER') {
            const ph = photoSlot(initialsOf(f.title), 'square');
            slot = ph;
            node = entityCard({ kind, id: f.id, href: hrefOf(f), title: f.title, subtitle: faceVal(f, 'LEGAL_NAME'), code: f.code, initials: initialsOf(f.title), shape: 'square', badge: f.active ? { text: 'AKTİF', tone: 'ok' } : { text: 'PASİF', tone: 'mut' },
                facts: [{ label: 'ÜLKE', value: faceVal(f, 'COUNTRY') }, { label: 'TEDARİK', value: faceVal(f, 'SUPPLIES') }, { label: 'İLETİŞİM', value: x.has_contact ? 'Kayıtlı' : null }, { label: 'SERTİFİKA', value: faceVal(f, 'CERTIFICATIONS') }],
                updated: dateTr(x.created_at), testid: 'eg-card' }, ph);
        }
        else if (kind === 'TOOL') {
            const ph = photoSlot(initialsOf(f.code ?? f.title), 'square');
            slot = ph;
            const LOC = TOOL_LOC_TR;
            const used = Number(x.life_used ?? 0), rated = Number(x.life_rated ?? 0);
            const worn = rated > 0 && used >= rated * 0.9;
            stateKey = f.state;
            node = entityCard({ kind, id: f.id, href: hrefOf(f), title: f.title, subtitle: faceVal(f, 'MANUFACTURER'), code: f.code, initials: initialsOf(f.code ?? f.title), shape: 'square',
                badge: { text: (LOC[f.state] ?? f.state).toLocaleUpperCase('tr-TR'), tone: f.state === 'SCRAP' ? 'bad' : f.state === 'CABINET' ? 'mut' : 'info' },
                facts: [{ label: 'ÇAP', value: faceVal(f, 'DIAMETER') ? `${faceVal(f, 'DIAMETER')} mm` : null }, { label: 'MAKİNE', value: str(x.machine_code) }, { label: 'ZİMMET', value: str(x.issued_to) }, { label: 'ÖMÜR (dk)', value: rated > 0 ? `${used} / ${rated}` : null }],
                alert: worn ? 'Ömrün %90’ı veya fazlası kullanıldı' : null, updated: dateTr(x.last_moved_at ?? x.updated_at), testid: 'eg-card' }, ph);
        }
        else {
            const ph = photoSlot(initialsOf(f.title), 'square');
            slot = ph;
            node = entityCard({ kind: 'CUSTOMER', id: f.id, href: hrefOf(f), title: f.title, subtitle: str(x.country), code: f.code, initials: initialsOf(f.title), shape: 'square', badge: f.active ? { text: 'AKTİF', tone: 'ok' } : { text: 'PASİF', tone: 'mut' },
                facts: [{ label: 'ÜLKE', value: str(x.country) }, ...(cat?.customerOrders ? [{ label: 'SİPARİŞ', value: cat.customerOrders[f.id] ?? 0 }] : []), ...f.face.slice(0, 3).map((a) => ({ label: a.label.toLocaleUpperCase('tr-TR'), value: a.value }))], testid: 'eg-card' }, ph);
        }
        return { state: stateKey, built: { key: f.id, haystack: norm([f.code, f.title, ...f.face.map((a) => a.value)].filter(Boolean).join(' ')), node, fill: fill ?? (slot ? (src) => slot.fill(src, 'fotoğraf') : null), photo: f.photoVersionId, mime: f.photoMime } };
    };
    const activeOf = (f) => (kind === 'PRODUCT' ? (cat?.productInfo?.[f.id]?.status ?? 'ACTIVE') === 'ACTIVE' : f.active);
    const rows = faces.map((f) => {
        const r = build(f);
        if (cat) {
            r.state = activeOf(f) ? 'ACTIVE' : 'PASSIVE';
            const extra = cat.actions?.(f) ?? null;
            if (extra)
                r.built.node = h('div', { class: 'eg-wrap', 'data-testid': 'eg-wrap' }, r.built.node, extra);
        }
        return r;
    });
    const CAL_TR = { NO_CERT: 'Sertifika yok', NO_DATE: 'Tarih yok', EXPIRED: 'Süresi geçmiş', SOON: '30 gün içinde', VALID: 'Geçerli' };
    const LOCT = TOOL_LOC_TR;
    const STATE_LABEL = (k) => (kind === 'MEASUREMENT' ? CAL_TR[k] ?? k : kind === 'TOOL' ? LOCT[k] ?? k : kind === 'MACHINE' ? HEADLINE_TR[k] ?? k : kind === 'PRODUCT' ? REV_TR[k] ?? k : k === 'ACTIVE' ? 'Aktif' : k === 'PASSIVE' ? 'Pasif' : k);
    const counts = new Map();
    if (cat) {
        counts.set('ACTIVE', 0);
        counts.set('PASSIVE', 0);
    }
    rows.forEach((r) => counts.set(r.state, (counts.get(r.state) ?? 0) + 1));
    let filter = opts.__ui ? opts.__ui.filter : (cat?.initialFilter ?? null);
    let q = opts.__ui ? opts.__ui.q : norm((cat?.initialQuery ?? '').trim());
    const grid = h('div', { class: 'eg-grid', 'data-testid': 'eg-grid' });
    const count = h('div', { class: 'eg-note', 'data-testid': 'eg-count' });
    const chipRow = h('div', { class: 'eg-bar', 'data-testid': 'eg-filters' });
    const paint = () => {
        const shown = rows.filter((r) => (!filter || r.state === filter) && (!q || r.built.haystack.includes(q)));
        grid.replaceChildren(...(shown.length ? shown.map((r) => r.built.node) : [h('div', { class: 'eg-empty', 'data-testid': 'eg-empty' }, faces.length ? 'Bu süzgeçte kart yok. "Tümü"ne basın.' : 'Henüz kayıtlı kart yok.')]));
        count.textContent = `${shown.length} / ${rows.length} kart gösteriliyor${filter ? ` · süzgeç: ${STATE_LABEL(filter)}` : ' · süzgeç yok'}`;
        count.setAttribute('data-shown', String(shown.length));
        count.setAttribute('data-total', String(rows.length));
        chipRow.querySelectorAll('button.eg-chip').forEach((b) => b.setAttribute('aria-pressed', String((b.getAttribute('data-f') || null) === filter)));
    };
    const chip = (label, f, n) => h('button', { type: 'button', class: 'eg-chip', 'data-f': f ?? '', 'data-testid': `eg-filter-${f ?? 'ALL'}`, 'aria-pressed': 'false', onClick: () => { filter = f; container.__egUi = { ...(container.__egUi ?? {}), filter, q }; paint(); cat?.onChange?.(q, filter); } }, `${label} (${n})`);
    const search = h('input', { type: 'search', placeholder: 'Ara: kod, ad…', 'aria-label': 'Kart ara', 'data-testid': 'eg-search', value: opts.__ui?.raw ?? cat?.initialQuery ?? '', onInput: (e) => { q = norm(e.target.value.trim()); container.__egUi = { filter, q, raw: e.target.value }; paint(); cat?.onChange?.(q, filter); } });
    chipRow.append(search, chip('Tümü', null, rows.length), ...[...counts.entries()].sort((a, b) => (cat ? (a[0] === 'ACTIVE' ? -1 : 1) : b[1] - a[1])).map(([k, n]) => chip(STATE_LABEL(k), k, n)));
    mount(container, h('div', { class: 'kx eg', 'data-testid': 'eg-root', 'data-kind': kind }, h('style', {}, ENTITY_CARD_CSS + MACHINE_CARD_CSS), opts.embedded ? null : h('h1', { class: 'eg-h1' }, title), opts.embedded ? null : h('p', { class: 'eg-note' }, sub, opts.listHref ? [' ', h('a', { href: opts.listHref, 'data-testid': 'eg-list-link' }, opts.listLabel ?? 'Liste görünümü')] : null), chipRow, count, kind === 'MACHINE' ? h('p', { class: 'eg-note', 'data-testid': 'eg-physical-note' }, 'Durum kayıtlı (elle girilen) durumdur; CNC bağlantısı olmadığından fiziksel çalışma doğrulanmaz.') : null, grid));
    paint();
    container.__egRoot = container.firstElementChild;
    if (kind === 'MACHINE' && board) {
        bindCncAges(container);
        const ui = () => container.__egUi ?? { filter, q };
        const localRender = () => void renderEntityGalleryScreen(container, deps, { ...opts, __cached: container.__egCache, __silent: true, __auto: true, __ui: ui() });
        const paintAges = () => {
            for (const el of container.querySelectorAll('[data-testid="eg-card"]')) {
                const m = (board.machines ?? []).find((x) => x.code === (el.getAttribute('data-code') ?? ''));
                if (m?.cnc)
                    attachCncAge(el, m.cnc);
            }
        };
        const armExpiry = () => watchCncExpiry(container, () => (board.machines ?? []).map((m) => m.cnc).filter(Boolean), localRender);
        // at the 45 s threshold the cards re-evaluate LOCALLY from the data on screen (no network wait); the light poll below brings new data
        armExpiry();
        // 2M: LIGHT CNC refresh (cnc_live_states only) every 10 s while this screen is shown — not the whole gallery
        if (!cachedIn && deps.cncStates && board.cncRead !== 'DENIED' && ((board.machines ?? []).some((m) => m.cnc) || board.cncRead === 'FAILED')) {
            container.__egPoll?.stop();
            container.__egPoll = startCncLightPoll({
                alive, read: deps.cncStates,
                apply: (rows) => {
                    const b = container.__egCache?.board;
                    if (!b)
                        return;
                    const by = new Map((rows ?? []).filter((r) => r?.machineCode).map((r) => [r.machineCode, r]));
                    const before = cncSig(b.machines);
                    for (const m of b.machines ?? []) {
                        const r = by.get(m.code);
                        if (r)
                            m.cnc = pickNewerCnc(m.cnc, r);
                    }
                    b.cncRead = 'OK';
                    if (cncSig(b.machines) !== before)
                        localRender();
                    else {
                        paintAges();
                        armExpiry();
                    }
                },
                onDenied: () => { const b = container.__egCache?.board; if (b) { for (const m of b.machines ?? []) delete m.cnc; b.cncRead = 'DENIED'; localRender(); } },
            });
        }
    }
    // photos: after first paint, 4 at a time; a failure leaves the initials (never a broken image)
    const queue = rows.filter((r) => r.built.photo && r.built.fill);
    let next = 0;
    const worker = async () => { while (next < queue.length) {
        const r = queue[next++];
        try {
            const c = await deps.content(r.built.photo);
            r.built.fill(`data:${c.mimeType};base64,${c.contentBase64}`);
        }
        catch { /* keep initials */ }
    } };
    void Promise.all([worker(), worker(), worker(), worker()]);
}
