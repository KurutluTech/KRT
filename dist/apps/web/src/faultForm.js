// KMI r75 (düzen r77) · FR 05.02 Arıza Bildirim ve Takip Formu: bakım kaydının verisiyle doldurulur, A4 PDF olarak yazdırılır ve kaydın dosyasında saklanır.
// KMI'de olmayan bilgi boş basılır, uydurulmaz. Elle doldurulan alanlar (aciliyet, teşhis eden, tamir kararı, GM onayı…) sunucuda saklanır.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { fromBase64, toBase64 } from './kx.js';

/** r77: formun açıldığı bakım kaydı türleri (arıza ve planlı bakım). Sunucu türe bakmaz; bu yalnız ekranda nerede görüneceğidir. */
export const FORM_KINDS = ['FAULT', 'PLANNED'];
export const FORM_CODE = 'FR 05.02', FORM_REV = 'Rev.00 / 02.01.2020';
export const URGENCY_TR = { COK_ACIL: 'Çok Acil', ACIL: 'Acil', ACIL_DEGIL: 'Acil Değil' };
/** Kayıttaki önem derecesinden aciliyet: yalnız açık karşılığı olanlar. "Orta" önem için aciliyeti kişi seçer. */
export const URGENCY_FROM_SEVERITY = { CRITICAL: 'COK_ACIL', HIGH: 'ACIL', LOW: 'ACIL_DEGIL' };
const TZ = 'Europe/Istanbul';
const camel = (k) => k.replace(/_([a-z0-9])/g, (_m, c) => c.toUpperCase()); // sunucu yanıtı camelCase gelir (data-client)
const txt = (v) => (v === null || v === undefined ? '' : String(v).trim());
export function dayTr(v) {
    if (!v) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split('-').reverse().join('.');
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('tr-TR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
}
export function clockTr(v) {
    const d = v ? new Date(v) : null;
    return !d || Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('tr-TR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}
export function durationTr(min) {
    if (min === null || min === undefined || !Number.isFinite(Number(min))) return '';
    const m = Math.max(0, Math.floor(Number(min))), d = Math.floor(m / 1440), hh = Math.floor((m % 1440) / 60), mm = m % 60;
    return [d ? `${d} gün` : '', hh ? `${hh} saat` : '', mm || (!d && !hh) ? `${mm} dakika` : ''].filter(Boolean).join(' ');
}
export const moneyTr = (v) => (v === null || v === undefined || v === '' ? '' : `${Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`);
const qtyTr = (q) => Number(q).toLocaleString('tr-TR', { maximumFractionDigits: 3 });
export const partsText = (rows) => (rows ?? []).map((p) => `${txt(p.name)}${p.partNo ? ` (${p.partNo})` : ''} × ${qtyTr(p.qty)}${p.unit ? ` ${p.unit}` : ''}`).join('; ');
/** Sunucu verisi → formdaki her kutunun yazısı. Elle yazılan alan varsa o, yoksa KMI kaydı; ikisi de yoksa boş. */
export function formModel(d) {
    const s = d.saved ?? {}, n = d.note ?? {}, test = d.test, rep = d.repaired;
    const urgency = s.urgency ?? URGENCY_FROM_SEVERITY[d.severity] ?? null;
    const tanim = [txt(d.reason), txt(n.symptom) && txt(n.symptom) !== txt(d.reason) ? txt(n.symptom) : '', n.alarmCode ? `Alarm: ${txt(n.alarmCode)}` : ''].filter(Boolean).join(' — ');
    const testLine = test ? `Yetkili test ${test.result === 'PASS' ? 'GEÇTİ' : 'KALDI'}${test.at ? ` (${dayTr(test.at)})` : ''}: ${txt(test.notes).replace(/([^.!?])$/, '$1.')}` : '';
    const fix = n.fixKind === 'PERMANENT' ? 'Kalıcı çözüm.' : n.fixKind === 'TEMPORARY' ? 'Geçici çözüm; kalıcı onarım gerekli.' : '';
    const outside = (d.outside ?? []).map((o) => `Dış servis: ${[txt(o.firm), txt(o.subject)].filter(Boolean).join(' – ')}${o.result ? ` (${txt(o.result)})` : ''}`);
    const diagName = s.diagnosedBy ? s.diagnosedName : n.cause ? n.by : null, diagDay = s.diagnosedBy || s.diagnosedOn ? s.diagnosedOn : n.cause ? n.at : null;
    return {
        formDate: dayTr(d.createdAt), formTime: clockTr(d.createdAt), formNo: d.formNo ? String(d.formNo) : '',
        machineName: txt(d.machineName), machineNo: txt(d.machineCode), tanim, neden: txt(n.cause),
        islemler: txt(s.actions) || txt(n.workDone), parcalar: txt(s.parts) || partsText(d.partsUsed), urgency,
        bildiren: [txt(d.reported?.name), dayTr(d.reported?.at)], teshis: [txt(diagName), dayTr(diagDay)], karar: [txt(s.decidedName), dayTr(s.decidedOn)],
        durus: durationTr(d.totalMinutes), maliyet: moneyTr(s.downtimeCost), sonuc: txt(s.result) || [testLine, fix].filter(Boolean).join(' '),
        tamir: [txt(rep?.name), dayTr(rep?.at)], aciklama: txt(s.explanation) || [txt(n.externalService), ...outside].filter(Boolean).join('; '), gm: [txt(s.gmName), dayTr(s.gmAt)],
    };
}
// ---- A4 çizim: kâğıt FR 05.02'nin düzeni (r77: Ender'in fotoğraftan ölçtüğü düzene birebir) ----
// Üstte çerçeve dışı logo | iki satır başlık | Form Tarihi / Saat / Sıra Numarası. Tek dış çerçeveli ana tablo: sol etiket sütunu genişliğin %32'si,
// etiketler BÜYÜK HARF ve ":" ile; A/B/C başlıkları ortalı kalın. Altta çerçeve dışı "Sayfa 1/1" ve "FR 05.02 Rev.00/02.01.2020".
const MM = 8; // 1 mm = 8 piksel (≈203 dpi)
export const PAGE = { w: 210 * MM, h: 297 * MM };
/** Metni genişliğe göre satırlara böler; sığmayan uzun kelimeyi de böler. */
export function wrapLines(measure, text, maxW) {
    const out = [];
    for (const para of String(text ?? '').split(/\n/)) {
        let line = '';
        for (const word of para.split(/\s+/).filter(Boolean)) {
            let w = word;
            while (measure(w) > maxW) { let k = w.length - 1; while (k > 1 && measure(w.slice(0, k)) > maxW) k--; if (line) { out.push(line); line = ''; } out.push(w.slice(0, k)); w = w.slice(k); }
            const tryL = line ? `${line} ${w}` : w;
            if (measure(tryL) <= maxW) line = tryL; else { out.push(line); line = w; }
        }
        out.push(line);
    }
    while (out.length > 1 && out[out.length - 1] === '') out.pop();
    return out;
}
/** Kâğıt formun ölçüleri (mm). Satır birimi U: ana tablo 23,5 birim yüksekliğinde. */
export const LAYOUT = { L: 12, R: 198, TOP: 37, U: 10.4, LABEL: 0.32, COLS: [0.32, 0.34, 0.34] };
export function drawFaultForm(ctx, m, logo, stamp) {
    const X = (mm) => mm * MM, { L, R, U } = LAYOUT, W = R - L, LW = W * LAYOUT.LABEL;
    const C1 = L + W * LAYOUT.COLS[0], C2 = C1 + W * LAYOUT.COLS[1], cols = [[L, C1], [C1, C2], [C2, R]];
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    ctx.strokeStyle = '#000'; ctx.fillStyle = '#000'; ctx.textBaseline = 'middle';
    const font = (pt, bold) => { ctx.font = `${bold ? 'bold ' : ''}${Math.round(pt * MM * 0.3528)}px Arial, Helvetica, sans-serif`; };
    const line = (x1, y1, x2, y2, lw = 0.3) => { ctx.lineWidth = X(lw); ctx.beginPath(); ctx.moveTo(X(x1), X(y1)); ctx.lineTo(X(x2), X(y2)); ctx.stroke(); };
    const hline = (y) => line(L, y, R, y);
    const vline = (x, y1, y2) => line(x, y1, x, y2);
    const t = (s, x, y, pt = 9, bold = false, align = 'left') => { font(pt, bold); ctx.textAlign = align; ctx.fillText(s, X(x), X(y)); };
    /** Kutuya sığdırarak yazar: 10 pt'den 6,5 pt'ye kadar küçültür; yine sığmazsa son satıra "…" koyar. Düzen hiç değişmez. */
    const para = (s, x, y, w, hh, pt = 10, center = false) => {
        if (!s) return;
        let lines, size = pt, lh;
        for (; size >= 6.5; size -= 0.5) { font(size); lh = size * 0.3528 * 1.25; lines = wrapLines((q) => ctx.measureText(q).width, s, X(w - 3)); if (lines.length * lh <= hh - 1.6) break; }
        const max = Math.max(1, Math.floor((hh - 1.6) / lh));
        if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = `${lines[max - 1].replace(/.{0,2}$/, '')}…`; }
        const top = center ? y + (hh - lines.length * lh) / 2 : y + 0.8;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        lines.forEach((ln, i) => ctx.fillText(ln, X(x + 1.5), X(top + i * lh + 0.15)));
        ctx.textBaseline = 'middle';
    };
    // ÜST (çerçeve dışı)
    if (logo) { const k = Math.min(44 / logo.width, 13 / logo.height) * MM; ctx.drawImage(logo, X(L), X(21) - (logo.height * k) / 2, logo.width * k, logo.height * k); }
    else { t('KURUTLU', L, 18.5, 16, true); t('TECHNOLOGIES', L, 25, 7.5, true); }
    t('ARIZA BİLDİRİM VE TAKİP', 105, 18, 14, true, 'center'); t('FORMU', 105, 25, 14, true, 'center');
    [['Form Tarihi :', m.formDate], ['Saat :', m.formTime], ['Sıra Numarası :', m.formNo]].forEach(([k, v], i) => { const y = 14 + i * 6.2; t(k, 146, y, 9); if (v) t(v, 174, y, 9.5, i === 2); });
    // ANA TABLO
    let y = LAYOUT.TOP; const top = y;
    const head = (s) => { t(s, 105, y + U / 2, 10, true, 'center'); y += U; hline(y); };
    const row = (label, value, hgt = U, vcenter = false) => { t(label, L + 1.8, y + hgt / 2, 9); vline(L + LW, y, y + hgt); para(value, L + LW, y, W - LW, hgt, 10, vcenter || hgt <= U); y += hgt; hline(y); };
    const three = (labels, hgt = U, bold = false) => { cols.forEach(([a, b], i) => t(labels[i], (a + b) / 2, y + hgt / 2, 9, bold, 'center')); vline(C1, y, y + hgt); vline(C2, y, y + hgt); y += hgt; hline(y); };
    const signs = (cells) => { const hgt = 2 * U; cols.forEach(([a, b], i) => { const v = cells[i]; if (Array.isArray(v)) { para(v[0], a, y, b - a, hgt - 5, 9.5); if (v[1]) t(v[1], a + 13, y + hgt - 2.6, 8.5); } else para(v, a, y, b - a, hgt - 5, 9); t('TARİH:', a + 1.5, y + hgt - 2.6, 7); });
        vline(C1, y, y + hgt); vline(C2, y, y + hgt); y += hgt; hline(y); };
    head('A- ARIZA BİLDİRİMİ YAPILAN MAKİNE / EKİPMAN');
    row('MAKİNE / EKİPMAN ADI :', m.machineName); row('MAKİNE / EKİPMAN NO :', m.machineNo); row('ARIZA TANIMI :', m.tanim);
    row('ARIZA NEDENİ :', m.neden); row('YAPILACAK İŞLEMLER :', m.islemler); row('DEĞİŞTİRİLECEK PARÇALAR :', m.parcalar);
    head('B- ACİLİYET DURUMU');
    ['COK_ACIL', 'ACIL', 'ACIL_DEGIL'].forEach((k, i) => { const [a, b] = cols[i], s = 6, x = (a + b) / 2 - s / 2, by = y + U - s / 2; ctx.lineWidth = X(0.35); ctx.strokeRect(X(x), X(by), X(s), X(s));
        if (m.urgency === k) { ctx.lineWidth = X(0.6); ctx.beginPath(); ctx.moveTo(X(x + 1), X(by + 1)); ctx.lineTo(X(x + s - 1), X(by + s - 1)); ctx.moveTo(X(x + s - 1), X(by + 1)); ctx.lineTo(X(x + 1), X(by + s - 1)); ctx.stroke(); } });
    y += 2 * U; hline(y);
    three(['ÇOK ACİL', 'ACİL', 'ACİL DEĞİL']);
    y += U / 2; hline(y);
    three(['ARIZAYI BİLDİREN', 'ARIZAYI TEŞHİS EDEN', 'TAMİR KARARINI VEREN']);
    signs([m.bildiren, m.teshis, m.karar]);
    head('C- ARIZA ETKİLERİ VE SONUÇLARI');
    row('TOPLAM DURUŞ SÜRESİ :', m.durus); row('DURUŞUN MALİYETİ :', m.maliyet); row('SONUÇ :', m.sonuc, 3 * U);
    three(['TAMİR EDEN', 'AÇIKLAMA', 'GENEL MÜDÜR ONAY']);
    const bottom = y + 2 * U;
    { const hgt = 2 * U; cols.forEach(([a, b], i) => { const v = [m.tamir, m.aciklama, m.gm][i]; if (Array.isArray(v)) { para(v[0], a, y, b - a, hgt - 5, 9.5); if (v[1]) t(v[1], a + 13, y + hgt - 2.6, 8.5); } else para(v, a, y, b - a, hgt - 5, 9); t('TARİH:', a + 1.5, y + hgt - 2.6, 7); });
        vline(C1, y, bottom); vline(C2, y, bottom); }
    ctx.lineWidth = X(0.5); ctx.strokeRect(X(L), X(top), X(W), X(bottom - top));
    // ALT (çerçeve dışı)
    t('Sayfa 1/1', L, bottom + 4.5, 7.5); t(`${FORM_CODE} ${FORM_REV.replace(/\s*\/\s*/, '/')}`, R, bottom + 4.5, 7.5, false, 'right');
    if (stamp) { ctx.fillStyle = '#888'; t(stamp, 105, bottom + 4.5, 6, false, 'center'); ctx.fillStyle = '#000'; }
}
/** Tek sayfalık A4 PDF: içinde JPEG resim (Türkçe harfler resimde olduğu için yazı tipi gömmek gerekmez). */
export function jpegToPdf(jpeg, wPx, hPx) {
    const enc = new TextEncoder(), parts = [], offs = [];
    let len = 0;
    const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body, stream) => { offs[n] = len; push(`${n} 0 obj\n${body}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
    const PW = 595.28, PH = 841.89, draw = enc.encode(`q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`);
    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
    obj(4, `<< /Type /XObject /Subtype /Image /Width ${wPx} /Height ${hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
    obj(5, `<< /Length ${draw.length} >>`, draw);
    const xref = len;
    push(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((i) => `${String(offs[i]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const out = new Uint8Array(len); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
}
let logoP = null;
const loadLogo = () => (logoP ??= new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = './assets/kurutlu-logo.png'; }));
/** Formu çizer, PDF baytlarını döndürür. */
export async function renderFaultFormPdf(model, stamp) {
    const c = document.createElement('canvas'); c.width = PAGE.w; c.height = PAGE.h;
    drawFaultForm(c.getContext('2d'), model, await loadLogo(), stamp);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
    return jpegToPdf(new Uint8Array(await blob.arrayBuffer()), c.width, c.height);
}
const openPdf = (win, bytes, name) => {
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    if (win && !win.closed) win.location.href = url;
    return h('a', { href: url, target: '_blank', rel: 'noopener', download: name, 'data-testid': 'ff-pdf-link', style: 'color:#67e8f9;font-weight:700' }, 'Formu aç / yazdır');
};
/** Bakım kaydındaki "Arıza formu (FR 05.02)" bölümü. */
export function createFaultForm({ api, ticketId, render = renderFaultFormPdf }) {
    const body = h('div', { 'data-testid': 'ff-body' }, 'Okunuyor…');
    const el = h('div', { 'data-testid': 'ff', class: 'ffw', style: 'display:grid;gap:8px;max-width:760px' }, h('style', {}, '.ffw label.f{display:grid;gap:4px;font-weight:600}.ffw label.f textarea,.ffw label.f select,.ffw label.f input{width:100%;box-sizing:border-box;font-weight:400}.ffw .hint{font-size:12px;font-weight:400;opacity:.8}'), body);
    let flash = null;
    async function load() {
        let d;
        try { d = await api.faultForm(ticketId); }
        catch (e) { body.replaceChildren(h('div', { class: 'banner error', 'data-testid': 'ff-error' }, errorText(e))); return; }
        const s = d.saved ?? {}, sv = (key) => s[camel(key)], auto = formModel({ ...d, saved: null });
        const msg = h('div', { class: `banner ${flash?.[0] ?? ''}`, hidden: !flash, role: 'status', 'data-testid': 'ff-msg' }, flash?.[1] ?? '', flash?.[2] ? ' ' : null, flash?.[2] ?? null); flash = null;
        const say = (tone, text, extra) => { msg.className = `banner ${tone}`; msg.replaceChildren(text, ...(extra ? [' ', extra] : [])); msg.hidden = false; };
        const area = (key, label, autoText, rows = 2) => { const x = h('textarea', { rows, 'data-testid': `ff-${key}`, maxlength: key === 'actions' || key === 'result' ? 1500 : 1000, disabled: !d.canWrite, placeholder: autoText ? `Boş bırakılırsa KMI'deki yazılır: ${autoText}` : 'KMI\'de bilgi yok; boş bırakılırsa formda boş kalır.' }, txt(sv(key))); return [key, x, h('label', { class: 'f' }, label, x)]; };
        const who = (key, label) => { const x = h('select', { 'data-testid': `ff-${key}`, disabled: !d.canWrite }, h('option', { value: '' }, '— seçilmedi —'), ...(d.staff ?? []).map((p) => h('option', p.id === sv(key) ? { value: p.id, selected: 'selected' } : { value: p.id }, p.name)));
            if (sv(key) && !(d.staff ?? []).some((p) => p.id === sv(key))) x.append(h('option', { value: sv(key), selected: 'selected' }, sv(key.replace('_by', '_name')) ?? 'Kayıtlı kişi'));
            return x; };
        const day = (key) => h('input', { type: 'date', 'data-testid': `ff-${key}`, value: sv(key) ?? '', disabled: !d.canWrite });
        const urg = h('div', { style: 'display:flex;gap:14px;flex-wrap:wrap', role: 'radiogroup', 'aria-label': 'Aciliyet' }, ...['COK_ACIL', 'ACIL', 'ACIL_DEGIL'].map((k) => h('label', { style: 'display:flex;gap:6px;align-items:center;min-height:40px' }, h('input', { type: 'radio', name: `ff-urg-${ticketId}`, value: k, 'data-testid': `ff-urg-${k}`, disabled: !d.canWrite, ...((s.urgency ?? auto.urgency) === k ? { checked: 'checked' } : {}) }), URGENCY_TR[k])));
        const diag = who('diagnosed_by'), dec = who('decided_by'), diagOn = day('diagnosed_on'), decOn = day('decided_on');
        const areas = [area('actions', 'Yapılacak işlemler', auto.islemler, 3), area('parts', 'Değiştirilecek parçalar', auto.parcalar), area('result', 'Sonuç', auto.sonuc, 3), area('explanation', 'Açıklama', auto.aciklama)];
        const cost = d.canCost ? h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', 'data-testid': 'ff-cost', value: s.downtimeCost ?? '', placeholder: 'TL' }) : null;
        const payload = () => ({ urgency: urg.querySelector('input:checked')?.value ?? null, diagnosed_by: diag.value || null, diagnosed_on: diagOn.value || null, decided_by: dec.value || null, decided_on: decOn.value || null,
            ...Object.fromEntries(areas.map(([k, x]) => [k, x.value.trim() || null])), ...(cost ? { downtime_cost: cost.value === '' ? null : cost.value } : {}) });
        const same = () => { const p = payload(); return ['urgency', 'diagnosed_by', 'diagnosed_on', 'decided_by', 'decided_on', 'actions', 'parts', 'result', 'explanation'].every((k) => (p[k] ?? null) === (sv(k) ?? null) || (k === 'urgency' && !d.saved && p[k] === auto.urgency))
            && (!cost || String(p.downtime_cost ?? '') === String(s.downtimeCost ?? '')); };
        let version = d.version;
        const save = async () => { if (same()) return false; const r = await api.faultFormSave(ticketId, version, payload()); version = r.version; return r; };
        const btn = (testid, cls, label, fn) => { const b = h('button', { type: 'button', class: cls, 'data-testid': testid, onClick: async () => { b.disabled = true; try { await fn(); } catch (e) { say('error', errorText(e)); } finally { b.disabled = false; } } }, label); return b; };
        const saveBtn = d.canWrite ? btn('ff-save', 'primary', 'Kaydet', async () => { const r = await save(); flash = ['info', r ? `Form bilgileri kaydedildi.${r.approvalCleared ? ' İçerik değiştiği için Genel Müdür onayı düştü.' : ''}` : 'Değişiklik yok.']; await load(); }) : null;
        const printBtn = d.canWrite ? btn('ff-print', 'okb', '🖨 Formu yazdır ve kayda sakla', async () => {
            const win = window.open('', '_blank'); // açılır pencere engeline takılmasın diye tıklama anında açılır
            try {
                const r = await save(); if (r) d.version = r.version;
                const fresh = await api.faultForm(ticketId);
                const no = fresh.formNo ?? (await api.faultFormPrint(ticketId, null, null)).formNo;
                const model = formModel({ ...fresh, formNo: no });
                const bytes = await render(model, `KMI'den yazdırıldı · ${formatStamp(new Date().toISOString())} · Bakım kaydı ${String(ticketId).slice(0, 8).toUpperCase()} · Elle doldurulmayan boş alanlar KMI'de kayıtlı değildir.`);
                const st = await api.faultFormPrint(ticketId, no, toBase64(bytes));
                flash = ['ok', `Form (Sıra No ${no}) ${st.sameAsBefore ? 'zaten kayıtlıydı; aynı form yeniden açıldı' : 'kaydın dosyasına saklandı'}. Yazdırmak için açılan sayfada yazıcı simgesine basın.`, openPdf(win, bytes, `FR0502_Ariza_Formu_${no}.pdf`)];
                await load();
            }
            catch (e) { win?.close(); throw e; }
        }) : null;
        const approve = d.canApprove ? btn('ff-approve', 'ghost', s.gmAt ? `Onaylı · ${dayTr(s.gmAt)}` : 'Genel Müdür olarak onayla', async () => { await save(); await api.faultFormApprove(ticketId, version); flash = ['ok', 'Form onaylandı.']; await load(); }) : null;
        const prints = (d.prints ?? []).map((p) => { const a = h('button', { type: 'button', class: 'ghost', 'data-testid': 'ff-old', style: 'min-height:34px;font-size:12px' }, `Sıra ${p.formNo} · ${formatStamp(p.at)}${p.by ? ` · ${p.by}` : ''}`);
            a.addEventListener('click', async () => { const win = window.open('', '_blank'); try { const c = await api.faultFormContent(p.versionId); const u = URL.createObjectURL(new Blob([fromBase64(c.contentBase64)], { type: c.mimeType })); if (win) win.location.href = u; else location.href = u; } catch (e) { win?.close(); say('error', errorText(e)); } });
            return a; });
        const two = (a, b) => h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px' }, a, b);
        body.replaceChildren(h('div', { style: 'display:grid;gap:8px' }, msg,
            h('div', { class: 'mut', style: 'font-size:12px' }, `Form sıra no: ${d.formNo ? String(d.formNo) : 'ilk yazdırmada verilir'} · Makine, arıza, neden, parçalar, duruş süresi, tamir eden ve test sonucu kayıttan otomatik gelir. Aşağıdakileri yalnız eksikse ya da farklı yazmak isterseniz doldurun.`),
            !d.canWrite ? h('div', { class: 'mut', 'data-testid': 'ff-readonly' }, 'Formu doldurma ve yazdırma yetkiniz yok; kayıtlı formları açabilirsiniz.') : null,
            h('div', {}, h('b', {}, 'Aciliyet'), auto.urgency && !s.urgency ? h('span', { class: 'mut', style: 'font-size:12px' }, ' (kaydın önem derecesinden seçildi)') : null, urg),
            two(h('label', { class: 'f' }, 'Arızayı teşhis eden', diag, h('span', { class: 'hint' }, auto.teshis[0] ? `Boşsa: ${auto.teshis[0]} (çözüm notunu yazan)` : '')), h('label', { class: 'f' }, 'Teşhis tarihi', diagOn)),
            two(h('label', { class: 'f' }, 'Tamir kararını veren', dec), h('label', { class: 'f' }, 'Karar tarihi', decOn)),
            ...areas.map(([, , l]) => l),
            cost ? h('label', { class: 'f' }, 'Duruşun maliyeti (TL) — yalnız siz görürsünüz', cost) : null,
            s.gmAt ? h('div', { 'data-testid': 'ff-gm' }, h('b', {}, 'Genel Müdür onayı: '), `${s.gmName ?? ''} · ${dayTr(s.gmAt)}`) : null,
            h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, saveBtn, printBtn, approve),
            prints.length ? h('div', { 'data-testid': 'ff-prints', style: 'display:grid;gap:4px' }, h('b', {}, 'Kayıtlı formlar (bu kaydın dosyası)'), h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, ...prints)) : null));
    }
    void load();
    return { el, load };
}
