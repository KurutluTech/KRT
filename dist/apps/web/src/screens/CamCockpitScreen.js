// KMI-018/019/022 — CAM Hazırlık Kokpiti: program kuyruğu + hazırlık gecikmesi riski (018), NC program uygunluğu / kimlik / QR (019), eksik takım ve takımhane görevi (022).
// Yalnız OKUR. Üretim başlatma kapıları sunucudadır (operation_start_refusal); bu ekran aynı kapıları görünür kılar, yeni karar vermez.
import { h, mount } from '../../../../packages/ui/src/h.js';
import qrcode from '../vendor/qrcode-generator.js';
import { buildCamQueue, programCompliance, CAM_STATE_TR, programToolList, searchProgramTools } from '../../../../packages/domain/src/camPrep.js';
import { physicalPrep, PREP_STATE_TR } from '../../../../packages/domain/src/toolPrep.js';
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
    let people = [], links = [], prepByOp = new Map();
    try { people = (await api.people?.()) ?? []; } catch { people = []; }
    try { links = (await api.taskLinks?.()) ?? []; } catch { links = []; }
    try { for (const x of (f.ops ?? []).filter((o) => o.camProgramId && o.opKind !== 'CUT_PREP').slice(0, 150)) { try { prepByOp.set(`${x.workOrderId}:${x.opNo}`, (await api.toolPrep?.(x.workOrderId, x.opNo)) ?? []); } catch { /* okunamadı: hazır gösterilmez */ } } } catch { /* yok */ }
    const KIND_TR = { NC_REVIEW: 'NC program incelemesi', PROGRAM_PREP: 'Program hazırlığı', TOOL_PREP: 'Takım hazırlığı', SETUP_PREP: 'Setup hazırlığı' };
    const redraw = () => renderCamCockpitScreen(container, api, today);
    const taskForm = (x) => {
        const kind = h('select', { 'data-testid': 'cam-task-kind' }, ...Object.entries(KIND_TR).map(([k, v]) => h('option', { value: k }, v)));
        const who = h('select', { 'data-testid': 'cam-task-who' }, h('option', { value: '' }, 'CAM rolü (kişi seçilmedi)'), ...people.map((p) => h('option', { value: p.userId }, p.name)));
        const due = h('input', { type: 'date', 'data-testid': 'cam-task-due' }), note = h('input', { placeholder: 'Not', 'data-testid': 'cam-task-note' }), msg = h('span', { class: 'mut' });
        const open = links.filter((l) => l.camProgramId === x.programId && (l.workOrderId ?? null) === x.woId);
        return h('details', { style: 'margin-top:4px' }, h('summary', {}, `Programa özel görev ata${open.length ? ` (${open.length} kayıtlı)` : ''}`),
            ...open.map((l) => h('div', { class: 'mut' }, `• ${KIND_TR[l.kind] ?? l.kind} · OP${l.opNo ?? '—'} · NC ${l.ncSha256 ? String(l.ncSha256).slice(0, 8) : '—'}`)),
            h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, kind, who, due, note, h('button', { type: 'button', 'data-testid': 'cam-task-go', onClick: async () => { try { msg.textContent = 'Kaydediliyor…'; await api.assignTask({ programId: x.programId, kind: kind.value, assignee: who.value, woId: x.woId, due: due.value ? `${due.value}T17:00:00+03:00` : null, note: note.value, requestId: `cam-${x.programId}-${kind.value}-${x.woId}-${Date.now()}` }); await redraw(); } catch (e) { msg.className = 'banner bad'; msg.textContent = errorText(e); } } }, 'Görevi ata'), msg));
    };
    const mach = new Map((f.machines ?? []).map((m) => [m.id, m.code ?? m.name]));
    const queue = buildCamQueue({ today, wos: f.wos, ops: f.ops, programs: f.programs, programTools: f.programTools, tools: f.tools });
    const comp = programCompliance({ programs: f.programs, ops: f.ops, wos: f.wos });
    const cnt = (s) => queue.filter((x) => x.state === s).length;
    const bad = queue.filter((x) => x.state !== 'READY');
    const row = (x) => h('div', { class: 'card', 'data-testid': 'cam-row', 'data-state': x.state, style: 'margin:6px 0;padding:8px' },
        h('span', { class: x.state === 'READY' ? 'chip' : 'chip bad' }, x.label), ' ', h('span', { class: CHIP[x.risk.level] }, x.risk.text),
        h('div', { class: 'mut' }, `İş emri ${String(x.woId).slice(0, 8)} · OP${x.opNo} · plan ${x.plannedDate ?? '—'} · makine ${x.machineId ? (mach.get(x.machineId) ?? String(x.machineId).slice(0, 8)) : 'atanmadı'}${x.identity ? ' · ' + x.identity : ''}`),
        x.fix ? h('div', { class: 'mut' }, `Çözüm: ${x.fix}`) : null,
        (() => { const rows = prepByOp.get(`${x.woId}:${x.opNo}`); if (rows === undefined) return null; const pp = physicalPrep(rows); return h('div', { class: pp.ready ? 'mut' : 'mut', 'data-testid': 'cam-physical-prep', 'data-ready': String(pp.ready) }, `Fiziksel takım hazırlığı (montaj + preset): ${pp.text}. CAM takım ihtiyacı ayrı, fiziksel hazırlık ayrıdır.`); })(),
        x.missingTools.length ? h('div', { class: 'mut', 'data-testid': 'cam-missing-tools' }, `Eksik takım: ${x.missingTools.map((t) => `${t.toolType} ×${t.lack}`).join(', ')}`) : null,
        h('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;margin-top:4px' },
            h('a', { href: `#/is-emirleri?wo=${x.woId}`, class: 'woc-link' }, 'İş emrini aç →'),
            x.state !== 'READY' ? h('a', { href: `#/gorevler?kaynak=WORK_ORDER&id=${x.woId}`, class: 'woc-link', 'data-testid': 'cam-assign' }, x.state === 'TOOLS_MISSING' ? 'Takım hazırlık görevi ata →' : 'CAM görevi ata →') : null,
            x.programId ? null : null,
            x.state === 'TOOLS_MISSING' ? h('a', { href: `#/takim-hazirlik?is=${x.woId}${x.machineId ? '&makine=' + x.machineId : ''}`, class: 'woc-link' }, 'Takım hazırlığına git →') : null,
            h('a', { href: '#/takimhane-montaj', class: 'woc-link' }, 'Holder / montaj / preset →')),
        x.programId && api.assignTask ? taskForm(x) : null);
    const toolsOf = (pid) => programToolList(pid, f.programTools ?? []);
    const toolTable = (tools, tid) => tools.length ? h('table', { 'data-testid': tid, style: 'margin-top:4px' }, h('tr', {}, h('th', {}, 'Takım türü'), h('th', {}, 'Adet')), ...tools.map((t) => h('tr', { 'data-testid': 'cam-tool-line', 'data-match': String(!!t.match), style: t.match ? 'font-weight:700;background:rgba(250,204,21,.18)' : '' }, h('td', {}, t.toolType), h('td', {}, String(t.qty))))) : h('div', { class: 'mut', 'data-testid': tid + '-empty' }, 'Bu programa bağlı takım listesi yok.');
    const cRow = (c) => { const tl = toolsOf(c.id); return h('div', { class: 'card', 'data-testid': 'cam-prog', 'data-ok': String(c.ok), style: 'margin:6px 0;padding:8px;display:flex;gap:12px;align-items:center;flex-wrap:wrap' }, qrNode(c.identity),
        h('div', {}, h('b', {}, `${c.programNo} ${c.rev}`), ' ', h('span', { class: c.ok ? 'chip' : 'chip bad' }, c.ok ? 'UYGUN' : 'UYGUN DEĞİL'), h('div', { class: 'mut' }, `${c.status} · ${c.identity} · kullanan operasyon: ${c.usedBy}`), c.issues.length ? h('div', { class: 'mut' }, `Sorun: ${c.issues.join('; ')}`) : null,
            h('details', { 'data-testid': 'cam-prog-tools' }, h('summary', {}, `Takım listesi (${tl.length} tür)`), toolTable(tl, 'cam-prog-tool-table')))); };
    // 022.01 — takım listesinde arama: program numarası ya da takım türü (ör. "matkap 8", "T12", "freze"). Liste programa bağlı kalır.
    const sResults = h('div', { 'data-testid': 'cam-tool-search-results' });
    const sInput = h('input', { type: 'search', placeholder: 'Takım türü ya da program no ara (ör. matkap 8)', 'data-testid': 'cam-tool-search', style: 'min-width:280px' });
    const runSearch = () => {
        const q = sInput.value;
        if (!q.trim()) { mount(sResults, h('div', { class: 'mut' }, 'Aramak için yazın; sonuçta takımı kullanan programlar ve her programın tam takım listesi görünür.')); return; }
        const r = searchProgramTools({ programs: f.programs ?? [], programTools: f.programTools ?? [] }, q);
        mount(sResults, r.length ? h('div', {}, h('div', { class: 'mut', 'data-testid': 'cam-tool-search-count' }, `${r.length} program bulundu`), ...r.slice(0, 60).map((x) => h('div', { class: 'card', 'data-testid': 'cam-tool-hit', 'data-program': x.programId, style: 'margin:6px 0;padding:8px' }, h('b', {}, `${x.programNo} ${x.rev}`), ' ', h('span', { class: 'chip' }, x.status), x.hits ? h('span', { class: 'mut' }, ` · eşleşen takım: ${x.hits}`) : h('span', { class: 'mut' }, ' · program numarası eşleşti'), toolTable(x.tools, 'cam-tool-hit-table'))))
            : h('div', { class: 'mut', 'data-testid': 'cam-tool-search-none' }, 'Eşleşen program ya da takım bulunamadı.'));
    };
    sInput.addEventListener('input', runSearch);
    runSearch();
    mount(container, h('div', { class: 'card', 'data-testid': 'cam-root' }, h('h1', {}, 'CAM Hazırlık Kokpiti'),
        ...(f.unreadable.length ? [h('div', { class: 'banner warn' }, `Okunamayan kaynak: ${[...new Set(f.unreadable)].join(', ')} — sonuçlar eksik veriyle verildi.`)] : []),
        h('div', { class: 'mut', 'data-testid': 'cam-counts' }, `Bekleyen operasyon: ${queue.length} · hazır: ${cnt('READY')} · ` + Object.keys(CAM_STATE_TR).filter((s) => s !== 'READY' && cnt(s)).map((s) => `${CAM_STATE_TR[s].toLocaleLowerCase('tr')}: ${cnt(s)}`).join(' · ')),
        h('h2', {}, 'Program kuyruğu ve hazırlık riski'), ...(bad.length ? bad.slice(0, 80).map(row) : [h('div', { class: 'mut' }, queue.length ? 'Hazır olmayan operasyon yok.' : 'Bekleyen CAM operasyonu yok.')]),
        h('h2', {}, 'Takım listesinde ara'), h('div', { class: 'row' }, sInput), sResults,
        h('h2', {}, 'NC program uygunluğu (sürüm · checksum · revizyon)'), ...comp.slice(0, 80).map(cRow), comp.length ? null : h('div', { class: 'mut' }, 'CAM programı kaydı yok.'),
        h('div', { class: 'mut', style: 'margin-top:8px' }, 'Bu ekran yalnız okur. Program yayını, takım bağlama ve görev atama ilgili ekranlardan, yetkiye göre yapılır; üretim başlatma kapıları sunucudadır.')));
}
