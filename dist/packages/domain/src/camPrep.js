// KMI-018/019/022 — CAM hazırlık kokpiti: program kuyruğu, NC program uygunluğu (sürüm, checksum, revizyon), takım hazırlığı. SAF fonksiyon, I/O yok.
// İlke: kapılar sunucuda uygulanır (operation_start_refusal); bu modül aynı kapıları OKUNUR özet olarak gösterir, yeni karar üretmez. Eksik veri adıyla söylenir.
import { camRevText } from './camRevision.js';
export const CAM_STATE_TR = { READY: 'HAZIR', NO_PROGRAM: 'PROGRAM YOK', PROGRAM_UNREADABLE: 'PROGRAM OKUNAMADI', NOT_RELEASED: 'YAYINLANMAMIŞ', WRONG_REVISION: 'YANLIŞ REVİZYON', NO_CHECKSUM: 'CHECKSUM YOK', NO_TOOLLIST: 'TAKIM LİSTESİ YOK', TOOLS_MISSING: 'TAKIM EKSİK', MACHINE_UNKNOWN: 'MAKİNE BELİRSİZ' };
export const CAM_FIX = {
    NO_PROGRAM: 'CAM → operasyona yayınlanmış CAM programı bağlanmalı (İş emri ekranı → CAM programı).',
    PROGRAM_UNREADABLE: 'Program kaydı okunamadı (yetki ya da silinmiş); CAM sorumlusu kontrol etmeli.',
    NOT_RELEASED: 'CAM sorumlusu programı kontrol edip yetkili yayınla (RELEASED) durumuna almalı.',
    WRONG_REVISION: 'Program, iş emrinin ürün revizyonuna ait değil; doğru revizyonun programı bağlanmalı. Üretim başlatma sunucuda engellenir.',
    NO_CHECKSUM: 'NC dosyası KMI’ye yüklenmemiş ya da SHA-256 kaydı yok; Doküman Kontrol’den NC sürümü yüklenmeli.',
    NO_TOOLLIST: 'Programın takım listesi yok; CAM çıktısından takım listesi eklenmeli (Takım listesi paneli).',
    TOOLS_MISSING: 'Takımhane: eksik takımlar makineye bağlanmalı (Takımhane → takım hazırlığı).',
    MACHINE_UNKNOWN: 'Makine atanmadığı için takım hazırlığı doğrulanamaz; İş emri ekranından makine atanmalı.',
};
const OPEN_WO = ['COMPLETED', 'CANCELLED'];
const OPEN_OP = ['DONE', 'COMPLETED', 'CANCELLED'];
const iso = /^\d{4}-\d{2}-\d{2}$/;
const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
export const programIdentity = (p) => (p ? `PRG:${p.programNo}:${camRevText(p.revision) || '—'}:${p.ncSha256 ? String(p.ncSha256).slice(0, 8) : 'SHA-YOK'}` : null);
/** Makinede bağlı, ömrü bitmemiş takım sayısı (tür bazında). */
export function mountedByType(tools = [], machineId) {
    const m = new Map();
    for (const t of tools) if (t.location === 'MOUNTED' && t.machineId === machineId && Number(t.lifeMinutesUsed) < Number(t.lifeMinutesRated)) m.set(t.toolType, (m.get(t.toolType) ?? 0) + 1);
    return m;
}
export function evaluateOp({ wo, op, program, programTools = [], tools = [] }) {
    const missing = [];
    const machineId = op.machineId ?? op.plannedMachineId ?? wo.machineId ?? null;
    let state = 'READY';
    const set = (s) => { if (state === 'READY') state = s; };
    if (!op.camProgramId) set('NO_PROGRAM');
    else if (!program) set('PROGRAM_UNREADABLE');
    else {
        if (program.status !== 'RELEASED') set('NOT_RELEASED');
        if (program.productRevisionId && wo.productRevisionId && program.productRevisionId !== wo.productRevisionId) set('WRONG_REVISION');
        if (!program.ncSha256) set('NO_CHECKSUM');
        const need = programTools.filter((x) => x.camProgramId === program.id);
        if (!need.length) set('NO_TOOLLIST');
        else if (!machineId) set('MACHINE_UNKNOWN');
        else {
            const have = mountedByType(tools, machineId);
            for (const n of need) { const lack = Number(n.qty) - (have.get(n.toolType) ?? 0); if (lack > 0) missing.push({ toolType: n.toolType, lack }); }
            if (missing.length) set('TOOLS_MISSING');
        }
    }
    return { state, label: CAM_STATE_TR[state], fix: CAM_FIX[state] ?? null, missingTools: missing, machineId, programId: program?.id ?? null, identity: programIdentity(program) };
}
/** 018.04 hazırlık gecikmesi riski: plan tarihine kalan gün; HAZIR değilse risk. Plan tarihi yoksa "plan tarihi yok" (uydurma yok). */
export function prepRisk(state, plannedDate, today) {
    if (state === 'READY') return { level: 'OK', text: 'Hazır' };
    if (!plannedDate || !iso.test(plannedDate)) return { level: 'UNKNOWN', text: 'Plan tarihi yok — gecikme riski hesaplanamıyor' };
    const d = days(today, plannedDate);
    return d < 0 ? { level: 'LATE', text: `Plan tarihi ${-d} gün geçti, hazırlık tamam değil` } : d <= 2 ? { level: 'HIGH', text: `Plan tarihine ${d} gün var, hazırlık tamam değil` } : { level: 'NORMAL', text: `Plan tarihine ${d} gün var` };
}
const RISK_RANK = { LATE: 0, HIGH: 1, UNKNOWN: 2, NORMAL: 3, OK: 4 };
/** 018.01 program kuyruğu: açık iş emirlerinin bekleyen (bitmemiş) operasyonları. CUT/PREP operasyonları CAM programı gerektirmez, listeye girmez. */
export function buildCamQueue({ today, wos = [], ops = [], programs = [], programTools = [], tools = [] }) {
    const pm = new Map(programs.map((p) => [p.id, p]));
    const rows = [];
    for (const wo of wos.filter((w) => !OPEN_WO.includes(w.status))) {
        for (const op of ops.filter((o) => o.workOrderId === wo.id && !OPEN_OP.includes(o.status) && o.opKind !== 'CUT_PREP')) {
            const e = evaluateOp({ wo, op, program: pm.get(op.camProgramId), programTools, tools });
            rows.push({ woId: wo.id, opId: op.id, opNo: op.opNo, plannedDate: wo.plannedDate ?? null, ...e, risk: prepRisk(e.state, wo.plannedDate, today) });
        }
    }
    return rows.sort((a, b) => RISK_RANK[a.risk.level] - RISK_RANK[b.risk.level] || String(a.plannedDate ?? '9999').localeCompare(String(b.plannedDate ?? '9999')) || a.opNo - b.opNo);
}
/** 019: program uygunluğu özeti (sürüm/checksum/revizyon) ve dağıtım (hangi iş emri operasyonları bu programı kullanıyor). */
export function programCompliance({ programs = [], ops = [], wos = [] }) {
    const wm = new Map(wos.map((w) => [w.id, w]));
    return programs.map((p) => {
        const used = ops.filter((o) => o.camProgramId === p.id && !OPEN_OP.includes(o.status));
        const wrong = used.filter((o) => { const w = wm.get(o.workOrderId); return w && p.productRevisionId && w.productRevisionId && w.productRevisionId !== p.productRevisionId; });
        const issues = [p.status !== 'RELEASED' ? 'yayınlanmamış' : null, !p.ncSha256 ? 'checksum yok' : null, wrong.length ? `${wrong.length} operasyonda yanlış revizyon` : null].filter(Boolean);
        return { id: p.id, programNo: p.programNo, rev: camRevText(p.revision), status: p.status, identity: programIdentity(p), sha: p.ncSha256 ?? null, usedBy: used.length, wrongRevision: wrong.length, ok: issues.length === 0, issues };
    });
}
// 022.01 (r39, Ender Bey kararı K3: "programa bağlı kalsın ve aranabilsin") — takım listesi programın altında kalır; arama yalnız süzer, yeni kayıt üretmez.
const trNorm = (s) => String(s ?? '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
export function programToolList(programId, programTools = []) {
    const m = new Map();
    for (const t of programTools) {
        if (t.camProgramId !== programId) continue;
        const k = String(t.toolType ?? '').trim() || '(türü yazılmamış)';
        m.set(k, (m.get(k) ?? 0) + (Number(t.qty) || 0));
    }
    return [...m.entries()].map(([toolType, qty]) => ({ toolType, qty })).sort((a, b) => a.toolType.localeCompare(b.toolType, 'tr'));
}
export function searchProgramTools({ programs = [], programTools = [] }, q) {
    const nq = trNorm(q);
    const terms = nq ? nq.split(' ') : [];
    const out = [];
    for (const p of programs) {
        const tools = programToolList(p.id, programTools);
        const hay = (t) => trNorm(t.toolType);
        const progHit = terms.length > 0 && terms.every((w) => trNorm(p.programNo).includes(w));
        const marked = tools.map((t) => ({ ...t, match: terms.length > 0 && terms.every((w) => hay(t).includes(w)) }));
        if (terms.length && !progHit && !marked.some((t) => t.match)) continue;
        out.push({ programId: p.id, programNo: p.programNo, rev: camRevText(p.revision), status: p.status, tools: marked, hits: marked.filter((t) => t.match).length });
    }
    return out.sort((a, b) => (b.hits - a.hits) || String(a.programNo).localeCompare(String(b.programNo), 'tr'));
}
