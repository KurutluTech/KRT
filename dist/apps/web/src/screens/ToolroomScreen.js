// KMI NEXT — Toolroom screen (owner talimatı 2026-10-10, Öncelik 3). Same h()/JSX/
// full-re-render pattern as every other screen. Shows tool inventory with location, wear %,
// and mount/unmount/issue/return/scrap controls.
import { h, Fragment, mount } from '../../../../packages/ui/src/h.js';
import { computeToolWearPercent } from '../../../../packages/domain/src/toolroom.js';
import { errorText as sharedErrorText } from '../errorText.js';
import { DS_CSS } from '../ds.js';
import { KX_CSS, card, chip as kchip, emptyState } from '../kx.js';
import { drawToolistWork } from './toolistWorkPanel.js';
import { toolStockUsage } from '../../../../packages/domain/src/toolStock.js';
import { createToolAnalyticsPanel } from './toolAnalyticsPanel.js';
import { toolWhere, TOOL_LOC_TR } from '../../../../packages/domain/src/toolState.js';
function errorText(err) {
    return sharedErrorText(err);
}
export async function renderToolroomScreen(container, deps, banner) {
    let tools = [];
    let loadError = null;
    try {
        tools = await deps.api.listTools();
    }
    catch (err) {
        loadError = errorText(err);
    }
    let machines = [];
    let people = [];
    try { if (deps.api.machines) machines = await deps.api.machines(); } catch { /* makine listesi yoksa eski sabit hedef kullanılır */ }
    try { if (deps.api.personnel) people = (await deps.api.personnel()).filter((p) => p.active !== false); } catch { /* personel listesi yüklenemezse "Personele Ver" gizlenir */ }
    const machineOf = (id) => machines.find((m) => m.id === id);
    const personOf = (id) => people.find((p) => p.id === id);
    tools = tools.map((t) => ({ ...t, machineCode: t.machineCode ?? machineOf(t.machineId)?.code, personnelName: t.personnelName ?? personOf(t.issuedToPersonnelId)?.name }));
    let events = [];
    let eventsError = null;
    if (deps.api.operatorEvents) {
        try {
            events = await deps.api.operatorEvents();
        }
        catch (err) {
            eventsError = errorText(err);
        }
    }
    let lists = [];
    let listsError = null;
    if (deps.lists) {
        try {
            lists = await deps.lists.load();
        }
        catch (err) {
            listsError = errorText(err);
        }
    }
    const KIND_TR = { CHANGE: 'Değişim', BREAK: 'Kırıldı', WORN: 'Aşındı' };
    const mv = (tool, to, o) => (deps.api.move ? deps.api.move(tool, to, o) : null);
    async function handleMount(tool, machineId, pot) {
        let mounted = false;
        const toolId = tool.id;
        try {
            const mid = machineId || deps.mountTargetMachineId;
            if (!mid)
                throw new Error('Makine seçilmedi: önce "Makine seçin" listesinden makineyi seçin.');
            if (deps.api.move) { await mv(tool, 'MOUNTED', { machineId: mid, pot: pot ? Number(pot) : null }); }
            else {
                await deps.api.mount(toolId, mid);
                mounted = true;
                if (pot) await deps.api.setPot(toolId, Number(pot));
            }
            await renderToolroomScreen(container, deps, { kind: 'info', text: pot ? `Takım makineye bağlandı (pot ${pot}).` : 'Takım makineye bağlandı.' });
        }
        catch (err) {
            await renderToolroomScreen(container, deps, { kind: 'error', text: (mounted ? 'Takım makineye bağlandı, ancak pot kaydedilemedi: ' : '') + errorText(err) });
        }
    }
    async function handleIssue(tool, personnelId) {
        try {
            if (!personnelId) throw new Error('Personel seçilmedi: önce "Personel seçin" listesinden seçin.');
            if (deps.api.move) await mv(tool, 'ISSUED', { personnelId }); else await deps.api.issue(tool.id, personnelId);
            await renderToolroomScreen(container, deps, { kind: 'info', text: `Takım ${personOf(personnelId)?.name ?? 'personele'} verildi.` });
        }
        catch (err) {
            await renderToolroomScreen(container, deps, { kind: 'error', text: errorText(err) });
        }
    }
    async function handleReturn(tool, personnelId, cabinetCode) {
        try {
            if (deps.api.move) await mv(tool, 'CABINET', { personnelId: personnelId || null, cabinetCode: cabinetCode || null, reason: personnelId && personnelId !== tool.issuedToPersonnelId ? 'Başka personel iade etti' : null }); else await deps.api.returnTool(tool.id);
            await renderToolroomScreen(container, deps, { kind: 'info', text: 'Takım dolaba iade alındı.' });
        }
        catch (err) {
            await renderToolroomScreen(container, deps, { kind: 'error', text: errorText(err) });
        }
    }
    async function handlePot(toolId, pot) {
        try {
            await deps.api.setPot(toolId, pot === '' ? null : Number(pot));
            await renderToolroomScreen(container, deps, { kind: 'info', text: pot === '' ? 'Pot bilgisi temizlendi.' : `Pot ${pot} kaydedildi.` });
        }
        catch (err) {
            await renderToolroomScreen(container, deps, { kind: 'error', text: errorText(err) });
        }
    }
    async function handleUnmount(tool, cabinetCode) {
        try {
            if (deps.api.move) await mv(tool, 'CABINET', { cabinetCode: cabinetCode || null }); else await deps.api.unmount(tool.id);
            await renderToolroomScreen(container, deps, { kind: 'info', text: 'Takım makineden çıkarıldı.' });
        }
        catch (err) {
            await renderToolroomScreen(container, deps, { kind: 'error', text: errorText(err) });
        }
    }
    async function handleScrap(tool) {
        try {
            if (deps.api.move) await mv(tool, 'SCRAP', { reason: 'Elle hurdaya ayrıldı' }); else await deps.api.scrap(tool.id, 'Elle hurdaya ayrıldı');
            await renderToolroomScreen(container, deps, { kind: 'info', text: 'Takım hurdaya ayrıldı.' });
        }
        catch (err) {
            await renderToolroomScreen(container, deps, { kind: 'error', text: errorText(err) });
        }
    }
        const wearOf = (t) => computeToolWearPercent(t.lifeMinutesUsed, t.lifeMinutesRated);
    const wearKind = (w) => (w >= 90 ? 'bad' : w >= 70 ? 'warn' : 'ok');
    const cab = tools.filter((t) => t.location === 'CABINET').length;
    const mnt = tools.filter((t) => t.location === 'MOUNTED').length;
    const worn = tools.filter((t) => t.location !== 'SCRAP' && wearOf(t) >= 80).length;
    const tb = (cls, testid, id, label, onClick) => h('button', { type: 'button', class: cls, 'data-testid': testid, 'data-tool-id': id, onClick }, label);
    const STATE_LIST_TR = { DRAFT: ['Taslak', 'info'], IN_REVIEW: ['Onay bekliyor', 'warn'], APPROVED: ['Onaylandı — yürürlükte değil', 'warn'], EFFECTIVE: ['Yürürlükte', 'ok'], SUPERSEDED: ['Eski sürüm', 'off'], REJECTED: ['Reddedildi', 'bad'] };
    const listsSection = () => {
        if (!deps.lists)
            return null;
        const pw = deps.lists.pw;
        const host = h('div', { 'data-testid': 'tr-lists' });
        const q = h('input', { type: 'search', 'data-testid': 'tr-search', placeholder: 'Ara: ürün kodu, doküman no, takım tipi…', 'aria-label': 'Ara' });
        const rowsHost = h('div', { class: 'stack', 'data-testid': 'tr-list-rows' });
        const openWork = async (e, work, btn) => {
            if (work.childElementCount) {
                work.replaceChildren();
                return;
            }
            btn.disabled = true;
            try {
                if (!e.revisionId)
                    throw new Error('Bu takım listesi bir ürün revizyonuna bağlı değil.');
                const ov = await pw.toolistOverview(e.revisionId);
                const d = ov.documents.find((x) => x.docNo === e.docNo) ?? ov.documents[0];
                const v = d?.versions.slice().sort((a, b) => b.versionNo - a.versionNo)[0];
                if (!v)
                    throw new Error('Takım listesi sürümü bulunamadı.');
                const load = async () => drawToolistWork(work, pw, { versionId: v.versionId, fileName: v.fileName, versionState: v.state, showErr: (er) => work.prepend(h('div', { class: 'banner bad', role: 'alert' }, errorText(er))),
                    onChanged: async (m) => { await load(); work.prepend(h('div', { class: 'banner ok', role: 'status', 'data-testid': 'tr-saved' }, m)); } });
                await load();
            }
            catch (er) {
                work.replaceChildren(h('div', { class: 'banner bad', role: 'alert', 'data-testid': 'tr-open-error' }, errorText(er)));
            }
            finally {
                btn.disabled = false;
            }
        };
        const draw = () => {
            const t = q.value.trim().toLocaleLowerCase('tr-TR');
            const shown = lists.filter((e) => !t || [e.docNo, e.title, e.productCode ?? '', e.productName ?? ''].join(' ').toLocaleLowerCase('tr-TR').includes(t));
            rowsHost.replaceChildren(...(shown.length ? shown.map((e) => {
                const st = STATE_LIST_TR[e.state ?? ''] ?? [e.state ?? '—', 'off'];
                const work = h('div', { 'data-testid': 'tr-work' });
                const btn = h('button', { type: 'button', class: 'primary', 'data-testid': 'tr-open', onClick: () => void openWork(e, work, btn) }, 'Takım bilgisini tamamla / düzenle');
                return h('div', { class: 'kx-sub', 'data-testid': 'tr-list', 'data-doc': e.docNo }, h('div', { class: 'row', style: 'justify-content:space-between' }, h('div', {}, h('b', { style: 'color:#fff' }, e.productCode ? `${e.productCode}` : e.title), h('span', { class: 'mut' }, ` ${e.productName ?? ''}${e.revision ? ` · Rev ${e.revision}` : ''} · ${e.docNo}${e.versionNo ? ` v${e.versionNo}` : ''}${e.opLinks.length ? ` · operasyon ${e.opLinks.map((n) => `OP${n}`).join(', ')}` : ''}`)), kchip(st[0], st[1])), h('div', { class: 'row', style: 'margin-top:8px' }, btn, e.productId ? h('a', { class: 'btn ghost', href: `#/urun-calisma?urun=${e.productId}`, 'data-testid': 'tr-open-product' }, 'Ürün çalışma alanı →') : null, h('span', { class: 'mut' }, 'Excel\'den gelen veri hazır okunur; yalnız eksikleri tamamlarsınız.')), work);
            }) : [emptyState(lists.length ? 'Aramaya uyan takım listesi yok' : 'Henüz takım listesi dokümanı yok', lists.length ? 'Aramayı değiştirin.' : 'Takım listesi (Excel) bir ürün revizyonuna yüklenince burada görünür.', 'tr-lists-empty')]));
        };
        q.addEventListener('input', draw);
        host.append(card({ title: 'Ürün takım listeleri', testid: 'tr-card-lists', chip: kchip(`${lists.length} liste`, 'off'),
            actions: [h('a', { class: 'btn ghost sm', href: '#/dokuman-kontrol', 'data-testid': 'tr-to-control' }, 'Teknik onay / yürürlük: Doküman Kontrol →')] }, h('div', { class: 'mut', style: 'margin-bottom:8px' }, 'Günlük iş: eksik takım bilgisini (çap, boy, tutucu, offset) tamamlamak. Teknik onay ve yürürlüğe alma ayrı bir işlemdir ve burada yapılmaz.'), h('div', { class: 'row', style: 'margin-bottom:10px' }, h('div', { class: 'grow' }, q)), listsError ? h('div', { class: 'banner bad', 'data-testid': 'tr-lists-error' }, `Takım listeleri yüklenemedi: ${listsError}`) : null, rowsHost));
        draw();
        return h('div', { class: 'kx', style: 'padding:0;max-width:none' }, h('style', {}, KX_CSS), host);
    };
    const listsNode = listsSection();
    const screen = (h("div", { class: "toolroom-screen kd" },
        h("style", null, DS_CSS + '.kd .trow{display:grid;grid-template-columns:minmax(120px,1fr) minmax(140px,1fr) auto;gap:12px;align-items:center}@media(max-width:700px){.kd .trow{grid-template-columns:1fr}}'),
        h("h1", { "data-testid": "toolroom-heading" }, "Tak\u0131m Odas\u0131"),
        listsNode,
        banner ? (h("div", { class: `banner ${banner.kind}`, "data-testid": "toolroom-banner", "data-kind": banner.kind }, banner.text)) : null,
        loadError ? (h("div", { class: "banner error", "data-testid": "toolroom-load-error" },
            "Y\u00FCklenemedi: ",
            loadError)) : (h(Fragment, null,
            deps.api.createTool ? h("div", { class: "panel", "data-testid": "tool-create" },
                h("h2", null, "Yeni fiziksel takım kaydı (kesici örneği)"),
                h("div", { class: "mut" }, "Her fiziksel kesici ayrı kodla kaydedilir. Aynı kod ikinci kez kaydedilmez. Bu işlem için takım ana kaydı yetkisi gerekir; yetkiniz yoksa sistem reddeder."),
                (() => {
                    const code = h("input", { placeholder: "Takım kodu (örn. T-0042)", "data-testid": "tc-code", maxlength: "60" });
                    const type = h("input", { placeholder: "Takım tipi (örn. Parmak freze Ø10 4 ağız)", "data-testid": "tc-type", maxlength: "120" });
                    const life = h("input", { type: "number", min: "1", step: "1", placeholder: "Nominal ömür (dk)", "data-testid": "tc-life" });
                    const msg = h("div", { class: "mut", "data-testid": "tc-msg", role: "status" });
                    const save = h("button", { type: "button", class: "primary", "data-testid": "tc-save", onClick: async () => {
                        const c = code.value.trim(), ty = type.value.trim(), l = Number(life.value);
                        if (!c || !ty || !(l > 0)) { msg.className = "banner warn"; msg.textContent = "Kod, tip ve nominal ömür (dk) zorunlu."; return; }
                        try { await deps.api.createTool(c, ty, l); await renderToolroomScreen(container, deps, { kind: "info", text: `${c} kaydedildi.` }); }
                        catch (err) { msg.className = "banner error"; msg.textContent = errorText(err); }
                    } }, "Takımı kaydet");
                    return h("div", { style: "display:flex;gap:8px;flex-wrap:wrap;align-items:center" }, code, type, life, save, msg);
                })()) : null,
            tools.length ? h("div", { class: "panel", "data-testid": "tool-stock" },
                h("h2", null, "Stok ve kullanım özeti (takım tipine göre)"),
                h("div", { class: "mut" }, "STOK = kaç adet nerede; KULLANIM = ömürden harcanan dakika. İkisi ayrı hesaplanır. Ömrü tanımsız takımın kalan süresi hesaplanmaz."),
                toolStockUsage(tools).map((r) => h("div", { class: "item", "data-testid": "stock-row", "data-type": r.toolType },
                    h("b", null, r.toolType), ` — stokta ${r.inStock} (dolapta ${r.cabinet} · makinede ${r.mounted} · personelde ${r.issued})${r.scrap ? ` · hurda ${r.scrap}` : ''} · kullanım ${Math.round(r.usedMin)} / ${Math.round(r.ratedMin)} dk${r.ratedMin ? ` (kalan ${Math.round(r.remainingMin)})` : ''}${r.exhausted ? ` · ömrü dolan ${r.exhausted}` : ''}${r.undefinedLife ? ` · ömrü tanımsız ${r.undefinedLife}` : ''}`))) : null,
            h("div", { class: "panel", "data-testid": "tools-table" },
                h("h2", null, "Fiziksel tak\u0131m envanteri (dolap \u00B7 makine)"),
                h("div", { "data-testid": "tools-tbody" },
                    tools.length === 0 ? h("div", { class: "empty" }, "Kay\u0131tl\u0131 fiziksel tak\u0131m yok. \u00DCr\u00FCn tak\u0131m listesindeki tan\u0131mlar yukar\u0131dad\u0131r; fiziksel tak\u0131m sto\u011Fu ayr\u0131 tutulur.") : null,
                    tools.map((t) => {
                        const tw = toolWhere(t); const loc = [tw.label, tw.tone];
                        const w = wearOf(t);
                        return (h("div", { class: "item trow", "data-testid": "tool-row", "data-tool-id": t.id },
                            h("div", null,
                                h("b", { "data-testid": "tool-code" }, t.code),
                                h("div", { style: "margin-top:6px" },
                                    h("span", { class: `pill ${loc[1]}`, "data-testid": "tool-location", "data-code": t.location }, loc[0]),
                                    h("span", { class: "mut", "data-testid": "tool-where" }, ` ${tw.where}`))),
                            h("div", { style: "display:flex;gap:8px;flex-wrap:wrap" },
                                t.location === 'CABINET' ? (() => {
                                    const ms = h("select", { "data-testid": "mount-machine", "aria-label": "Makine seçin" }, h("option", { value: "" }, "Makine seçin"), ...machines.map((m) => h("option", { value: m.id }, m.code)));
                                    const pt = h("input", { type: "number", min: "1", max: "999", step: "1", placeholder: "Pot (isteğe bağlı)", "data-testid": "mount-pot", style: "width:130px" });
                                    return h(Fragment, null, ms, pt, tb('primary', 'mount-btn', t.id, 'Makineye Bağla', () => handleMount(t, ms.value, pt.value.trim())));
                                })() : null,
                                t.location === 'CABINET' && people.length && (deps.api.issue || deps.api.move) ? (() => {
                                    const ps = h("select", { "data-testid": "issue-person", "aria-label": "Personel seçin" }, h("option", { value: "" }, "Personel seçin"), ...people.map((p) => h("option", { value: p.id }, p.name)));
                                    return h(Fragment, null, ps, tb('', 'issue-btn', t.id, 'Personele Ver', () => handleIssue(t, ps.value)));
                                })() : null,
                                t.location === 'ISSUED' ? (() => {
                                    const rp = h("select", { "data-testid": "return-person", "aria-label": "İade eden" }, h("option", { value: "" }, `İade eden: ${tw.where}`), ...people.filter((p) => p.id !== t.issuedToPersonnelId).map((p) => h("option", { value: p.id }, `Başkası: ${p.name}`)));
                                    const cb = h("input", { placeholder: "Dolap kodu (isteğe bağlı)", maxlength: "40", "data-testid": "return-cabinet", style: "width:150px" });
                                    return h(Fragment, null, rp, cb, tb('primary', 'return-btn', t.id, 'Dolaba İade Al', () => handleReturn(t, rp.value, cb.value.trim())));
                                })() : null,
                                t.location === 'MOUNTED' && deps.api.setPot ? (() => {
                                    const pt = h("input", { type: "number", min: "1", max: "999", step: "1", placeholder: "Pot", value: t.magazinePot ? String(t.magazinePot) : "", "data-testid": "pot-input", style: "width:90px" });
                                    return h(Fragment, null, pt, tb('', 'pot-btn', t.id, 'Pot Kaydet', () => handlePot(t.id, pt.value.trim())));
                                })() : null,
                                t.location === 'MOUNTED' ? tb('warnb', 'unmount-btn', t.id, 'Makineden Çıkar', () => handleUnmount(t, '')) : null,
                                t.location !== 'SCRAP' ? tb('danger', 'scrap-btn', t.id, 'Hurdaya Ayır', () => handleScrap(t)) : null)));
                    }))))),
        deps.api.analytics ? createToolAnalyticsPanel(deps.api) : null,
        deps.api.operatorEvents ? (h("div", { class: "panel", "data-testid": "operator-events" },
            h("h2", null, "Operat\u00F6r tak\u0131m bildirimleri (son 7 g\u00FCn)"),
            eventsError ? h("div", { class: "banner error", "data-testid": "operator-events-error" }, eventsError) : null,
            !eventsError && events.length === 0 ? h("div", { class: "empty", "data-testid": "operator-events-empty" }, "Bildirim yok.") : null,
            events.map((e) => (h("div", { class: "item", "data-testid": "operator-event", "data-kind": e.kind }, `${new Date(e.at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })} · ${e.machineCode} · ${e.toolCode}${e.toolKnown ? '' : ' (kayıtlı değil)'} · ${KIND_TR[e.kind]} · ${e.operatorName}${e.note ? ` — ${e.note}` : ''}`))))) : null));
    mount(container, screen);
}
