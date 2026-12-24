// KMI NEXT — Maintenance screen. Same h()/JSX/full-re-render pattern as every other screen.
// Owner order #679 P0-B: BEKLEME (HOLD) and ARIZA/BAKIM (DOWN/MAINTENANCE) are separate paths.
// Eligibility and the allowed return path come from ONE canonical source
// (kmi_next.machine_eligibility / domain machineEligibility), never decided on the screen.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { errorText as sharedErrorText } from '../errorText.js';
import { DS_CSS } from '../ds.js';
import { formatStamp } from '../../../../packages/domain/src/temporal.js';
import { passportHref } from '../passport/registry.js';
import { machineStateOf, HEADLINE_TR } from '../../../../packages/domain/src/machineState.js';
import { KIND_TR, MACHINE_TR, SEV_TR, TICKET_TR, WAITING_TR } from '../maintenanceText.js';
import { createPhotoPanel } from '../maintenancePhotos.js';
import { createNotePanel } from '../faultMemory.js';
import { stationHref } from '../../../../packages/domain/src/stationLink.js';
import { createMaintenancePlanPanel } from './maintenancePlanPanel.js';
import { createCoolantOverview } from '../routineCare.js';
import { createSpareSummary, createTicketParts } from '../spareStore.js';
import { createMaintenanceReports } from '../maintenanceReports.js';
import { createCalibrationPanel, createTicketSheet } from '../ticketSheet.js';
import { createFaultForm, FORM_KINDS } from '../faultForm.js';
import { createJobList } from '../machineJobs.js';
import { createOutsideWork, outsideSummary } from '../outsideWork.js';
import { createGroupFaultPanel } from '../groupFaults.js';
import { blockersOf, createReturnHelp, createStopChoice, createStopFix, isReturnBlocked, isRunning, runningSentence, stopFixDone, waitingSelect } from '../runningFault.js';
import { createMaintenanceTabs, MACHINE_TABLE_CSS, machineOrder, elapsedText } from '../maintenanceCockpit.js';
function errorText(err) {
    return sharedErrorText(err);
}
export async function renderMaintenanceScreen(container, deps, banner) {
    const bannerEl = h('div', { class: `banner ${banner?.kind ?? ''}`, role: 'status', 'data-testid': 'maintenance-banner', 'data-kind': banner?.kind ?? '', style: banner ? '' : 'display:none' }, banner?.text ?? '');
    /** Hata olursa ekran yeniden çizilmez: açık form ve yazılan neden yerinde kalır. */
    const fail = (err) => { bannerEl.className = 'banner error'; bannerEl.dataset.kind = 'error'; bannerEl.style.display = ''; bannerEl.textContent = errorText(err); bannerEl.scrollIntoView?.({ block: 'nearest' }); };
    let machines = [];
    let tickets = [];
    let eligibility = [];
    let loadError = null;
    try {
        [machines, tickets, eligibility] = await Promise.all([deps.api.listMachines(), deps.api.listTickets(), deps.api.listEligibility()]);
    }
    catch (err) {
        loadError = errorText(err);
    }
    const cncBy = new Map();
    if (deps.cncStates) {
        try {
            for (const r of await deps.cncStates())
                if (r.machineCode)
                    cncBy.set(r.machineCode, r);
        }
        catch { /* no telemetry permission / not installed: administrative view only */ }
    }
    const reasonInputs = new Map();
    function reasonInputFor(machineId) {
        let input = reasonInputs.get(machineId);
        if (!input) {
            input = h('input', { type: 'text', 'data-testid': 'reason-input', 'data-machine-id': machineId, style: 'min-width:210px', placeholder: 'Neden / açıklama (zorunlu)', 'aria-label': 'Neden' });
            reasonInputs.set(machineId, input);
        }
        return input;
    }
    const stopChoices = new Map();
    function stopChoiceFor(machineId) {
        if (!stopChoices.has(machineId))
            stopChoices.set(machineId, createStopChoice());
        return stopChoices.get(machineId);
    }
    async function handleSetDown(machineId) {
        const reason = reasonInputFor(machineId).value.trim();
        const choice = stopChoiceFor(machineId).need();
        if (!choice)
            return;
        try {
            if (choice.running) {
                await deps.api.runningFault(machineId, reason, severityFor(machineId).value || 'MEDIUM', choice.waiting);
                await renderMaintenanceScreen(container, deps, { kind: 'info', text: runningSentence(machineName(machineId)) });
                return;
            }
            await deps.api.setDown(machineId, reason, severityFor(machineId).value || 'MEDIUM');
            await renderMaintenanceScreen(container, deps, { kind: 'info', text: 'Makine DURUŞ olarak işaretlendi.' });
        }
        catch (err) {
            fail(err);
        }
    }
    const severitySelects = new Map();
    function severityFor(machineId) {
        let sel = severitySelects.get(machineId);
        if (!sel) {
            sel = h('select', { 'data-testid': 'severity-select', 'data-machine-id': machineId, 'aria-label': 'Arızanın önemi' }, ...Object.entries(SEV_TR).map(([k, [t]]) => h('option', k === 'MEDIUM' ? { value: k, selected: 'selected' } : { value: k }, `Önem: ${t}`)));
            severitySelects.set(machineId, sel);
        }
        return sel;
    }
    const holdCategorySelects = new Map();
    function holdCategoryFor(machineId) {
        let sel = holdCategorySelects.get(machineId);
        if (!sel) {
            sel = h('select', { 'data-testid': 'hold-category-select', 'data-machine-id': machineId }, h('option', { value: 'SETUP' }, 'Ayar / hazırlık'), h('option', { value: 'TOOL' }, 'Takım bekleme'), h('option', { value: 'MATERIAL_WAIT' }, 'Malzeme bekleme'), h('option', { value: 'OTHER', selected: 'selected' }, 'Diğer'));
            holdCategorySelects.set(machineId, sel);
        }
        return sel;
    }
    async function handleResumeFromHold(machineId) {
        const reason = reasonInputFor(machineId).value.trim();
        try {
            await deps.api.resumeFromHold(machineId, reason);
            await renderMaintenanceScreen(container, deps, { kind: 'info', text: 'Makine BEKLEMEDEN üretime döndü (bakım testi gerekmez).' });
        }
        catch (err) {
            fail(err);
        }
    }
    async function handleEnterCondition(machineId, target) {
        const reason = reasonInputFor(machineId).value.trim();
        try {
            if (target === 'HOLD')
                await deps.api.setHold(machineId, reason, (holdCategoryFor(machineId).value || 'OTHER'));
            else
                await deps.api.setCondition(machineId, target, reason);
            const message = target === 'MAINTENANCE' ? "Makine BAKIM'a alındı." : 'Makine BEKLEMEYE alındı.';
            await renderMaintenanceScreen(container, deps, { kind: 'info', text: message });
        }
        catch (err) {
            fail(err);
        }
    }
    const testNotesInputs = new Map();
    function testNotesFor(ticketId) {
        let input = testNotesInputs.get(ticketId);
        if (!input) {
            input = h('input', { type: 'text', 'data-testid': 'test-notes-input', placeholder: 'Test notu (zorunlu)' });
            testNotesInputs.set(ticketId, input);
        }
        return input;
    }
    const notePanels = new Map(); // açılmış çözüm notları: durum değişmeden önce yazılan kaydedilir
    async function handleTicket(ticketId, to) {
        try {
            await notePanels.get(ticketId)?.flush();
            await deps.api.transitionTicket(ticketId, to);
            await renderMaintenanceScreen(container, deps, { kind: 'info', text: `Bakım kaydı şimdi: ${TICKET_TR[to]?.[0] ?? to}.` });
        }
        catch (err) {
            fail(err);
        }
    }
    async function handleTest(ticketId, result) {
        try {
            await notePanels.get(ticketId)?.flush();
            await deps.api.recordTestResult(ticketId, result, testNotesFor(ticketId).value.trim());
            const text = result === 'PASS' ? 'Yetkili test GEÇTİ — makine servise döndürülebilir.' : 'Yetkili test KALDI — kayıt onarıma geri döndü.';
            await renderMaintenanceScreen(container, deps, { kind: 'info', text });
        }
        catch (err) {
            fail(err);
        }
    }
    async function handleRunning(fn, text) {
        try {
            await fn();
            await renderMaintenanceScreen(container, deps, { kind: 'info', text });
        }
        catch (err) {
            fail(err);
        }
    }
    /** Tezgâh çalışırken bekleyen iş: onarım ancak tezgâh durdurulunca başlar. */
    function runningActions(t, btn) {
        const code = machineName(t.machineId), wait = waitingSelect(t.waiting, 'ticket-waiting');
        wait.addEventListener('change', () => void handleRunning(() => deps.api.runningSet(t.id, wait.value || null), `${code}: ${WAITING_TR[wait.value] ?? 'bekleme nedeni kaldırıldı'}.`));
        const why = h('input', { type: 'text', 'data-testid': 'running-stop-reason', placeholder: 'Ne yapılacak? (zorunlu)', 'aria-label': 'Durdurma nedeni' });
        const closeWhy = h('input', { type: 'text', 'data-testid': 'running-close-reason', placeholder: 'Neden kapatılıyor? (zorunlu)', 'aria-label': 'Kapatma nedeni' });
        return [wait, why, btn('running-stop-btn', 'Tezgâhı durdur ve onarıma başla', () => handleRunning(() => deps.api.runningStop(t.id, why.value.trim()), `${code} bakıma alındı, onarım başladı. Bitince yetkili test gerekir.`)),
            h('details', { class: 'more', 'data-testid': 'running-more' }, h('summary', {}, 'Durdurmadan kapat (yalnız yönetim)'), h('div', { class: 'acts-more' }, closeWhy, h('button', { type: 'button', class: 'ghost', 'data-testid': 'running-close-btn', onClick: () => handleRunning(() => deps.api.runningClose(t.id, closeWhy.value.trim()), `${code}: açık iş kapatıldı. Test yapılmış sayılmadı.`) }, 'Kaydı kapat')))];
    }
    function ticketActions(t) {
        const btn = (testid, label, onClick) => h('button', { type: 'button', class: testid === 'test-fail-btn' ? 'danger' : testid === 'test-pass-btn' || testid === 'ticket-close-btn' ? 'okb' : 'primary', 'data-testid': testid, onClick }, label);
        if (isRunning(t))
            return runningActions(t, btn);
        if (t.status === 'OPEN')
            return [btn('ticket-start-btn', 'Bakıma Başla', () => handleTicket(t.id, 'IN_PROGRESS'))];
        if (t.status === 'IN_PROGRESS')
            return [btn('ticket-to-test-btn', 'Onarım Bitti → Yetkili Test', () => handleTicket(t.id, 'TEST_PENDING'))];
        if (t.status === 'TEST_PENDING') {
            return [
                testNotesFor(t.id),
                btn('test-pass-btn', 'Test GEÇTİ', () => handleTest(t.id, 'PASS')),
                btn('test-fail-btn', 'Test KALDI', () => handleTest(t.id, 'FAIL')),
            ];
        }
        if (t.status === 'RETURNED_TO_SERVICE')
            return [btn('ticket-close-btn', 'Kaydı Kapat', () => handleTicket(t.id, 'CLOSED'))];
        return [];
    }
    /** Kaydın kendi fotoğrafları: kapalı gelir, açılınca okunur. */
    function photoFold(t) {
        const d = h('details', { 'data-testid': 'ticket-photos', style: 'flex-basis:100%' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700;font-size:13px' }, 'Fotoğraflar'));
        d.addEventListener('toggle', () => { if (d.open && d.childElementCount === 1)
            d.append(createPhotoPanel({ api: deps.photos, ticketId: t.id, status: t.status })); });
        return d;
    }
    function partsFold(t) {
        const d = h('details', { 'data-testid': 'ticket-parts', style: 'flex-basis:100%' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700;font-size:13px' }, 'Kullanılan parçalar'));
        d.addEventListener('toggle', () => { if (d.open && d.childElementCount === 1)
            d.append(createTicketParts({ api: deps.spares, ticketId: t.id }).el); });
        return d;
    }
    /** r75 · FR 05.02 formu: kapalı gelir, açılınca okunur. r77: arıza ve planlı bakım kayıtlarında. */
    function formFold(t) {
        if (!FORM_KINDS.includes(t.kind))
            return null;
        const d = h('details', { 'data-testid': 'ticket-fform', style: 'flex-basis:100%' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700;font-size:13px' }, 'FR 05.02 formu: doldur, yazdır ve kayda sakla'));
        d.addEventListener('toggle', () => { if (d.open && d.childElementCount === 1)
            d.append(createFaultForm({ api: deps.sheets, ticketId: t.id }).el); });
        return d;
    }
    function sheetFold(t) {
        const d = h('details', { 'data-testid': 'ticket-sheet', style: 'flex-basis:100%' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700;font-size:13px' }, 'Teknisyen, dış servis ve onarım, üretime etki, etiket'));
        d.addEventListener('toggle', () => { if (d.open && d.childElementCount === 1)
            d.append(createTicketSheet({ api: deps.sheets, ticketId: t.id }).el); });
        return d;
    }
    function noteFold(t) {
        const d = h('details', { 'data-testid': 'ticket-note', style: 'flex-basis:100%' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-weight:700;font-size:13px' }, 'Çözüm notu ve eski çözümler'));
        d.addEventListener('toggle', () => { if (d.open && d.childElementCount === 1) {
            const p = createNotePanel({ api: deps.notes, ticketId: t.id, machineId: t.machineId, reason: t.reason });
            notePanels.set(t.id, p);
            d.append(p.el);
        } });
        return d;
    }
    async function handleReturnToService(machineId) {
        const reason = reasonInputFor(machineId).value.trim();
        try {
            await deps.api.returnToService(machineId, reason);
            await renderMaintenanceScreen(container, deps, { kind: 'info', text: 'Makine SERVİSE DÖNDÜ (yetkili test geçti, makine kullanılabilir).' });
        }
        catch (err) {
            fail(err);
            if (isReturnBlocked(err)) { // hangi kaydın eksik olduğu, satırdaki listede tek tek yazar
                const n = blockersOf(tickets, machineId).length;
                bannerEl.textContent = n ? `${machineName(machineId)} servise dönemez: ${n} kayıtta onarım ve yetkili test tamamlanmamış. Eksikler tezgâhın satırında yazıyor.` : errorText(err);
                container.querySelector('[data-testid="return-help"]')?.scrollIntoView?.({ block: 'center' });
            }
        }
    }
    const UNKNOWN_ELIGIBILITY = { eligible: false, label: 'BAKIM', returnPath: 'AUTHORIZED_TEST_REQUIRED', reason: 'ELIGIBILITY_UNKNOWN' };
    // Fail-closed: a machine missing from the canonical eligibility list is treated as NOT eligible.
    const eligibilityOf = (m) => eligibility.find((e) => e.machineId === m.id) ?? UNKNOWN_ELIGIBILITY;
    const machineName = (id) => machines.find((m) => m.id === id)?.code ?? 'Makine';
    const mkBtn = (cls, testid, machineId, label, onClick) => h('button', { type: 'button', class: cls, 'data-testid': testid, 'data-machine-id': machineId, onClick }, label);
    /** Kompakt düzen: makine başına TEK ana işlem + "Diğer işlemler" açılır listesi (devasa buton yığını yok). */
    const mainAction = (m, el) => {
        if (el.returnPath === 'RESUME_FROM_HOLD')
            return mkBtn('okb', 'resume-from-hold-btn', m.id, 'Üretime döndür', () => handleResumeFromHold(m.id));
        if (el.returnPath === 'AUTHORIZED_TEST_REQUIRED')
            return mkBtn('okb', 'return-to-service-btn', m.id, 'Servise döndür (yetkili test)', () => handleReturnToService(m.id));
        if (m.status === 'UP' || m.status === 'HOLD')
            return mkBtn('danger', 'set-down-btn', m.id, 'Arıza / duruş bildir', () => handleSetDown(m.id));
        if (m.status !== 'MAINTENANCE')
            return mkBtn('primary', 'enter-maintenance-btn', m.id, "Bakıma al", () => handleEnterCondition(m.id, 'MAINTENANCE'));
        return null;
    };
    const moreActions = (m, el) => {
        const main = el.returnPath === 'RESUME_FROM_HOLD' ? 'resume' : el.returnPath === 'AUTHORIZED_TEST_REQUIRED' ? 'return' : m.status === 'UP' || m.status === 'HOLD' ? 'down' : m.status !== 'MAINTENANCE' ? 'maint' : '';
        const items = [];
        if ((m.status === 'UP' || m.status === 'HOLD') && main !== 'down')
            items.push(mkBtn('danger', 'set-down-btn', m.id, 'Arıza / duruş bildir', () => handleSetDown(m.id)));
        if (m.status !== 'MAINTENANCE' && main !== 'maint')
            items.push(m.status === 'DOWN' ? h('span', { class: 'mut', 'data-testid': 'second-record-hint', style: 'flex:1 1 100%' }, '“Bakıma al” ikinci bir kayıt açar. Arızayı onarmak için açık kayıttan devam edin.') : null, mkBtn('ghost', 'enter-maintenance-btn', m.id, "Bakıma al", () => handleEnterCondition(m.id, 'MAINTENANCE')));
        if (m.status === 'UP') {
            items.push(holdCategoryFor(m.id));
            items.push(mkBtn('warnb', 'enter-hold-btn', m.id, 'Beklemeye al', () => handleEnterCondition(m.id, 'HOLD')));
        }
        return items.length ? h('details', { class: 'more', 'data-testid': 'machine-more' }, h('summary', {}, 'Diğer işlemler'), h('div', { class: 'acts-more' }, ...items.filter(Boolean))) : null;
    };
    const openOf = (id) => tickets.filter((t) => t.machineId === id && t.status !== 'CLOSED').length;
    const runningOf = (id) => tickets.filter((t) => t.machineId === id && isRunning(t));
    /** Kayıtlar sekmesini açar ve kaydı görünür yapar. */
    const goTicket = (id) => { window.location.hash = '#/bakim?b=kayitlar'; showAllTickets(); setTimeout(() => { const r = ticketsPanel.querySelector(`[data-ticket-id="${id}"]`); if (!r) return; r.style.outline = '2px solid #67e8f9'; r.scrollIntoView?.({ block: 'center' }); }, 60); };
    const ACTION_TR = { RESUME_FROM_HOLD: 'Üretime döndür', AUTHORIZED_TEST_REQUIRED: 'Servise döndür' };
    let openRow = null;
    const jobBadges = new Map();
    const faultHref = (code) => `${stationHref(code)}&ac=ariza`;
    /** Tezgâh satırındaki "· 3 iş": sayı iş listesinin kendi okumasından gelir. */
    const paintBadges = (d) => { for (const [id, a] of jobBadges) { const rows = (d?.rows ?? []).filter((r) => r.machineId === id); a.hidden = !rows.length; a.textContent = `${rows.length} iş`; a.dataset.tone = rows.some((r) => r.overdue || r.priority === 'URGENT') ? 'bad' : ''; } };
    let onlyTest = new URLSearchParams((window.location.hash ?? '').split('?')[1] ?? '').get('d') === 'test';
    const link = (testid, href, text) => h('a', { href, 'data-testid': testid, class: 'mt-l' }, text);
    /** Tek satır = tek tezgâh. Neden, önem ve diğer işlemler yalnız düğmeye basınca satırın altında açılır. */
    const machineRow = (m) => {
        const badge = h('a', { class: 'mt-j', hidden: true, 'data-testid': 'machine-jobs', href: `${stationHref(m.code)}&ac=is`, title: 'Sıradaki işler' });
        jobBadges.set(m.id, badge);
        const st = MACHINE_TR[m.status] ?? [m.status, ''], el = eligibilityOf(m), open = openOf(m.id), same = (m.status === 'UP') === el.eligible;
        const cnc = cncBy.has(m.code) ? machineStateOf({ status: 'UP', active: [], cnc: cncBy.get(m.code) }).headline : null;
        const form = h('div', { class: 'mt-f', 'data-testid': 'machine-form' });
        const act = h('button', { type: 'button', class: m.status === 'UP' ? 'ghost' : 'okb', 'data-testid': 'machine-act', 'aria-expanded': 'false' }, ...(ACTION_TR[el.returnPath] ? [ACTION_TR[el.returnPath]] : m.status === 'UP' || m.status === 'HOLD' ? ['Arıza', h('span', { class: 'mt-w' }, ' bildir')] : ['İşlem']));
        const row = h('div', { class: `mrow ${m.status === 'DOWN' ? 'down' : m.status === 'MAINTENANCE' ? 'maint' : m.status === 'HOLD' ? 'hold' : 'up'}`, 'data-testid': 'machine-row', 'data-machine-id': m.id, 'data-machine-code': m.code },
            h('div', { class: 'mt-c' }, h('b', { 'data-testid': 'machine-code' }, m.code), badge, h('span', { class: 'mut mt-n', 'data-testid': 'machine-name', title: m.name }, m.name)),
            h('div', { class: 'mt-s' }, h('span', { class: `pill ${st[1]}${m.status === 'UP' ? ' mt-up' : ''}`, title: 'Kayıtlı (idari) durum', 'data-testid': 'machine-status', 'data-code': m.status }, st[0]),
                h('span', { class: `pill ${el.eligible ? 'ok' : 'warn'}`, hidden: same, 'data-testid': 'machine-eligibility', 'data-eligible': String(el.eligible), 'data-return-path': el.returnPath }, el.label)),
            h('div', { class: 'mut mt-x' }, cnc ? h('span', { 'data-testid': 'machine-cnc', 'data-cnc-headline': cnc, title: 'CNC kontrolü (fiziksel). Bakım kaydından ayrıdır; bakım kapılarını değiştirmez.' }, 'CNC: ', h('b', {}, HEADLINE_TR[cnc])) : null),
            h('div', { class: 'mut mt-o' }, h('span', { 'data-testid': 'machine-open-tickets', 'data-count': String(open), class: open ? 'mt-hot' : '' }, open ? `${open} açık kayıt${runningOf(m.id).length ? ` · ${WAITING_TR[runningOf(m.id)[0].waiting] ?? 'çalışırken bekleyen iş'}` : ''}` : 'Açık kayıt yok')),
            h('div', { class: 'mut mt-x' }, m.downSince ? h('span', { 'data-testid': 'machine-down-since', class: 'mt-hot', title: `Duruş başlangıcı: ${formatStamp(m.downSince)}` }, `${elapsedText(m.downSince)} duruyor`)
                : h('span', {}, 'Toplam duruş ', h('span', { 'data-testid': 'machine-down-minutes' }, String(m.totalDownMinutes)), ' dk')),
            h('div', { class: 'mt-x mt-k' }, link('machine-station', stationHref(m.code), 'Tezgâh sayfası'), link('machine-passport', passportHref('MACHINE', m.id), 'Pasaport')),
            h('div', { class: 'mt-a' }, act), form);
        act.addEventListener('click', () => {
            const on = openRow !== row;
            if (openRow) { openRow.classList.remove('open'); openRow.querySelector('[data-testid="machine-act"]').setAttribute('aria-expanded', 'false'); openRow.querySelector('[data-testid="machine-form"]').replaceChildren(); }
            openRow = on ? row : null;
            if (!on) return;
            const stopped = m.status === 'DOWN' || m.status === 'MAINTENANCE';
            form.append(...[stopped ? createReturnHelp({ tickets: blockersOf(tickets, m.id), onOpen: goTicket }) : stopChoiceFor(m.id).el, reasonInputFor(m.id), stopped ? null : severityFor(m.id), mainAction(m, el), moreActions(m, el),
                stopped && deps.api.stopFixInfo ? createStopFix({ api: deps.api, machineId: m.id, onDone: (r) => void renderMaintenanceScreen(container, deps, { kind: 'info', text: stopFixDone(m.code, r) }) }) : null].filter(Boolean));
            row.classList.add('open'); act.setAttribute('aria-expanded', 'true'); reasonInputFor(m.id).focus();
        });
        return row;
    };
    // KMI-050: menüdeki "Yetkili test" yalnız test bekleyenleri açar; satırlar silinmez, gizlenir (yazılan not kaybolmaz).
    const testBar = h('div', { class: 'acts-more', 'data-testid': 'tickets-test-only' }, h('b', {}, 'Yalnız yetkili test bekleyenler'), h('button', { type: 'button', class: 'ghost', 'data-testid': 'tickets-show-all', onClick: () => { window.history.replaceState(null, '', '#/bakim?b=kayitlar'); window.dispatchEvent(new window.Event('kmi:view')); showAllTickets(); } }, 'Hepsini göster'));
    const noTest = h('div', { class: 'empty', 'data-testid': 'tickets-no-test' }, 'Test bekleyen kayıt yok.');
    const paintTickets = () => { testBar.hidden = !onlyTest; noTest.hidden = !onlyTest || tickets.some((t) => t.status === 'TEST_PENDING'); for (const r of ticketsPanel.querySelectorAll('[data-testid="ticket-row"]')) r.hidden = onlyTest && tickets.find((t) => t.id === r.dataset.ticketId)?.status !== 'TEST_PENDING'; };
    const showAllTickets = () => { onlyTest = false; paintTickets(); };
    const faultPanel = () => h('div', { class: 'panel', 'data-testid': 'fault-pick' }, h('h2', {}, 'Arıza bildir: tezgâhı seçin'), h('div', { class: 'af' }, ...[...machines].sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true })).map((m) => h('a', { href: faultHref(m.code), 'data-testid': 'fault-machine', 'data-off': String(m.status !== 'UP') }, m.code, h('small', {}, m.status === 'UP' ? m.name : MACHINE_TR[m.status]?.[0] ?? m.status)))));
    const ticketsPanel = h("div", { class: "panel", "data-testid": "tickets-table" },
                h("h2", null, "Bak\u0131m kay\u0131tlar\u0131"),
                testBar, noTest,
                h("div", { "data-testid": "tickets-tbody" },
                    tickets.length === 0 ? h("div", { class: "empty" }, "A\u00E7\u0131k bak\u0131m kayd\u0131 yok.") : null,
                    tickets.map((t) => {
                        const ts = TICKET_TR[t.status] ?? [t.status, ''];
                        const sv = SEV_TR[t.severity] ?? [t.severity, ''];
                        return (h("div", { class: "item", "data-testid": "ticket-row", "data-ticket-id": t.id },
                            h("b", { "data-testid": "ticket-machine-id", "data-code": t.machineId }, machineName(t.machineId)),
                            h("span", { class: "pill", "data-testid": "ticket-kind", "data-code": t.kind }, KIND_TR[t.kind] ?? t.kind),
                            h("span", { class: `pill ${sv[1]}`, "data-testid": "ticket-severity", "data-code": t.severity }, sv[0]),
                            h("span", { class: `pill ${ts[1]}`, "data-testid": "ticket-status", "data-code": t.status }, ts[0]),
                            isRunning(t) ? h("span", { class: "pill ok", "data-testid": "ticket-running" }, "Tezg\u00E2h \u00E7al\u0131\u015F\u0131yor") : null,
                            isRunning(t) && t.waiting ? h("span", { class: "pill info", "data-testid": "ticket-waiting-pill" }, WAITING_TR[t.waiting] ?? t.waiting) : null,
                            t.voidedAt ? h("span", { class: "pill warn", "data-testid": "ticket-voided" }, "Yanl\u0131\u015F kay\u0131t") : null,
                            h("span", { class: "mut grow", "data-testid": "ticket-reason" }, t.reason, t.voidReason ? ` \u00B7 Neden: ${t.voidReason}` : ""),
                            h("span", { class: "mut", "data-testid": "ticket-created", style: "font-size:12px" }, formatStamp(t.createdAt)),
                            h("a", { href: passportHref('MAINTENANCE_TICKET', t.id), "data-testid": "ticket-passport", style: "color:#67e8f9;font-weight:700;text-decoration:none;font-size:12px" }, "Pasaport \u2192"),
                            h("div", { class: "acts", style: "display:flex;gap:8px;flex-wrap:wrap" }, ticketActions(t)), deps.sheets ? sheetFold(t) : null, deps.sheets?.faultForm ? formFold(t) : null, deps.notes ? noteFold(t) : null, deps.spares ? partsFold(t) : null, deps.photos ? photoFold(t) : null));
                    })));
    const machinesPanel = h('div', { class: 'panel mt-p', 'data-testid': 'machines-table' },
        h('div', { class: 'mt', 'data-testid': 'machines-tbody' }, machines.length === 0 ? h('div', { class: 'empty' }, 'Kayıtlı makine yok.') : null, ...machineOrder(machines).map(machineRow)));
    paintTickets();
    /** Yapılacak işlerin üstünde tek satır: dışarıda iş varsa sayısı, yoksa yalnız bağlantı. Okunamazsa sayı yazılmaz. */
    const outsideLink = () => {
        if (!deps.sheets?.outside) return null;
        const a = h('a', { href: '#/bakim?b=disarida', 'data-testid': 'outside-link', class: 'mt-l', style: 'min-height:44px' }, 'Dış servis ve onarımdaki parçalar →');
        void Promise.resolve().then(() => deps.sheets.outside(null)).then((d) => { const t = outsideSummary(d); if (t) a.textContent = `${t} →`; }, () => { });
        return a;
    };
    const tabs = loadError ? null : createMaintenanceTabs({ deps, machines, tickets, onTab: (k) => { if (k === 'kayitlar') showAllTickets(); }, panels: {
            makineler: () => machinesPanel, ariza: () => faultPanel(), isler: deps.jobs ? (api, spares, jobs) => h('div', { class: 'panel' }, outsideLink(), createJobList({ api: jobs, onData: paintBadges }).el) : null,
            disarida: deps.sheets?.outside ? () => h('div', { class: 'panel', 'data-testid': 'outside-panel' }, h('h2', {}, 'Dış servis ve onarımdaki parçalar'), createOutsideWork({ api: deps.sheets, machines: [...machines].sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true })) }).el) : null, kayitlar: () => ticketsPanel,
            gruptan: deps.group ? (api, spares, jobs, group) => createGroupFaultPanel({ api: group, onOpened: (text) => void renderMaintenanceScreen(container, deps, { kind: 'info', text }) }) : null,
            plan: deps.api.calendar ? (api) => h('div', {}, createMaintenancePlanPanel({ api, machines }), deps.assets ? createCalibrationPanel({ api: deps.assets }) : null) : null,
            bor: deps.api.coolantStatus ? (api) => createCoolantOverview({ api }) : null,
            depo: deps.spares ? (api, spares) => createSpareSummary({ api: spares }) : null,
            rapor: deps.reports ? () => createMaintenanceReports({ api: deps.reports }) : null,
        } });
    const screen = h('div', { class: 'maintenance-screen kd' }, h('style', {}, DS_CSS + MACHINE_TABLE_CSS),
        h('div', { class: 'head mt-h' }, h('h1', { class: 'grow', 'data-testid': 'maintenance-heading' }, 'Bakım'), h('a', { class: 'btn danger', href: '#/bakim?b=ariza', 'data-testid': 'maintenance-fault' }, 'Arıza bildir'), h('a', { class: 'btn primary', href: '#/tara', 'data-testid': 'maintenance-scan' }, 'QR okut'), h('a', { class: 'btn ghost mt-lb', href: '#/etiket-tezgahlar', 'data-testid': 'maintenance-labels' }, 'QR etiketleri')),
        bannerEl, loadError ? h('div', { class: 'banner error', 'data-testid': 'maintenance-load-error' }, 'Yüklenemedi: ', loadError) : tabs);
    mount(container, screen);
}
