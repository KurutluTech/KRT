// KMI r49 · Arıza hafızası: kaydın çözüm notu + aynı alarmın eski çözümleri. Yalnız kayıtlı bilgi gösterilir; tahmin üretilmez.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { pill } from './ds.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { KIND_TR, SEV_TR } from './maintenanceText.js';
import { passportHref } from './passport/registry.js';
export const FIX_TR = { PERMANENT: ['Kalıcı çözüm', 'ok'], TEMPORARY: ['Geçici çözüm', 'warn'] };
export const NOTE_FIELDS = [['alarmCode', 'alarm_code', 'Alarm kodu', 'ör. 103.2', 60], ['symptom', 'symptom', 'Belirti', 'Ne görüldü, ne duyuldu?', 1000], ['cause', 'cause', 'Neden', 'Arızanın nedeni', 1000], ['workDone', 'work_done', 'Yapılan iş', 'Ne yapıldı, hangi parça değişti?', 2000], ['externalService', 'external_service', 'Dış servis', 'Geldiyse firma adı', 200]];
/** 95 → "1 sa 35 dk"; kayıt yoksa null. */
export function minutesTr(n) {
    if (n === null || n === undefined)
        return null;
    const v = Number(n), d = Math.floor(v / 1440), s = Math.floor(v % 1440 / 60), m = v % 60;
    return [d ? `${d} gün` : '', s ? `${s} sa` : '', m || !v ? `${m} dk` : ''].filter(Boolean).join(' ');
}
/** Arıza metninde "alarm 103.2" ya da noktalı alarm numarası varsa döner. Çıplak sayı alarm sayılmaz (tezgâh no, ölçü olabilir). */
export function alarmInText(t) {
    const s = String(t ?? '');
    return /alarm\s*(?:no|kodu|numarası)?\s*[:#]?\s*([A-Za-z]{0,3}\d+(?:\.\d+)?)/i.exec(s)?.[1] ?? /(?:^|\s)(\d{2,4}\.\d{1,3})(?![\d.,]|\s*(?:mm|bar|kg|lt?|%))/i.exec(s)?.[1] ?? null;
}
export function memoryRow(r) {
    const fx = FIX_TR[r.fixKind];
    return h('div', { class: 'row', 'data-testid': 'fm-row', 'data-machine': r.machineCode, style: 'border-top:1px solid #1e293b;padding:10px 0;display:grid;gap:4px' },
        h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, h('b', {}, r.alarmCode ? `Alarm ${r.alarmCode}` : r.kind === 'GROUP' ? 'Arıza' : KIND_TR[r.kind] ?? r.kind), r.sameMachine ? null : pill(`Tezgâh ${r.machineCode} · aynı model`, 'info'), r.kind === 'GROUP' ? pill('Gruptan', 'info') : pill(...(SEV_TR[r.severity] ?? [r.severity, ''])), fx ? pill(fx[0], fx[1]) : null, h('span', { class: 'mut' }, formatStamp(r.createdAt))),
        h('div', {}, r.reason), r.cause ? h('div', { class: 'mut' }, `Neden: ${r.cause}`) : null,
        h('div', { 'data-testid': 'fm-solution', style: r.solution ? 'color:#86efac' : 'color:#94a3b8' }, r.solution ? `Yapılan: ${r.solution}${r.samePerson ? ' · onaran ve test eden aynı kişi' : ''}` : 'Çözüm yazılmamış'), r.externalService ? h('div', { class: 'mut' }, `Dış servis: ${r.externalService}`) : null,
        r.kind === 'GROUP' ? h('a', { href: '#/bakim?b=gruptan' }, r.photos ? `Grup bildirimleri (${r.photos} fotoğraf) →` : 'Grup bildirimleri →') : h('a', { href: passportHref('MAINTENANCE_TICKET', r.id) }, r.photos ? `Kayıt ve ${r.photos} fotoğraf →` : 'Kayıt →'));
}
/** Arama + sonuçlar. Arama boşken bu tezgâhın son kayıtları. */
export function createMemoryPanel({ api, machineId, exclude = null, query = '', search = true }) {
    const q = h('input', { type: 'search', maxlength: '100', value: query, 'data-testid': 'fm-q', placeholder: 'Alarm kodu ya da kelime…', 'aria-label': 'Arıza hafızasında ara', style: 'width:100%' });
    const out = h('div', { 'data-testid': 'fm-list', 'aria-live': 'polite' }, 'Okunuyor…');
    let seq = 0, timer;
    async function load(text = q.value.trim()) {
        const my = ++seq;
        try {
            const r = await api.memory(machineId, text || null, exclude);
            if (my !== seq)
                return;
            const rows = r.rows ?? [];
            out.replaceChildren(...(rows.length ? rows.map(memoryRow) : [h('div', { class: 'mut', 'data-testid': 'fm-none' }, text ? `“${text}” için kapanmış kayıt yok.` : 'Kapanmış arıza kaydı yok.')]),
                ...(text && !r.modelKnown ? [h('div', { class: 'mut', 'data-testid': 'fm-nomodel' }, 'Bu tezgâhın marka ya da modeli girilmediği için aynı model başka tezgâhlara bakılamadı.')] : []));
        }
        catch (e) {
            if (my === seq)
                out.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
        }
    }
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => void load(), 250); });
    const el = h('div', { 'data-testid': 'fm' }, search ? q : null, out);
    void load();
    return { el, load };
}
/** Kaydın çözüm notu. flush(): yazılmış ama kaydedilmemiş not varsa kaydeder (durum değişmeden önce çağrılır). drafts: ekran yenilense de yazılan kaybolmaz. */
export function createNotePanel({ api, ticketId, machineId, reason, drafts = new Map() }) {
    const body = h('div', { 'data-testid': 'fn-body' }, 'Okunuyor…');
    const el = h('div', { 'data-testid': 'fn', style: 'display:grid;gap:8px' }, body);
    let d = null, inp = null, fix = '', msg = null, saving = null;
    const values = () => ({ ...Object.fromEntries(NOTE_FIELDS.map(([k]) => [k, inp[k].value.trim()])), fixKind: fix });
    const stored = () => ({ ...Object.fromEntries(NOTE_FIELDS.map(([k]) => [k, d.note?.[k] ?? ''])), fixKind: d.note?.fixKind ?? '' });
    const dirty = () => !!inp && JSON.stringify(values()) !== JSON.stringify(stored());
    const keep = () => { if (dirty())
        drafts.set(ticketId, values());
    else
        drafts.delete(ticketId); };
    const times = () => [['Müdahaleye kadar', d.waitMinutes], ['Onarım', d.repairMinutes], ['Toplam', d.totalMinutes]].filter(([, v]) => v !== null && v !== undefined).map(([t, v]) => `${t}: ${minutesTr(v)}`).join(' · ');
    function draw() {
        const n = d.note, tm = times(), code = n?.alarmCode || alarmInText(reason);
        const memo = h('div', {});
        let memoPanel = null;
        const showMemory = (c) => { if (!c) {
            memo.replaceChildren();
            memoPanel = null;
            return;
        } memoPanel = createMemoryPanel({ api, machineId, exclude: ticketId, query: c, search: false }); memo.replaceChildren(h('h3', { style: 'margin:6px 0 0;font-size:14px;color:#fff', 'data-testid': 'fn-past' }, `Alarm ${c}: eski çözümler`), memoPanel.el); };
        if (!d.canEdit) {
            inp = null;
            const rows = n ? NOTE_FIELDS.filter(([k]) => n[k]).map(([k, , t]) => h('div', {}, h('span', { class: 'mut' }, `${t}: `), n[k])) : [h('div', { class: 'mut' }, 'Çözüm notu yazılmamış.')];
            body.replaceChildren(...rows, n?.fixKind ? pill(...FIX_TR[n.fixKind]) : '', tm ? h('div', { class: 'mut', 'data-testid': 'fn-times' }, tm) : '', memo);
            showMemory(code);
            return;
        }
        const v = drafts.get(ticketId) ?? stored();
        fix = v.fixKind;
        inp = Object.fromEntries(NOTE_FIELDS.map(([k, , t, ph, max]) => [k, h(max > 200 ? 'textarea' : 'input', { ...(max > 200 ? { rows: k === 'workDone' ? '3' : '2' } : { type: 'text', autocomplete: 'off' }), maxlength: String(max), placeholder: ph, 'data-testid': `fn-${k}`, 'aria-label': t, style: 'width:100%;padding:10px' })]));
        for (const [k] of NOTE_FIELDS)
            inp[k].value = v[k];
        const fixHost = h('div', { role: 'group', 'aria-label': 'Çözüm türü', style: 'display:flex;gap:6px;flex-wrap:wrap' });
        const drawFix = () => fixHost.replaceChildren(...Object.entries(FIX_TR).map(([c, [t]]) => h('button', { type: 'button', 'data-testid': 'fn-fix', 'data-code': c, class: fix === c ? 'primary' : 'ghost', 'aria-pressed': String(fix === c), onClick: () => { fix = fix === c ? '' : c; drawFix(); keep(); } }, t)));
        drawFix();
        let timer, last = code;
        body.oninput = keep;
        inp.alarmCode.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { const c = inp.alarmCode.value.trim() || alarmInText(reason); if (c !== last) {
            last = c;
            showMemory(c);
        } }, 350); });
        msg = h('div', { class: 'mut', 'data-testid': 'fn-msg', 'aria-live': 'polite' }, drafts.has(ticketId) ? 'Kaydedilmemiş değişiklik var.' : n ? `Son kayıt: ${formatStamp(n.updatedAt)}${n.by ? ` · ${n.by}` : ''}` : '');
        body.replaceChildren(memo, ...NOTE_FIELDS.map(([k, , t]) => h('label', { style: 'display:grid;gap:4px;font-size:12px;color:#94a3b8;margin-top:8px' }, t, inp[k])), h('div', { style: 'margin-top:8px' }, fixHost),
            h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px' }, h('button', { type: 'button', class: 'okb', 'data-testid': 'fn-save', onClick: () => void flush(true).catch(() => { }) }, 'Çözüm notunu kaydet'), msg), tm ? h('div', { class: 'mut', 'data-testid': 'fn-times' }, tm) : '');
        showMemory(code);
    }
    async function load() {
        try {
            d = await api.note(ticketId);
            draw();
        }
        catch (e) {
            body.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
        }
    }
    async function flush(force = false) {
        if (saving)
            return saving;
        if (!dirty() && !force)
            return;
        const v = values();
        saving = (async () => {
            try {
                await api.noteSave(ticketId, d.version, { ...Object.fromEntries(NOTE_FIELDS.map(([k, db]) => [db, v[k]])), fix_kind: v.fixKind });
                drafts.delete(ticketId);
                await load();
                if (msg)
                    msg.textContent = 'Çözüm notu kaydedildi.';
            }
            catch (e) {
                msg.className = 'banner error';
                msg.textContent = errorText(e);
                throw e;
            }
            finally {
                saving = null;
            }
        })();
        return saving;
    }
    void load();
    return { el, flush, hasWork: () => !!(inp ? inp.workDone.value.trim() : d?.note?.workDone), loaded: () => !!d };
}
