// KMI-018/019/022 — CAM Hazırlık Kokpiti: program kuyruğu + hazırlık gecikmesi riski (018), NC program uygunluğu / kimlik / QR (019), eksik takım ve takımhane görevi (022).
// Yalnız OKUR. Üretim başlatma kapıları sunucudadır (operation_start_refusal); bu ekran aynı kapıları görünür kılar, yeni karar vermez.
import { h, mount } from '../../../../packages/ui/src/h.js';
import qrcode from '../vendor/qrcode-generator.js';
import { buildCamQueue, programCompliance, CAM_STATE_TR } from '../../../../packages/domain/src/camPrep.js';
import { errorText } from '../errorText.js';
const todayIso = () => new Date().toISOString().slice(0, 10);
const CHIP = { OK: 'chip', NORMAL: 'chip', UNKNOWN: 'chip warn', HIGH: 'chip warn', LATE: 'chip bad' };
function qrNode(text) {
    try { const q = qrcode(0, 'M'); q.addData(text); q.make(); const wrap = h('span', { 'data-testid': 'cam-qr', title: text }); wrap.innerHTML = q.createSvgTag({ cellSize: 2, margin: 2, scalable: true }); wrap.style.cssText = 'display:inline-block;width:72px;height:72px'; return wrap; }
    catch { return h('span', { class: 'mut' }, '(QR üretilemedi)'); }
}
export async function renderCamCockpitScreen(container, api, today = todayIso()) {
    mount(container, h('div', { class: 'card' }, 'Yükleniyor…'));
    let f;
    try { f = await api.facts(); } catch (e) { mount(container, h('div', { class: 'banner bad', 'data-testid': 'cam-error' }, errorText(e))); return; }
    const mach = new Map((f.machines ?? []).map((m) => [m.id, m.code ?? m.name]));
    const queue = buildCamQueue({ today, wos: f.wos, ops: f.ops, programs: f.programs, programTools: f.programTools, tools: f.tools });
    const comp = programCompliance({ programs: f.programs, ops: f.ops, wos: f.wos });
    const cnt = (s) => queue.filter((x) => x.state === s).length;
    const bad = queue.filter((x) => x.state !== 'READY');
    const row = (x) => h('div', { class: 'card', 'data-testid': 'cam-row', 'data-state': x.state, style: 'margin:6px 0;padding:8px' },
        h('span', { class: x.state === 'READY' ? 'chip' : 'chip bad' }, x.label), ' ', h('span', { class: CHIP[x.risk.level] }, x.risk.text),
        h('div', { class: 'mut' }, `İş emri ${String(x.woId).slice(0, 8)} · OP${x.opNo} · plan ${x.plannedDate ?? '—'} · makine ${x.machineId ? (mach.get(x.machineId) ?? String(x.machineId).slice(0, 8)) : 'atanmadı'}${x.identity ? ' · ' + x.identity : ''}`),
        x.fix ? h('div', { class: 'mut' }, `Çözüm: ${x.fix}`) : null,
        x.missingTools.length ? h('div', { class: 'mut', 'data-testid': 'cam-missing-tools' }, `Eksik takım: ${x.missingTools.map((t) => `${t.toolType} ×${t.lack}`).join(', ')}`) : null,
        h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;margin-top:4px' },
            h('a', { href: `#/is-emirleri?wo=${x.woId}`, class: 'woc-link' }, 'İş emrini aç →'),
            x.state !== 'READY' ? h('a', { href: `#/gorevler?kaynak=WORK_ORDER&id=${x.woId}`, class: 'woc-link', 'data-testid': 'cam-assign' }, x.state === 'TOOLS_MISSING' ? 'Takım hazırlık görevi ata →' : 'CAM görevi ata →') : null,
            x.state === 'TOOLS_MISSING' ? h('a', { href: `#/takim-hazirlik?is=${x.woId}${x.machineId ? '&makine=' + x.machineId : ''}`, class: 'woc-link' }, 'Takım hazırlığına git →') : null));
    const cRow = (c) => h('div', { class: 'card', 'data-testid': 'cam-prog', 'data-ok': String(c.ok), style: 'margin:6px 0;padding:8px;display:flex;gap:12px;align-items:center;flex-wrap:wrap' }, qrNode(c.identity),
        h('div', {}, h('b', {}, `${c.programNo} ${c.rev}`), ' ', h('span', { class: c.ok ? 'chip' : 'chip bad' }, c.ok ? 'UYGUN' : 'UYGUN DEĞİL'), h('div', { class: 'mut' }, `${c.status} · ${c.identity} · kullanan operasyon: ${c.usedBy}`), c.issues.length ? h('div', { class: 'mut' }, `Sorun: ${c.issues.join('; ')}`) : null));
    mount(container, h('div', { class: 'card', 'data-testid': 'cam-root' }, h('h1', {}, 'CAM Hazırlık Kokpiti'),
        ...(f.unreadable.length ? [h('div', { class: 'banner warn' }, `Okunamayan kaynak: ${[...new Set(f.unreadable)].join(', ')} — sonuçlar eksik veriyle verildi.`)] : []),
        h('div', { class: 'mut', 'data-testid': 'cam-counts' }, `Bekleyen operasyon: ${queue.length} · hazır: ${cnt('READY')} · ` + Object.keys(CAM_STATE_TR).filter((s) => s !== 'READY' && cnt(s)).map((s) => `${CAM_STATE_TR[s].toLocaleLowerCase('tr')}: ${cnt(s)}`).join(' · ')),
        h('h2', {}, 'Program kuyruğu ve hazırlık riski'), ...(bad.length ? bad.slice(0, 80).map(row) : [h('div', { class: 'mut' }, queue.length ? 'Hazır olmayan operasyon yok.' : 'Bekleyen CAM operasyonu yok.')]),
        h('h2', {}, 'NC program uygunluğu (sürüm · checksum · revizyon)'), ...comp.slice(0, 80).map(cRow), comp.length ? null : h('div', { class: 'mut' }, 'CAM programı kaydı yok.'),
        h('div', { class: 'mut', style: 'margin-top:8px' }, 'Bu ekran yalnız okur. Program yayını, takım bağlama ve görev atama ilgili ekranlardan, yetkiye göre yapılır; üretim başlatma kapıları sunucudadır.')));
}
