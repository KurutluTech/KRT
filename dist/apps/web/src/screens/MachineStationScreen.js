// KMI r47 · TEZGÂH SAYFASI — tezgâhın QR ya da NFC etiketi okutulunca açılır (#/tezgah?kod=103).
// Etiket yalnız kimliktir: ne görüneceğine ve ne yapılabileceğine her çağrıda sunucu karar verir (machine_station → can / limited).
import { h, mount } from '../../../../packages/ui/src/h.js';
import { DS_CSS, pill } from '../ds.js';
import { errorText } from '../errorText.js';
import { formatStamp } from '../../../../packages/domain/src/temporal.js';
import { dateTr } from '../../../../packages/domain/src/maintenancePlan.js';
import { PART_COLS, parsePartsPaste } from '../../../../packages/domain/src/partsPaste.js';
import { machinePayload, scanUrl, stationHref } from '../../../../packages/domain/src/stationLink.js';
import { KIND_TR, MACHINE_TR, SEV_TR, TICKET_TR, WAITING_TR } from '../maintenanceText.js';
import { createPhotoPanel } from '../maintenancePhotos.js';
import { createMemoryPanel, createNotePanel } from '../faultMemory.js';
import { createCoolantStatus, createPhotoPicker, createPlanHistory, instructionBox } from '../routineCare.js';
import { createTicketParts, stockPill } from '../spareStore.js';
import { createTicketSheet } from '../ticketSheet.js';
import { createFaultForm, FORM_KINDS } from '../faultForm.js';
import { createJobList } from '../machineJobs.js';
import { createStopChoice, runningSentence, waitingSelect } from '../runningFault.js';
import { createMachineTimeline } from '../machineTimeline.js';
import { renderNfcPanel } from '../camera/nfcPanel.js';
import { passportHref } from '../passport/registry.js';
import { fromBase64, showFile } from '../kx.js';
export const FAULT_CHIPS = ['Alarm verdi', 'Takım değiştirici', 'İş mili / ses', 'Eksen hareketi', 'Hidrolik / yağ', 'Hava basıncı', 'Bor yağı / soğutma', 'Elektrik', 'Kapı / kilit', 'Talaş konveyörü'];
const CSS = `${DS_CSS}.st{max-width:820px;margin:0 auto}.st .top{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.st .code{font-size:40px;font-weight:900;color:#fff;line-height:1}
.st .quick{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.st .quick button{min-height:56px;font-size:15px}
.st details.panel>summary{cursor:pointer;font-weight:800;color:#fff;font-size:15px;min-height:32px;display:flex;align-items:center;gap:8px;list-style:none}.st details.panel>summary::-webkit-details-marker{display:none}.st details.panel>summary::after{content:'▾';margin-left:auto;color:#94a3b8}.st details.panel[open]>summary::after{content:'▴'}
.st .frm{display:grid;gap:10px}.st .frm label.f{display:grid;gap:4px;font-size:12px;color:#94a3b8}.st .chips{display:flex;flex-wrap:wrap;gap:6px}.st .chips button{background:#0f172a;border:1px solid #334155;color:#cbd5e1}.st .chips button[aria-pressed=true]{background:#1d4ed8;border-color:#3b82f6;color:#fff}
.st .row{border-top:1px solid #1e293b;padding:10px 0;display:grid;gap:6px}.st .row:first-child{border-top:0}.st .ln{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.st a{color:#67e8f9}.st textarea{padding:10px;width:100%}`;
export async function renderMachineStationScreen(container, api, opts) {
    let d, msg = null, busy = false, form = null;
    const drafts = new Map(); // kaydedilmemiş çözüm notu: sayfa yeniden çizilse de kaybolmaz
    const canPart = () => d.can?.maintain;
    if (opts.via && ['NFC', 'CAMERA'].includes(opts.via)) { // okutma izi: bir kez; sayfa yenilenince yeniden yazılmaz
        try {
            history.replaceState(null, '', stationHref(opts.code));
        }
        catch { /* test ortamı */ }
        void api.logScan(opts.code, opts.via).catch(() => { });
    }
    const load = async () => { d = await api.station(opts.code); };
    const root = h('div', { class: 'kd st', 'data-testid': 'station' });
    mount(container, root);
    root.append(h('style', {}, CSS), h('div', { class: 'state loading' }, 'Tezgâh sayfası açılıyor…'));
    try {
        await load();
    }
    catch (e) {
        root.replaceChildren(h('style', {}, CSS), h('div', { class: 'banner error', 'data-testid': 'station-error' }, /MACHINE_NOT_FOUND/.test(e?.message) ? `“${opts.code}” kodlu bir tezgâh kayıtlı değil. Etiketi yeniden okutun.` : errorText(e)), h('a', { href: '#/tara', class: 'btn primary' }, 'Yeniden okut'));
        return;
    }
    const btn = (testid, cls, label, onClick, extra) => h('button', { type: 'button', class: cls, 'data-testid': testid, onClick, ...extra }, label);
    const fld = (label, el) => h('label', { class: 'f' }, label, el);
    /** Tek seferde tek işlem. Hata olursa form yerinde kalır (yazılan kaybolmaz). */
    const run = (fn, ok, after) => async () => {
        if (busy)
            return;
        busy = true;
        try {
            const r = await fn();
            msg = { kind: 'info', text: typeof ok === 'function' ? ok(r) : ok };
            form = null;
            try {
                await load();
            }
            catch { /* işlem yapıldı; liste bir sonraki açılışta yenilenir */ }
            after?.(r);
            draw();
            root.querySelector('[data-testid="station-msg"]')?.scrollIntoView?.({ block: 'nearest' });
        }
        catch (e) {
            const b = root.querySelector('[data-testid="station-msg"]');
            b.className = 'banner error';
            b.hidden = false;
            b.textContent = errorText(e);
            b.scrollIntoView?.({ block: 'nearest' });
        }
        finally {
            busy = false;
        }
    };
    const panel = (testid, title, open, ...body) => h('details', { class: 'panel', 'data-testid': testid, ...(open ? { open: 'open' } : {}) }, h('summary', {}, title), ...body);
    const empty = (t) => h('div', { class: 'empty' }, t);
    const setForm = (f) => { form = form === f ? null : f; msg = null; draw(); root.querySelector('[data-testid="station-form"]')?.scrollIntoView?.({ block: 'nearest' }); };

    function faultForm() {
        const text = h('textarea', { rows: '3', 'data-testid': 'st-fault-text', placeholder: 'Ne oldu? Alarm numarası varsa yazın.' });
        const picked = new Set(), choice = createStopChoice();
        let sev = 'MEDIUM';
        const sevHost = h('div', { class: 'chips', role: 'group', 'aria-label': 'Önem' });
        const drawSev = () => sevHost.replaceChildren(...Object.entries(SEV_TR).map(([k, [t]]) => btn('st-fault-sev', '', t, () => { sev = k; drawSev(); }, { 'data-code': k, 'aria-pressed': String(sev === k) })));
        drawSev();
        const chips = FAULT_CHIPS.map((c) => { const b = btn('st-fault-chip', '', c, () => { picked.has(c) ? picked.delete(c) : picked.add(c); b.setAttribute('aria-pressed', String(picked.has(c))); }, { 'aria-pressed': 'false' }); return b; });
        return h('div', { class: 'panel frm', 'data-testid': 'station-form' }, h('h2', {}, 'Arıza bildir'), h('div', { class: 'chips' }, ...chips), text, h('span', { class: 'mut' }, 'Önem (kritik seçilirse testi başka bir kişi onaylar)'), sevHost,
            choice.el, h('div', { class: 'mut' }, 'Fotoğrafı kayıt açıldıktan sonra eklersiniz.'),
            btn('st-fault-send', 'danger', 'Arızayı gönder', () => { const c = choice.need(); if (!c) return; const why = [[...picked].join(', '), text.value.trim()].filter(Boolean).join(' — ');
                return c.running ? run(() => api.runningFault(d.machine.id, why, sev, c.waiting), `${runningSentence(d.machine.code)} Fotoğrafı aşağıdaki kayda ekleyin.`)() : run(() => api.reportFault(d.machine.id, why, sev), 'Arıza kaydı açıldı. Fotoğrafı aşağıdaki kayda ekleyin.')(); }));
    }
    function coolantForm() {
        const n = (testid, ph) => h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-testid': testid, placeholder: ph });
        const brix = n('st-cool-brix', 'ör. 7,5'), ph = n('st-cool-ph', 'ör. 9,1'), refill = n('st-cool-refill', 'ör. 20'), note = h('input', { type: 'text', maxlength: '300', 'data-testid': 'st-cool-note' });
        const num = (el, label, must) => {
            const t = el.value.trim().replace(',', '.');
            if (!t && !must)
                return null;
            const v = Number(t);
            if (!t || !Number.isFinite(v))
                throw new Error(`${label} sayı olmalı.`);
            return v;
        };
        return h('div', { class: 'panel frm', 'data-testid': 'station-form' }, h('h2', {}, 'Bor yağı ölçümü'), fld('Refraktometre okuması (Brix %)', brix), fld('pH (isteğe bağlı)', ph), fld('Eklenen miktar, litre (isteğe bağlı)', refill), fld('Not', note),
            btn('st-cool-save', 'okb', 'Ölçümü kaydet', run(async () => api.coolantAdd(d.machine.id, { brix: num(brix, 'Refraktometre okuması', true), ph: num(ph, 'pH'), refill: num(refill, 'Eklenen miktar'), note: note.value.trim() || null }), 'Bor yağı ölçümü kaydedildi.')));
    }
    const partsOpen = new Set(); // sayfa yeniden çizilince açık kalan bölüm kapanmasın
    function partsFold(t) {
        const el = h('details', { 'data-testid': 'st-used', ...(partsOpen.has(t.id) ? { open: 'open' } : {}) }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700' }, 'Kullanılan parçalar'));
        el.addEventListener('toggle', () => { el.open ? partsOpen.add(t.id) : partsOpen.delete(t.id); });
        lazy(el, async () => { el.append(createTicketParts({ api, ticketId: t.id }).el); });
        return el;
    }
    function sheetFold(t) {
        const el = h('details', { 'data-testid': 'st-sheet' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700' }, 'Teknisyen, üretime etki, iş emri etiketi'));
        lazy(el, async () => { el.append(createTicketSheet({ api, ticketId: t.id }).el); });
        return el;
    }
    function formFold(t) {
        if (!FORM_KINDS.includes(t.kind))
            return null;
        const el = h('details', { 'data-testid': 'st-fform' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700' }, 'FR 05.02 formu: doldur, yazdır ve kayda sakla'));
        lazy(el, async () => { el.append(createFaultForm({ api, ticketId: t.id }).el); });
        return el;
    }
    function ticketRow(t) {
        const st = TICKET_TR[t.status] ?? [t.status, ''], sv = SEV_TR[t.severity] ?? [t.severity, ''];
        const acts = [];
        const note = createNotePanel({ api, ticketId: t.id, machineId: d.machine.id, reason: t.reason, drafts });
        const step = (fn) => async () => { await note.flush(); return fn(); }; // yazılan not durum değişmeden önce kaydedilir
        if (canPart()) {
            if (t.running) {
                const wait = waitingSelect(t.waiting, 'st-waiting'), why = h('input', { type: 'text', 'data-testid': 'st-running-why', placeholder: 'Ne yapılacak? (zorunlu)', 'aria-label': 'Durdurma nedeni' });
                wait.addEventListener('change', () => void run(step(() => api.runningSet(t.id, wait.value || null)), 'Bekleme nedeni kaydedildi.')());
                acts.push(wait, why, btn('st-running-stop', 'primary', 'Tezgâhı durdur ve onarıma başla', run(step(() => api.runningStop(t.id, why.value.trim())), 'Tezgâh bakıma alındı, onarım başladı. Bitince yetkili test gerekir.')));
            }
            else if (t.status === 'OPEN')
                acts.push(btn('st-start', 'primary', 'Bakıma başla', run(step(() => api.transitionTicket(t.id, 'IN_PROGRESS')), 'Onarım başladı.')));
            if (t.status === 'IN_PROGRESS')
                acts.push(btn('st-finish', 'primary', 'Onarım bitti → teste gönder', run(step(async () => { const has = note.hasWork(); await api.transitionTicket(t.id, 'TEST_PENDING'); return has; }), (has) => has ? 'Kayıt teste geçti.' : 'Kayıt teste geçti. Yapılan iş yazılmadı; aşağıdaki çözüm notuna ekleyin.')));
            if (t.status === 'TEST_PENDING' && t.testPassed) {
                const why = h('input', { type: 'text', 'data-testid': 'st-return-note', placeholder: 'Servise dönüş notu' });
                acts.push(why, btn('st-return', 'okb', 'Tezgâhı üretime döndür', run(step(() => api.returnToService(d.machine.id, why.value.trim())), 'Tezgâh üretime döndü.')));
            }
            else if (t.status === 'TEST_PENDING') {
                const tn = h('input', { type: 'text', 'data-testid': 'st-test-note', placeholder: 'Test notu (zorunlu)' });
                acts.push(tn, t.needsSecond ? h('div', { class: 'mut', 'data-testid': 'st-second' }, 'Kritik arıza: testi, onarımı yapmayan ikinci bir yetkili onaylamalı.') : btn('st-pass', 'okb', 'Test GEÇTİ', run(step(() => api.recordTestResult(t.id, 'PASS', tn.value.trim())), 'Test geçti. Şimdi tezgâhı üretime döndürebilirsiniz.')),
                    btn('st-fail', 'danger', 'Test KALDI', run(step(() => api.recordTestResult(t.id, 'FAIL', tn.value.trim())), 'Test kaldı; kayıt onarıma döndü.')));
            }
        }
        return h('div', { class: 'row', 'data-testid': 'st-ticket', 'data-ticket-id': t.id, 'data-status': t.status }, h('div', { class: 'ln' }, h('b', {}, KIND_TR[t.kind] ?? t.kind), pill(sv[0], sv[1]), pill(st[0], st[1]), t.running ? pill('Tezgâh çalışıyor', 'ok') : null, t.running && t.waiting ? pill(WAITING_TR[t.waiting] ?? t.waiting, 'info') : null, h('span', { class: 'mut' }, formatStamp(t.createdAt))), h('div', {}, t.reason), h('details', { 'data-testid': 'st-note', open: 'open' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700' }, 'Çözüm notu ve eski çözümler'), note.el), partsFold(t), sheetFold(t), formFold(t), h('div', { class: 'ln' }, ...acts), createPhotoPanel({ api, ticketId: t.id, status: t.status }));
    }
    function planRow(p) {
        const [tx, tone] = p.state === 'OVERDUE' ? ['Gecikti', 'bad'] : p.state === 'DUE_SOON' ? ['Yaklaştı', 'warn'] : ['Günü gelmedi', ''];
        const host = h('div', { class: 'ln' });
        if (canPart())
            host.append(btn('st-plan-open', 'ghost', 'Yapıldı', () => {
                const note = h('input', { type: 'text', 'data-testid': 'st-plan-note', placeholder: 'Ne yapıldı? (en az 5 karakter)' });
                const pics = createPhotoPicker({ required: !!p.requiresPhoto });
                host.replaceChildren(note, pics.el, btn('st-plan-done', 'okb', 'Bugün yapıldı olarak kaydet', run(async () => api.planDone(p.id, d.today, note.value.trim(), ...pics.args()), 'Bakım kaydedildi; sonraki tarih yenilendi.')));
            }));
        return h('div', { class: 'row', 'data-testid': 'st-plan', 'data-state': p.state }, h('div', { class: 'ln' }, h('b', {}, p.title), pill(tx, tone), h('span', { class: 'mut' }, `Tarihi ${dateTr(p.nextDue)} · ${p.intervalDays} günde bir${p.lastDone ? ` · son ${dateTr(p.lastDone)}` : ''}`)), instructionBox(p.instruction), host, p.lastDone ? createPlanHistory({ api, planId: p.id }) : null);
    }
    function coolRow(c) {
        const host = h('span', {});
        if (c.canVoid)
            host.append(btn('st-cool-void', 'ghost', 'Yanlış kayıt', () => {
                const why = h('input', { type: 'text', 'data-testid': 'st-cool-why', placeholder: 'Neden iptal?' });
                host.replaceChildren(why, btn('st-cool-void-ok', 'danger', 'İptal et', run(() => api.coolantVoid(c.id, why.value.trim()), 'Ölçüm iptal edildi.')));
            }));
        return h('div', { class: 'row', 'data-testid': 'st-cool' }, h('div', { class: 'ln' }, h('b', {}, `Brix ${String(c.brix).replace('.', ',')}`), c.ph !== null ? pill(`pH ${String(c.ph).replace('.', ',')}`) : null, c.refillLiters !== null ? pill(`+${String(c.refillLiters).replace('.', ',')} L`) : null, h('span', { class: 'mut' }, `${formatStamp(c.measuredAt)}${c.by ? ` · ${c.by}` : ''}${c.note ? ` · ${c.note}` : ''}`), host));
    }
    function partsPanel() {
        const q = h('input', { type: 'search', 'data-testid': 'st-part-q', placeholder: 'Parça adı, numarası, grup…', 'aria-label': 'Parça ara', style: 'width:100%' });
        const out = h('div', { 'data-testid': 'st-parts' }), host = h('div', {});
        let seq = 0, timer;
        const fetchRows = async () => {
            const my = ++seq;
            try {
                const r = await api.parts(d.machine.id, q.value.trim());
                if (my !== seq)
                    return;
                out.replaceChildren(h('div', { class: 'mut', 'data-testid': 'st-part-total' }, r.total ? `${r.total} parça${r.rows.length < r.total ? ` · ilk ${r.rows.length} gösteriliyor, aramayı daraltın` : ''}` : q.value.trim() ? 'Aramaya uyan parça yok.' : 'Bu tezgâhın parça listesi henüz girilmedi.'),
                    ...r.rows.map((p) => h('div', { class: 'row', 'data-testid': 'st-part' }, h('div', { class: 'ln' }, h('b', {}, p.name), p.critical ? pill('Kritik yedek', 'bad') : null, stockPill(p.spare), p.partNo ? h('code', { style: 'color:#f5d98a;font-size:14px;user-select:all' }, p.partNo) : null, p.qty !== null ? pill(`${String(Number(p.qty)).replace('.', ',')} adet`) : null, canPart() ? btn('st-part-edit', 'ghost', 'Düzenle', () => edit(p)) : null, canPart() && !p.spare && p.partNo ? h('a', { class: 'btn ghost', 'data-testid': 'st-part-depot', href: `#/bakim-depo?ad=${encodeURIComponent(p.name)}&no=${encodeURIComponent(p.partNo)}` }, 'Depo kartı aç') : null), h('div', { class: 'mut' }, [p.groupName, p.position && `Konum ${p.position}`, p.brand, p.note].filter(Boolean).join(' · ')))));
            }
            catch (e) {
                if (my === seq)
                    out.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
            }
        };
        q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(fetchRows, 250); });
        function edit(p) {
            const camel = { part_no: 'partNo', name: 'name', group_name: 'groupName', position: 'position', brand: 'brand', qty: 'qty', note: 'note' };
            const inp = Object.fromEntries(PART_COLS.map(([k]) => [k, h('input', { type: 'text', value: String(p?.[camel[k]] ?? ''), 'data-testid': `st-pf-${k}` })]));
            const crit = h('input', { type: 'checkbox', checked: !!p?.critical, style: 'width:22px;min-height:22px', 'data-testid': 'st-pf-critical' });
            const err = h('div', { 'data-testid': 'st-pf-err', class: 'mut' });
            const save = async (active) => {
                try {
                    await api.partSave(p?.id ?? null, d.machine.id, { ...Object.fromEntries(Object.entries(inp).map(([k, e]) => [k, e.value.trim()])), critical: crit.checked, active });
                    host.replaceChildren(h('div', { class: 'banner info' }, active ? 'Parça kaydedildi.' : 'Parça listeden çıkarıldı.'));
                    await fetchRows();
                }
                catch (e) {
                    err.className = 'banner error';
                    err.textContent = errorText(e);
                }
            };
            host.replaceChildren(h('div', { class: 'frm', 'data-testid': 'st-part-form', style: 'border:1px solid #334155;border-radius:12px;padding:12px;margin:8px 0' }, ...PART_COLS.map(([k, t]) => fld(t, inp[k])), h('label', { class: 'ln' }, crit, 'Kritik yedek (stokta bulunmalı)'), err,
                h('div', { class: 'ln' }, btn('st-pf-save', 'okb', 'Kaydet', () => save(true)), p ? btn('st-pf-off', 'danger', 'Listeden çıkar', () => save(false)) : null, btn('st-pf-cancel', 'ghost', 'Vazgeç', () => host.replaceChildren()))));
        }
        function paste() {
            const t = h('textarea', { rows: '6', 'data-testid': 'st-paste', placeholder: PART_COLS.map(([, n]) => n).join('\t') }), info = h('div', { class: 'mut', 'data-testid': 'st-paste-info', style: 'white-space:pre-line' }, `Excel'den satırları kopyalayıp yapıştırın. Sütun sırası: ${PART_COLS.map(([, n]) => n).join(', ')}.`);
            const go = btn('st-paste-go', 'okb', 'Aktar', async () => {
                go.disabled = true;
                try {
                    const r = await api.partsImport(d.machine.id, parsePartsPaste(t.value).rows);
                    host.replaceChildren(h('div', { class: 'banner info', 'data-testid': 'st-paste-done' }, `${r.added} parça eklendi${r.skipped ? `, ${r.skipped} tanesi zaten kayıtlıydı` : ''}.`));
                    await fetchRows();
                }
                catch (e) {
                    info.className = 'banner error';
                    const row = /^IMPORT_ROW_(\d+): (.+)$/.exec(e?.message ?? '');
                    info.textContent = `${row ? `${row[1]}. parça: ${errorText(new Error(row[2]))}` : errorText(e)} Hiçbir satır yazılmadı.`;
                    go.disabled = false;
                }
            }, { disabled: true });
            t.addEventListener('input', () => { const r = parsePartsPaste(t.value); info.className = r.errors.length ? 'banner error' : 'mut'; info.textContent = r.errors.length ? r.errors.slice(0, 5).join('\n') + (r.errors.length > 5 ? `\n… ${r.errors.length - 5} hata daha` : '') : `${r.rows.length} satır aktarılmaya hazır.`; go.disabled = !r.rows.length || r.errors.length > 0; });
            host.replaceChildren(h('div', { class: 'frm', style: 'margin:8px 0' }, t, info, go));
        }
        const el = panel('station-parts', `Parça listesi${d.partsTotal ? ` · ${d.partsTotal}` : ''}`, opts.open === 'parca', q, canPart() ? h('div', { class: 'ln', style: 'margin-top:8px' }, btn('st-part-add', 'ghost', '＋ Parça ekle', () => edit(null)), btn('st-part-paste', 'ghost', "Excel'den yapıştır", paste)) : null, host, out);
        lazy(el, fetchRows);
        return el;
    }
    function lazy(el, fn) {
        let done = false;
        const go = () => { if (el.open && !done) {
            done = true;
            void fn();
        } };
        el.addEventListener('toggle', go);
        if (el.hasAttribute('open'))
            go();
    }
    function coolantPanel() {
        const last = d.coolant?.[0], sum = h('span', {}, `Bor yağı${last ? ` · son Brix ${String(last.brix).replace('.', ',')}` : ''}`), warn = h('span', { 'data-testid': 'st-cool-warn' });
        const st = createCoolantStatus({ api, machineId: d.machine.id, onState: (n) => { const w = n.filter(([, t]) => t !== 'ok'); warn.replaceChildren(...w.slice(0, 1).map(([t, c]) => pill(t, c))); } });
        return h('details', { class: 'panel', 'data-testid': 'station-coolant' }, h('summary', {}, sum, warn), st.el, ...((d.coolant ?? []).length ? d.coolant.map(coolRow) : [empty('Ölçüm girilmemiş.')]));
    }
    function historyPanel(open) {
        const host = h('div', {});
        const el = panel('station-history', 'Arıza hafızası: eski arızalar ve çözümleri', open, host);
        lazy(el, async () => host.replaceChildren(createMemoryPanel({ api, machineId: d.machine.id }).el));
        return el;
    }
    function timelinePanel() {
        const el = panel('station-timeline', 'Zaman çizelgesi: bütün olaylar', false);
        el.addEventListener('toggle', () => { if (el.open && el.childElementCount === 1)
            el.append(createMachineTimeline({ api, machineId: d.machine.id }).el); });
        return el;
    }
    function docsPanel() {
        const out = h('div', { 'data-testid': 'st-docs' }, 'Okunuyor…'), view = h('div', {});
        const el = panel('station-docs', 'Kılavuzlar ve belgeler', false, out, view, h('a', { href: passportHref('MACHINE', d.machine.id), 'data-testid': 'st-passport' }, 'Makine pasaportu (belge ekleme, teknik bilgi) →'));
        lazy(el, async () => {
            try {
                const rows = await api.documents(d.machine.id);
                out.replaceChildren(...(rows.length ? rows.map((x) => h('div', { class: 'row', 'data-testid': 'st-doc' }, h('div', { class: 'ln' }, h('b', {}, x.title), h('span', { class: 'mut' }, x.versions[0].fileName), btn('st-doc-open', 'ghost', 'Aç', async () => {
                        view.replaceChildren('Açılıyor…');
                        try {
                            const c = await api.documentContent(x.versions[0].id);
                            view.replaceChildren();
                            const mime = x.versions[0].mimeType;
                            showFile(view, { bytes: fromBase64(c.contentBase64), mime, fileName: x.versions[0].fileName, download: !mime.startsWith('image/') });
                            view.querySelector('img')?.setAttribute('style', 'max-width:100%;border-radius:8px');
                        }
                        catch (e) {
                            view.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
                        }
                    })))) : [empty('Bu tezgâha belge yüklenmemiş.')]));
            }
            catch (e) {
                out.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
            }
        });
        return el;
    }
    /** Sıradaki işler: bir kez kurulur; sayfa yeniden çizilince yazılan form kaybolmaz. */
    let jobs = null, jobPanel = null;
    const jobBtn = btn('st-job-open', 'primary', '＋ Yapılacak iş', () => { jobPanel.open = true; jobPanel.scrollIntoView?.({ block: 'start' }); void jobs.add(); }, { hidden: 'hidden' });
    function jobsPanel() {
        if (!api.jobs) return '';
        if (jobPanel) return jobPanel;
        const sum = h('span', {}, 'Sıradaki işler'), warn = h('span', { 'data-testid': 'st-job-warn' });
        jobs = createJobList({ api, machineId: d.machine.id, onData: (x) => { const n = x?.rows.length ?? 0, late = (x?.rows ?? []).filter((r) => r.overdue).length, urgent = (x?.rows ?? []).filter((r) => r.priority === 'URGENT').length; sum.textContent = x ? `Sıradaki işler${n ? ` · ${n}` : ''}` : 'Sıradaki işler · okunamadı'; warn.replaceChildren(...[late ? pill(`${late} gecikti`, 'bad') : null, urgent ? pill(`${urgent} acil`, 'bad') : null].filter(Boolean)); if (x?.machines[0]?.canEdit) jobBtn.removeAttribute('hidden'); if (n) jobPanel.open = true; } });
        jobPanel = h('details', { class: 'panel', 'data-testid': 'station-jobs', ...(opts.open === 'is' ? { open: 'open' } : {}) }, h('summary', {}, sum, warn), jobs.el);
        return jobPanel;
    }
    function labelPanel() {
        const host = h('div', {});
        const el = panel('station-label', 'Etiket: QR ve NFC', false, h('a', { class: 'btn primary', 'data-testid': 'st-label', href: `#/etiket?tip=MACHINE&id=${d.machine.id}&baslik=${encodeURIComponent(`Tezgâh ${d.machine.code}`)}` }, 'QR etiketini bas'), ' ', h('a', { class: 'btn ghost', href: '#/etiket-tezgahlar', 'data-testid': 'st-label-all' }, 'Bütün tezgâhları bas'), ' ', h('a', { class: 'btn ghost', href: '#/etiket-kutuphanesi?tur=MACHINE', 'data-testid': 'st-label-lib' }, 'QR / Barkod Kütüphanesi'), host);
        lazy(el, async () => renderNfcPanel(host, { title: `Tezgâh ${d.machine.code}`, url: scanUrl(machinePayload(d.machine.code), globalThis.location, 'nfc') }));
        return el;
    }
    function draw() {
        const m = d.machine, st = MACHINE_TR[m.status] ?? [m.status, ''];
        const head = h('div', { class: 'panel top' }, h('div', { class: 'code', 'data-testid': 'station-code' }, m.code), h('div', { class: 'grow' }, h('div', { style: 'font-weight:700;color:#fff' }, m.name), h('div', { class: 'mut' }, [m.manufacturer, m.model].filter(Boolean).join(' '))), h('span', { 'data-testid': 'station-status', 'data-code': m.status }, pill(st[0], st[1])), m.status === 'DOWN' && m.downSince ? h('span', { class: 'mut' }, `Duruş: ${formatStamp(m.downSince)}`) : null);
        const info = h('div', { class: `banner ${msg?.kind ?? 'info'}`, 'data-testid': 'station-msg', 'aria-live': 'polite', ...(msg ? {} : { hidden: 'hidden' }) }, msg?.text ?? '');
        if (d.limited) {
            root.replaceChildren(h('style', {}, CSS), head, h('div', { class: 'state', 'data-testid': 'station-limited' }, h('div', {}, h('b', {}, 'Bu tezgâha atanmış işiniz yok'), h('span', {}, 'Etiket yalnız kimliktir. Kayıtları görmek ve arıza bildirmek için tezgâhta iş atamanız gerekir; acil durumda vardiya sorumlusuna haber verin.'))));
            return;
        }
        const openT = d.open ?? [], late = (d.plans ?? []).filter((p) => p.state !== 'OK').length;
        const quick = [
            d.can.report && ['UP', 'HOLD'].includes(m.status) ? btn('st-fault', 'danger', '⚠ Arıza bildir', () => setForm('fault'), { 'aria-expanded': String(form === 'fault') }) : null,
            d.can.report ? btn('st-cool-open', 'go', '💧 Bor yağı gir', () => setForm('cool'), { 'aria-expanded': String(form === 'cool') }) : null,
            api.jobs ? jobBtn : null,
            btn('st-part-jump', 'ghost', '🔩 Parça ara', () => { const p = root.querySelector('[data-testid="station-parts"]'); p.open = true; p.scrollIntoView?.({ block: 'start' }); p.querySelector('input').focus(); }),
        ];
        root.replaceChildren(h('style', {}, CSS), head, info, h('div', { class: 'quick' }, ...quick), form === 'fault' ? faultForm() : form === 'cool' ? coolantForm() : '',
            openT.length ? h('div', { class: 'panel', 'data-testid': 'station-open' }, h('h2', {}, `Açık kayıt · ${openT.length}`), ...openT.map(ticketRow)) : '',
            jobsPanel(),
            panel('station-plans', `Rutin bakım${late ? ` · ${late} iş bekliyor` : ''}`, late > 0, ...((d.plans ?? []).length ? d.plans.map(planRow) : [empty('Bu tezgâh için bakım planı girilmemiş.')])),
            partsPanel(),
            historyPanel(!openT.length && (d.history ?? []).length > 0),
            coolantPanel(),
            timelinePanel(),
            docsPanel(),
            (d.work ?? []).length ? panel('station-work', 'Şu anki iş', false, ...d.work.map((w) => h('div', { class: 'row' }, h('b', {}, w.product ?? `İş emri ${w.id.slice(0, 8)}`), h('span', { class: 'mut' }, `${w.qtyProduced ?? 0} / ${w.qtyPlanned} adet`)))) : '',
            canPart() ? labelPanel() : '');
    }
    if (opts.open === 'ariza' && !d.limited) { // bakım menüsünden "Arıza bildir": form hazır açılır
        if (d.can.report && ['UP', 'HOLD'].includes(d.machine.status)) form = 'fault';
        else msg = { kind: 'info', text: d.can.report ? 'Bu tezgâh zaten duruyor; açık kaydı aşağıda.' : 'Bu tezgâhta arıza bildirme yetkiniz yok.' };
    }
    draw();
    if (opts.open === 'is') jobPanel?.scrollIntoView?.({ block: 'start' });
}
