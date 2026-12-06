// KMI-020/021 — Fikstür ve Aparat Yönetimi + Setup ve İş Talimatı. Karar ve yetki sunucudadır; ekran RPC çağırır ve sunucu hata metnini gösterir.
import { h, mount } from '../../../../packages/ui/src/h.js';
import qrcode from '../vendor/qrcode-generator.js';
import { FX_STATE_TR, MAINT_TR, KIND_TR, fixtureQr, fixtureWarnings, setupCompleteness, setupSheetPrintModel } from '../../../../packages/domain/src/fixtureSetup.js';
import { errorText } from '../errorText.js';
const todayIso = () => new Date().toISOString().slice(0, 10);
const qr = (text) => { const s = h('span', { 'data-testid': 'fx-qr', title: text, style: 'display:inline-block;width:64px;height:64px' }); try { const q = qrcode(0, 'M'); q.addData(text); q.make(); s.innerHTML = q.createSvgTag({ cellSize: 2, margin: 2, scalable: true }); } catch { s.textContent = '(QR yok)'; } return s; };
const settle = async (fn, d) => { try { return await fn(); } catch { return d; } };
export async function renderFixtureSetupScreen(container, api, today = todayIso()) {
    mount(container, h('div', { class: 'card' }, 'Yükleniyor…'));
    const unreadable = [];
    const get = async (name, fn, d) => { try { return await fn(); } catch { unreadable.push(name); return d; } };
    const to = (() => { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); })();
    const [fx, res, sheets, revs, prods, machs, routing, docs, dvers] = await Promise.all([get('fixture_availability', () => api.availability(today, to), []), get('fixture_reservations', () => api.reservations(), []), get('setup_sheets', () => api.sheets(), []), get('product_revisions', () => api.revisions(), []), get('products', () => api.products(), []), get('machines', () => api.machines(), []), get('routing_operations', () => api.routingSetup(), []), get('documents', () => api.documents?.() ?? [], []), get('document_versions', () => api.docVersions?.() ?? [], [])]);
    const docBy = new Map(docs.map((d) => [d.id, d])), latestVer = new Map(); for (const v of dvers) if (!latestVer.has(v.documentId)) latestVer.set(v.documentId, v);
    const fxName = new Map(fx.map((x) => [x.id, x])), mName = new Map(machs.map((m) => [m.id, m])), pName = new Map(prods.map((p) => [p.id, p]));
    const revProduct = new Map(revs.map((r) => [r.id, pName.get(r.productId)]));
    const redraw = () => renderFixtureSetupScreen(container, api, today);
    const msg = h('div', { class: 'mut', 'data-testid': 'fx-msg' });
    const run = (fn) => async () => { try { msg.className = 'mut'; msg.textContent = 'Kaydediliyor…'; await fn(); await redraw(); } catch (e) { msg.className = 'banner bad'; msg.textContent = errorText(e); } };
    const inp = (ph, tid, extra = {}) => h('input', { placeholder: ph, 'data-testid': tid, ...extra });
    // — Fikstür envanteri (021) —
    const nCode = inp('Kod (FX-001)', 'fx-new-code'), nName = inp('Ad', 'fx-new-name'), nLoc = inp('Konum', 'fx-new-loc'), nInt = inp('Bakım aralığı (gün)', 'fx-new-int', { type: 'number' });
    const nKind = h('select', { 'data-testid': 'fx-new-kind' }, ...Object.entries(KIND_TR).map(([k, v]) => h('option', { value: k }, v)));
    const EV_TR = { CREATED: 'Kayıt açıldı', RESERVED: 'Rezerve edildi', RELEASED: 'Rezervasyon bırakıldı', MAINT_REQUEST: 'Bakım talebi', MAINT_DONE: 'Bakım tamam', MAINT_RETIRE: 'Emekliye ayrıldı' };
    const history = (f) => { const box = h('div', { class: 'mut', 'data-testid': 'fx-history' }); let loaded = false; const d = h('details', { style: 'margin-top:4px' }, h('summary', {}, 'Geçmiş (rezervasyon · bakım)'), box); d.addEventListener('toggle', async () => { if (!d.open || loaded) return; loaded = true; box.textContent = 'Yükleniyor…'; try { const ev = await api.events(f.id); box.replaceChildren(...(ev.length ? ev.map((e) => h('div', {}, `${String(e.at).slice(0, 16).replace('T', ' ')} · ${EV_TR[e.event] ?? e.event}${e.reason ? ' · ' + e.reason : ''}`)) : [h('div', {}, 'Kayıt yok.')])); } catch (e) { box.textContent = errorText(e); } }); return d; };
    const fxCard = (f) => {
        const mine = res.filter((r) => r.fixtureId === f.id);
        const why = inp('Gerekçe (en az 3 karakter)', 'fx-why'), rf = inp('', 'fx-from', { type: 'date', value: today }), rt = inp('', 'fx-to', { type: 'date', value: to }), wo = inp('İş emri ID (isteğe bağlı)', 'fx-wo');
        return h('div', { class: 'card', 'data-testid': 'fx-card', 'data-state': f.state, style: 'margin:6px 0;padding:8px;display:flex;gap:12px;flex-wrap:wrap' }, qr(fixtureQr(f)),
            h('div', { style: 'flex:1;min-width:240px' }, h('b', {}, `${f.code} · ${f.name}`), ' ', h('span', { class: f.state === 'FREE' ? 'chip' : 'chip warn' }, FX_STATE_TR[f.state] ?? f.state),
                h('div', { class: 'mut' }, `${KIND_TR[f.kind] ?? f.kind} · konum ${f.location ?? '—'} · ${MAINT_TR[f.maintState] ?? f.maintState}${f.nextMaintDue ? ' · vade ' + f.nextMaintDue : ''}`),
                ...fixtureWarnings(f).map((t) => h('div', { class: 'mut' }, `⚠ ${t}`)),
                ...mine.map((r) => h('div', { class: 'mut' }, `Rezerve ${r.fromDate} → ${r.toDate}${r.workOrderId ? ' · İE ' + String(r.workOrderId).slice(0, 8) : ''} · ${r.reason} `, h('button', { type: 'button', class: 'ghost', onClick: run(() => api.release(r.id, why.value)) }, 'Rezervasyonu bırak'))),
                history(f),
                h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, why, rf, rt, wo, h('button', { type: 'button', 'data-testid': 'fx-reserve', onClick: run(() => api.reserve(f.id, wo.value.trim() || null, rf.value, rt.value, why.value)) }, 'Rezerve et'),
                    f.state === 'MAINTENANCE' ? h('button', { type: 'button', onClick: run(() => api.maintenance(f.id, 'DONE', why.value)) }, 'Bakım tamam') : h('button', { type: 'button', onClick: run(() => api.maintenance(f.id, 'REQUEST', why.value)) }, 'Bakım talebi'))));
    };
    // — Setup föyleri (020) —
    const rsetup = new Map(routing.map((r) => [`${r.productRevisionId}:${r.opNo}`, r.setupMinutesTarget]));
    const sRev = h('select', { 'data-testid': 'su-rev' }, ...revs.map((r) => h('option', { value: r.id }, `${revProduct.get(r.id)?.code ?? '?'} · rev ${r.revision}`))), sOp = inp('OP no', 'su-op', { type: 'number' });
    const sMach = h('select', { 'data-testid': 'su-mach' }, h('option', { value: '' }, 'Makine (isteğe bağlı)'), ...machs.map((m) => h('option', { value: m.id }, m.code))), sFx = h('select', { 'data-testid': 'su-fx' }, h('option', { value: '' }, 'Fikstür'), ...fx.filter((f) => f.state !== 'RETIRED').map((f) => h('option', { value: f.id }, f.code)));
    const sOff = inp('İş koordinatı (G54…G59)', 'su-offset'), sZero = inp('Sıfır noktası tarifi', 'su-zero'), sMin = inp('Planlı kurulum (dk)', 'su-min', { type: 'number' }), sIns = h('textarea', { placeholder: 'Talimat', 'data-testid': 'su-ins' });
    const print = (sh) => { const m = setupSheetPrintModel({ sheet: { ...sh, opNo: sh.opNo, visualDocTitle: docBy.get(sh.visualDocumentId)?.title ?? null }, product: revProduct.get(sh.productRevisionId), machine: mName.get(sh.machineId), fixture: fxName.get(sh.fixtureId) }); const w = window.open('', '_blank'); if (!w) return; w.document.write(`<title>${m.title}</title><body style="font:14px sans-serif">${m.watermark ? `<h2 style="color:#b91c1c">${m.watermark}</h2>` : ''}<h1>${m.title}</h1><table>${m.lines.map(([k, v]) => `<tr><td><b>${k}</b></td><td>${String(v).replace(/</g, '&lt;')}</td></tr>`).join('')}</table></body>`); w.document.close(); w.print(); };
    const shCard = (sh) => {
        const c = setupCompleteness(sh, rsetup.get(`${sh.productRevisionId}:${sh.opNo}`) ?? null), note = inp('Onay notu', 'su-note');
        return h('div', { class: 'card', 'data-testid': 'su-card', 'data-state': c.state, style: 'margin:6px 0;padding:8px' }, h('b', {}, `${revProduct.get(sh.productRevisionId)?.code ?? '?'} · OP${sh.opNo} · v${sh.version}`), ' ', h('span', { class: c.state === 'READY' ? 'chip' : 'chip warn' }, c.text),
            h('div', { class: 'mut' }, `Makine ${mName.get(sh.machineId)?.code ?? 'tanımsız'} · fikstür ${fxName.get(sh.fixtureId)?.code ?? 'tanımsız'} · ${sh.workOffset ?? '—'} · kurulum ${sh.setupMinutesPlanned ?? '—'} dk${c.deviationMin === null ? '' : ` (rota hedefinden ${c.deviationMin > 0 ? '+' : ''}${c.deviationMin} dk)`}`),
            c.missing.length ? h('div', { class: 'mut' }, `Eksik: ${c.missing.join(', ')}`) : null,
            (() => { const d = docBy.get(sh.visualDocumentId); const v = d ? latestVer.get(d.id) : null; return h('div', { class: 'mut', 'data-testid': 'su-doc' }, d ? `Bağlı doküman: ${d.title} (${d.docType}${v ? ' · v' + v.versionNo + ' · ' + v.fileName : ''}) — bağlantı doküman kimliğine bağlıdır; sürüm değişince föyü yeniden onaylayın.` : sh.visualDocumentId ? 'Bağlı doküman okunamadı veya geçersiz.' : 'Görsel / teknik doküman bağlı değil.'); })(),
            sh.state === 'DRAFT' && docs.length ? (() => { const sel = h('select', { 'data-testid': 'su-doc-pick' }, h('option', { value: '' }, 'Doküman seç (fotoğraf, teknik resim, talimat)'), ...docs.map((d) => h('option', { value: d.id, selected: d.id === sh.visualDocumentId }, `${d.title} · ${d.docType}`))); return h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, sel, h('button', { type: 'button', 'data-testid': 'su-doc-link', onClick: run(() => api.saveSheet({ rev: sh.productRevisionId, opNo: sh.opNo, machine: sh.machineId, fixture: sh.fixtureId, offset: sh.workOffset, zero: sh.zeroPoint, minutes: sh.setupMinutesPlanned, instructions: sh.instructions, visual: sel.value || null })) }, 'Dokümanı föye bağla')); })() : null,
            h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap;margin-top:4px' }, sh.state === 'DRAFT' ? [note, h('button', { type: 'button', 'data-testid': 'su-approve', onClick: run(() => api.approveSheet(sh.id, note.value)) }, 'Onayla (farklı yetkili)')] : null, h('button', { type: 'button', class: 'ghost', onClick: () => print(sh) }, 'Föyü yazdır')));
    };
    mount(container, h('div', { class: 'card', 'data-testid': 'fx-root' }, h('h1', {}, 'Fikstür ve Setup'),
        ...(unreadable.length ? [h('div', { class: 'banner warn' }, `Okunamayan kaynak: ${[...new Set(unreadable)].join(', ')} — bu bölümler eksik/kapalı olabilir (yetki ya da sunucu güncellemesi bekleniyor).`)] : []), msg,
        h('h2', {}, 'Fikstür / aparat envanteri'), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, nCode, nName, nKind, nLoc, nInt, h('button', { type: 'button', 'data-testid': 'fx-create', onClick: run(() => api.create(nCode.value, nName.value, nKind.value, nLoc.value, Number(nInt.value) || null, null)) }, 'Fikstür ekle')),
        h('div', { class: 'mut' }, `Uygunluk penceresi: ${today} → ${to}`), ...(fx.length ? fx.map(fxCard) : [h('div', { class: 'mut' }, 'Kayıtlı fikstür yok.')]),
        h('h2', {}, 'Setup föyleri'), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, sRev, sOp, sMach, sFx, sOff, sZero, sMin, sIns, h('button', { type: 'button', 'data-testid': 'su-save', onClick: run(() => api.saveSheet({ rev: sRev.value, opNo: Number(sOp.value), machine: sMach.value, fixture: sFx.value, offset: sOff.value, zero: sZero.value, minutes: Number(sMin.value) || null, instructions: sIns.value })) }, 'Föyü kaydet (taslak)')),
        ...(sheets.length ? sheets.filter((s) => s.state !== 'SUPERSEDED').map(shCard) : [h('div', { class: 'mut' }, 'Setup föyü yok.')]),
        h('div', { class: 'mut', style: 'margin-top:8px' }, 'Setup onayı üretim başlatmayı ENGELLEMEZ; yalnız hazırlık görünürlüğüdür. Üretim başlatma kapıları (operation_start_refusal) değiştirilmedi.')));
}
