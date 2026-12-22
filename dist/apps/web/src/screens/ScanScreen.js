// KMI NEXT — KMI SCAN: QR / barkod. A keyboard-wedge scanner types into the input and presses
// Enter; manual entry works the same way; the camera path uses the browser BarcodeDetector API
// where the device supports it (physical phone camera: NOT_VERIFIED in this sandbox).
import { h, mount } from '../../../../packages/ui/src/h.js';
import { parseScan, unwrapScanLink } from '../../../../packages/domain/src/scan.js';
import { binFromScan, binHref, stationHref, ticketFromScan, ticketHref, rfqFromScan, rfqHref, depoFromScan, depoHref } from '../../../../packages/domain/src/stationLink.js';
import { taskIdFromQr } from '../../../../packages/domain/src/taskWorkspace.js';
import { errorText as sharedErrorText } from '../errorText.js';
import { canOpenPassport, passportHref } from '../passport/registry.js';
import { LABEL_FILE_CSS, recentScans, scanWarnings } from '../labelFile.js';
/** scan type → passport kind. PO has no passport (KMI-081 owns that); TASK labels open the task itself. */
const SCAN_TO_KIND = { WO: 'WORK_ORDER', LOT: 'STOCK_LOT', TOOL: 'TOOL', MACHINE: 'MACHINE', SHIP: 'SHIPMENT' };
const LABEL = {
    OP: 'Operasyon',
    WO: 'İş emri',
    LOT: 'Stok lotu',
    TOOL: 'Takım',
    MACHINE: 'Makine',
    SHIP: 'Sevkiyat',
    PO: 'Satınalma siparişi',
    PERSON: 'Personel kartı',
    ITEM: 'Serbest nesne',
    ASSET: 'Varlık',
    HOLD: 'Kalite bloğu',
};
let lastOpRaw = '';
let lastOpAt = 0;
export function renderScanScreen(container, api, last, opts = {}) {
    const input = h('input', { type: 'text', 'data-testid': 'scan-input', placeholder: 'QR / barkod okutun veya yazın' });
    const cameraSupported = typeof globalThis.BarcodeDetector === 'function';
    async function submit(source) {
        const raw = input.value;
        // KMI-003 (003.07): a task label ("KMI:TASK:<id>") opens the task itself. Nothing is decided here: task_floor only returns tasks this person may see.
        const taskId = taskIdFromQr(unwrapScanLink(raw));
        if (taskId) {
            location.hash = `#/gorevler?t=${encodeURIComponent(taskId)}&via=qr`;
            return;
        }
        const bin = binFromScan(unwrapScanLink(raw)); // r51: raf etiketi o rafın parçalarını açar
        if (bin) {
            location.hash = binHref(bin);
            return;
        }
        const depo = depoFromScan(unwrapScanLink(raw)); // r59: stok rafı etiketi yalnız rafı açar
        if (depo) {
            location.hash = depoHref(depo);
            return;
        }
        const rfq = rfqFromScan(unwrapScanLink(raw)); // r58: teklif isteği belgesi yalnız kaydı açar
        if (rfq) {
            location.hash = rfqHref(rfq);
            return;
        }
        const ticket = ticketFromScan(unwrapScanLink(raw)); // r54: bakım iş emri etiketi kaydı açar
        if (ticket) {
            location.hash = ticketHref(ticket);
            return;
        }
        const parsed = parseScan(raw);
        if (parsed.kind === 'INVALID') {
            renderScanScreen(container, api, { error: parsed.reason }, { access: opts.access });
            return;
        }
        try {
            // KMI-013 (0124): an operation QR goes through operation_scan (central log, visibility rule, no authority). The same raw value within 3 s is not processed twice.
            if (parsed.kind === 'KMI' && parsed.type === 'OP' && api.operation) {
                const now = Date.now();
                if (raw.trim() === lastOpRaw && now - lastOpAt < 3000) {
                    renderScanScreen(container, api, { error: 'Aynı kod az önce okutuldu — tekrar işlenmedi.' }, { access: opts.access });
                    return;
                }
                lastOpRaw = raw.trim();
                lastOpAt = now;
                const op = await api.operation(raw.trim(), source, `ui-scan-${now}`);
                renderScanScreen(container, api, { op }, { access: opts.access });
                return;
            }
            const result = await api.record(raw.trim(), parsed.kind === 'KMI' ? parsed.type : null, parsed.kind === 'KMI' ? parsed.ref : null, source, `ui-scan-${Date.now()}`);
            if (result.resolution === 'RESOLVED' && result.scanType === 'MACHINE' && result.scanRef) { // r47: tezgâh etiketi doğrudan tezgâh sayfasını açar
                location.hash = stationHref(result.scanRef);
                return;
            }
            // r77: personel kartı → personel pasaportu (pasaport kendi kuralıyla açar); serbest nesne → nesne kartı. Okutma yukarıda kaydedildi.
            if (result.resolution === 'RESOLVED' && result.resolvedId && result.scanType === 'PERSON') {
                location.hash = `#/kart?t=PERSONNEL&id=${encodeURIComponent(result.resolvedId)}`;
                return;
            }
            if (result.resolution === 'RESOLVED' && result.resolvedId && result.scanType === 'ITEM') {
                location.hash = `#/nesne-etiketi?kod=${encodeURIComponent(result.resolvedId)}`;
                return;
            }
            // r67: etiket iptal mi, kalite bloğu açık mı. Okunamazsa bu da söylenir; "sorun yok" sanılmasın.
            let state = null, stateError = null;
            if (result.resolution === 'RESOLVED' && result.resolvedId && api.state && result.scanType !== 'OP') {
                try { state = await api.state(result.scanType, result.resolvedId); }
                catch (e) { stateError = sharedErrorText(e); }
            }
            renderScanScreen(container, api, { result, state, stateError }, { access: opts.access });
        }
        catch (err) {
            renderScanScreen(container, api, { error: sharedErrorText(err) }, { access: opts.access });
        }
    }
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter')
            void submit('SCANNER');
    });
    const camHost = h('div', { 'data-testid': 'scan-camera' });
    async function readCamera() {
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        }
        catch (e) {
            camHost.replaceChildren(e?.name === 'NotAllowedError' ? 'Kamera izni verilmedi. Tarayıcı ayarından izin verin ya da kodu elle yazın.' : 'Kamera açılamadı; kodu elle yazın ya da okutucu kullanın.');
            return;
        }
        const video = h('video', { playsinline: 'true', muted: 'true', 'data-testid': 'scan-video', style: 'width:100%;max-width:420px;border-radius:12px;background:#000' });
        video.muted = true;
        video.srcObject = stream;
        let on = true;
        const stop = () => { on = false; stream.getTracks().forEach((t) => t.stop()); camHost.replaceChildren(); };
        camHost.replaceChildren(video, h('button', { type: 'button', 'data-testid': 'scan-camera-stop', onClick: stop }, 'Kamerayı kapat'));
        await video.play().catch(() => { });
        const reader = new globalThis.BarcodeDetector({ formats: ['qr_code', 'code_128'] });
        while (on) {
            if (!video.isConnected)
                return stop(); // ekrandan çıkıldı: kamera açık kalmaz
            const hit = video.readyState >= 2 ? (await reader.detect(video).catch(() => []))[0] : null;
            if (hit?.rawValue && on) {
                stop();
                input.value = hit.rawValue;
                return submit('CAMERA');
            }
            await new Promise((r) => setTimeout(r, 200));
        }
    }
    let resultNode = null;
    if (last?.op) {
        const o = last.op;
        resultNode = o.ok
            ? h('div', {}, h('div', { 'data-testid': 'scan-result', 'data-resolution': 'RESOLVED', 'data-scan-type': 'OP' }, `Operasyon bulundu: ${o.opCode} ${o.name} · ${o.status}`), h('div', { class: 'mut', 'data-testid': 'scan-op-note' }, 'QR yalnızca kimliktir — işlem başlatmaz. Başlatmak için iş kartından/terminalden açık, yetkili işlem yapın.'), h('a', { href: `#/is-karti?is=${o.workOrderId}&op=${o.operationId}`, 'data-testid': 'scan-open-opcard', style: 'display:inline-flex;align-items:center;min-height:44px;margin-top:8px;padding:0 14px;border:1px solid #1d4ed8;border-radius:10px;color:#1d4ed8;font-weight:700;text-decoration:none' }, 'İş kartında aç →'))
            : h('div', { 'data-testid': 'scan-error', 'data-code': o.code ?? '' }, o.message ?? 'Operasyon kodu doğrulanamadı');
    }
    else if (last?.error)
        resultNode = h('div', { 'data-testid': 'scan-error' }, last.error);
    else if (last?.result) {
        const r = last.result;
        const text = r.resolution === 'RESOLVED'
            ? r.scanType === 'HOLD' ? 'Kalite bloğu etiketi' : `${LABEL[r.scanType ?? ''] ?? r.scanType} bulundu: ${r.scanRef}`
            : r.resolution === 'NOT_FOUND'
                ? `${LABEL[r.scanType ?? ''] ?? r.scanType} bulunamadı: ${r.scanRef} (okutma kaydedildi)`
                : `Eski/serbest kod kaydedildi: ${r.raw}`;
        const kind = r.resolution === 'RESOLVED' ? SCAN_TO_KIND[r.scanType ?? ''] : undefined;
        const holdWo = last.state?.hold?.workOrderId;
        const open = holdWo ? (opts.access && canOpenPassport('WORK_ORDER', opts.access) ? passportHref('WORK_ORDER', holdWo) : null) : r.resolution === 'RESOLVED' && r.scanType === 'ASSET' && r.resolvedId ? `#/varlik?id=${r.resolvedId}` : kind && r.resolvedId && opts.access && canOpenPassport(kind, opts.access) ? passportHref(kind, r.resolvedId) : null;
        resultNode = h('div', {}, h('div', { 'data-testid': 'scan-result', 'data-resolution': r.resolution }, text), ...scanWarnings(last.state).map((w) => h('div', { role: 'alert', 'data-testid': 'scan-warning', 'data-tone': w.tone, style: `margin:8px 0;padding:10px 12px;border-radius:10px;font-weight:700;color:#111;background:${w.tone === 'bad' ? '#fca5a5' : '#fcd34d'}` }, w.text)), last.stateError ? h('div', { role: 'alert', 'data-testid': 'scan-state-error' }, `Etiketin geçerli olup olmadığı okunamadı: ${last.stateError}`) : null, open ? h('a', { href: open, 'data-testid': 'scan-open-passport', style: 'display:inline-flex;align-items:center;min-height:44px;margin-top:8px;padding:0 14px;border:1px solid #1d4ed8;border-radius:10px;color:#1d4ed8;font-weight:700;text-decoration:none' }, holdWo ? 'İş emrini aç →' : 'Pasaportu aç →') : null);
    }
    const screen = h('div', { class: 'scan-screen' }, h('h1', { 'data-testid': 'scan-heading' }, 'KMI SCAN — QR / Barkod'), input, h('button', { type: 'button', 'data-testid': 'scan-manual-btn', onClick: () => submit('MANUAL') }, 'Kaydet'), h('div', { 'data-testid': 'scan-camera-status' }, cameraSupported ? 'Kamera ile okuma bu cihazda kullanılabilir.' : 'Bu tarayıcıda uygulama içi kamera okuması yok: telefonun kendi Kamera uygulamasıyla tezgâh etiketini okutun (sayfa kendiliğinden açılır) ya da kodu yazın.'), cameraSupported ? h('button', { type: 'button', 'data-testid': 'scan-camera-btn', onClick: () => void readCamera() }, '📷 Kamerayla oku') : null, camHost, resultNode, api.recent ? h('style', {}, LABEL_FILE_CSS) : null, api.recent ? recentScans(api) : null);
    mount(container, screen);
    // 005.08: `#/tara?kod=…` (from the search screen) fills the input and resolves ONCE through the same record path as a typed scan.
    if (opts.code && !last) {
        input.value = opts.code;
        void submit('MANUAL');
    }
}
