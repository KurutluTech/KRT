// KMI NEXT — İş emri takım hazırlığı: CAM programının takım listesi vs makinede bağlı, ömrü
// kalmış takımlar; iş emri için takım bağlama. Kurallar sunucuda yeniden uygulanır (0019).
import { pilotBanner, pilotChip } from '../pilotMark.js';
import { h, mount } from '../../../../packages/ui/src/h.js';
import { readinessLabel } from '../../../../packages/domain/src/readiness.js';
import { readinessPanel } from './readinessPanel.js';
import { PREP_STATE_TR } from '../../../../packages/domain/src/toolPrep.js';
import { errorText as sharedErrorText } from '../errorText.js';
function errorText(err) {
    return sharedErrorText(err);
}
export async function renderToolReadinessScreen(container, workOrderId, machineId, api, banner) {
    let rows = [];
    let readiness = [];
    let loadError = null;
    let isPilot = false;
    try {
        isPilot = api.isPilot ? await api.isPilot(workOrderId) : false;
    }
    catch {
        isPilot = false;
    }
    try {
        [rows, readiness] = await Promise.all([api.status(workOrderId), api.readiness(workOrderId)]);
    }
    catch (err) {
        loadError = errorText(err);
    }
    const toolInput = h('input', { type: 'text', 'data-testid': 'tr-tool-input', placeholder: 'Takım ID' });
    const tool = readiness.find((r) => r.kind === 'TOOL');
    // r28: fiziksel takım hazırlığı (takımhane). Okunamazsa "bilinmiyor" denir; ASLA hazır gösterilmez. Başlatma kapısını DEĞİŞTİRMEZ.
    let phys = null, physErr = null;
    if (!loadError && api.physicalPrep) { try { phys = await api.physicalPrep(workOrderId); } catch (err) { physErr = errorText(err); } }
    const physBlock = !api.physicalPrep || loadError ? null : h('div', { 'data-testid': 'tr-phys', style: 'margin-top:10px' }, h('h2', {}, 'Fiziksel takım hazırlığı (takımhane montajı ve preset)'),
        physErr ? h('div', { class: 'banner warn', 'data-testid': 'tr-phys-err' }, `Fiziksel hazırlık okunamadı (${physErr}); durum BİLİNMİYOR — hazır sayılmaz.`)
            : !phys?.length ? h('div', { class: 'mut', 'data-testid': 'tr-phys-none' }, 'Bu iş emri için takımhane hazırlık satırı yok (CAM programı/takım ihtiyacı bağlı değil ya da operasyon kapalı). Fiziksel hazırlık BİLİNMİYOR.')
                : h('div', {}, ...phys.map((x) => h('div', { class: 'mut', 'data-testid': 'tr-phys-row', 'data-state': x.state }, h('span', { class: x.state === 'HAZIR' ? 'chip' : 'chip bad' }, PREP_STATE_TR[x.state] ?? x.state), ` OP${x.opNo} · ${x.toolType}: ihtiyaç ${x.requiredQty} · fiziksel hazır ${x.readyQty} · montajlı hazır-değil ${x.pendingQty} · eksik ${x.missingQty}${x.presetOutQty ? ` · preset tolerans dışı ${x.presetOutQty}` : ''}`)),
                    tool?.state === 'READY' && phys.some((x) => x.state !== 'HAZIR') ? h('div', { class: 'banner warn', 'data-testid': 'tr-phys-conflict' }, 'Makinede bağlı takım görünüyor ancak takımhane montaj/preset kaydı tamamlanmamış: takım fiziksel olarak hazır SAYILMAZ.') : null),
        h('a', { href: '#/takimhane-montaj' }, 'Holder ve Montaj ekranı'), h('div', { class: 'mut' }, 'Bu bölüm bilgilendirir; başlatma kapısı (yukarıdaki durum) değiştirilmedi.'));
    async function handleExempt(reason) {
        try {
            await api.grantExemption(workOrderId, 'TOOL', reason);
            await renderToolReadinessScreen(container, workOrderId, machineId, api, { kind: 'info', text: 'Takım muafiyeti kaydedildi (audit).' });
        }
        catch (err) {
            await renderToolReadinessScreen(container, workOrderId, machineId, api, { kind: 'error', text: errorText(err) });
        }
    }
    async function handleMount() {
        try {
            await api.mountForWorkOrder(toolInput.value.trim(), machineId, workOrderId, `ui-mount-${Date.now()}`);
            await renderToolReadinessScreen(container, workOrderId, machineId, api, { kind: 'info', text: 'Takım iş emri için bağlandı.' });
        }
        catch (err) {
            await renderToolReadinessScreen(container, workOrderId, machineId, api, { kind: 'error', text: errorText(err) });
        }
    }
    const screen = h('div', { class: 'tool-readiness-screen' }, h('h1', { 'data-testid': 'tr-heading' }, ...(isPilot ? [pilotChip()] : []), `Takım Hazırlığı (İş Emri: ${workOrderId})`), isPilot ? pilotBanner() : null, banner ? h('div', { 'data-testid': 'tr-banner', 'data-kind': banner.kind }, banner.text) : null, loadError
        ? h('div', { 'data-testid': 'tr-load-error' }, `Yüklenemedi: ${loadError}`)
        : h('div', {}, h('div', { 'data-testid': 'tr-gate', 'data-state': tool?.state ?? 'UNKNOWN' }, tool ? readinessLabel(tool) : 'UNKNOWN / VERİ GEREKLİ — TOOL_REQUIREMENT_UNKNOWN:NOT_EVALUATED'), readinessPanel('TOOL', tool, (reason) => void handleExempt(reason)), h('table', { 'data-testid': 'tr-table' }, h('tbody', {}, ...rows.map((r) => h('tr', { 'data-testid': 'tr-row', 'data-tool-type': r.toolType }, h('td', { 'data-testid': 'tr-type' }, r.toolType), h('td', { 'data-testid': 'tr-mounted' }, `${r.mountedUsable}/${r.required}`), h('td', { 'data-testid': 'tr-ready' }, r.ready ? 'HAZIR' : 'EKSİK'))))), physBlock, toolInput, h('button', { type: 'button', 'data-testid': 'tr-mount-btn', onClick: handleMount }, 'İş Emri İçin Bağla (TAK)')));
    mount(container, screen);
}
