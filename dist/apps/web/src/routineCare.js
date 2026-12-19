// KMI r50 · Rutin bakım fotoğrafı + geçmişi ve bor yağı sınırları. Sınır girilmemişse yorum yapılmaz; eksik fotoğrafı sunucu da reddeder.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { pill } from './ds.js';
import { fromBase64 } from './kx.js';
import { shrinkPhoto } from './maintenancePhotos.js';
import { dateTr } from '../../../packages/domain/src/maintenancePlan.js';
import { stationHref } from '../../../packages/domain/src/stationLink.js';
const tr = (v) => String(Number(v)).replace('.', ',');
/** Seçilen fotoğraflar kayda kadar telefonda durur; "kaydet" ile birlikte tek işlemde gider. */
export function createPhotoPicker({ required, shrink = shrinkPhoto }) {
    const files = [], MAX = 5;
    const info = h('span', { class: 'mut', 'data-testid': 'rc-ph-info', 'aria-live': 'polite' }, required ? 'En az 1 fotoğraf gerekli.' : 'Fotoğraf isteğe bağlı.');
    const pick = (testid, label, extra) => {
        const input = h('input', { type: 'file', accept: 'image/*', 'data-testid': testid, style: 'position:absolute;width:1px;height:1px;opacity:0;min-height:0', ...extra });
        input.addEventListener('change', async () => {
            let err = '';
            const list = [...input.files];
            info.textContent = 'Hazırlanıyor…';
            for (const f of list) {
                if (files.length >= MAX) {
                    err = ` En çok ${MAX} fotoğraf eklenir.`;
                    break;
                }
                try {
                    files.push(await shrink(f));
                }
                catch (e) {
                    err = ` ${errorText(e)}`;
                }
            }
            input.value = '';
            info.textContent = `${files.length} fotoğraf hazır.${err}`;
        });
        return h('label', { style: 'position:relative;display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:10px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;font-size:14px' }, label, input);
    };
    const el = h('div', { 'data-testid': 'rc-ph', style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, pick('rc-ph-camera', '📷 Fotoğraf çek', { capture: 'environment' }), pick('rc-ph-gallery', 'Galeriden seç', { multiple: true }), info);
    /** planDone'ın son argümanı; fotoğraf yoksa hiç gönderilmez. */
    const args = () => { if (required && !files.length)
        throw new Error('PLAN_PHOTO_REQUIRED'); return files.length ? [files.slice()] : []; };
    return { el, args, files };
}
export const instructionBox = (text) => (text ? h('div', { 'data-testid': 'rc-instruction', style: 'white-space:pre-line;font-size:13px;border-left:3px solid #3b82f6;padding-left:10px' }, text) : null);
export function createPlanHistory({ api, planId }) {
    const out = h('div', {}, '');
    const el = h('details', { 'data-testid': 'rc-history', style: 'flex-basis:100%' }, h('summary', { style: 'cursor:pointer;min-height:32px;color:#67e8f9;font-size:13px' }, 'Geçmiş ve fotoğraflar'), out);
    let done = false;
    el.addEventListener('toggle', async () => {
        if (!el.open || done)
            return;
        done = true;
        out.textContent = 'Okunuyor…';
        try {
            const rows = await api.planHistory(planId);
            out.replaceChildren(...(rows.length ? rows.map((r) => h('div', { 'data-testid': 'rc-log', style: 'border-top:1px solid #1e293b;padding:8px 0;font-size:13px;display:grid;gap:6px' }, h('div', {}, h('b', {}, dateTr(r.doneOn)), r.doneOn > r.dueOn ? ` · ${dateTr(r.dueOn)} tarihliydi` : '', r.by ? ` · ${r.by}` : ''), h('div', {}, r.note), r.photos.length ? h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }, ...r.photos.map(photo)) : null)) : [h('div', { class: 'mut' }, 'Yapıldı kaydı yok.')]));
        }
        catch (e) {
            done = false;
            out.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
        }
    });
    function photo(id) {
        const img = h('img', { alt: 'Bakım fotoğrafı', style: 'width:90px;height:70px;object-fit:cover;border-radius:8px;background:#1e293b;display:block' }), a = h('a', { target: '_blank', rel: 'noopener', 'data-testid': 'rc-photo' }, img);
        void api.planPhoto(id).then((c) => { const u = URL.createObjectURL(new Blob([fromBase64(c.contentBase64)], { type: c.mimeType })); img.src = u; a.href = u; }).catch(() => { img.alt = 'Fotoğraf açılamadı'; });
        return a;
    }
    return el;
}
/** Tek satırlık yorum. Dönüş: [metin, ton]; girilmiş sınır yoksa boş dizi. */
export function coolantNotes(r) {
    const n = [];
    if (r.brixState === 'LOW')
        n.push([`Oran düşük: Brix ${tr(r.brix)}, en az ${tr(r.brixMin)} olmalı`, 'bad']);
    if (r.brixState === 'HIGH')
        n.push([`Oran yüksek: Brix ${tr(r.brix)}, en çok ${tr(r.brixMax)} olmalı`, 'bad']);
    if (r.phState === 'LOW')
        n.push([`pH düşük: ${tr(r.ph)}, en az ${tr(r.phMin)} olmalı`, 'bad']);
    if (r.phState === 'HIGH')
        n.push([`pH yüksek: ${tr(r.ph)}, en çok ${tr(r.phMax)} olmalı`, 'bad']);
    if (r.measureDue)
        n.push([r.measuredAt ? `Ölçüm zamanı geldi (${r.checkDays} günde bir)` : 'Henüz ölçüm yok', 'warn']);
    if (!n.length && (r.brixState === 'OK' || r.phState === 'OK'))
        n.push(['Sınırlar içinde', 'ok']);
    return n;
}
const FIELDS = [['brixMin', 'brix_min', 'Brix en az'], ['brixMax', 'brix_max', 'Brix en çok'], ['phMin', 'ph_min', 'pH en az'], ['phMax', 'ph_max', 'pH en çok'], ['checkDays', 'check_days', 'Kaç günde bir ölçülsün'], ['tankLiters', 'tank_liters', 'Tank (litre)']];
/** Boş alan = sınır yok. Virgül kabul edilir. */
export function parseLimits(v) {
    const out = {};
    for (const [k, db, label] of FIELDS) {
        const t = String(v[k] ?? '').trim().replace(',', '.');
        if (!t) {
            out[db] = null;
            continue;
        }
        if (!/^\d+(\.\d+)?$/.test(t) || (k === 'checkDays' && !/^\d+$/.test(t)))
            throw new Error(`${label}: sayı yazın.`);
        out[db] = Number(t);
    }
    out.product = String(v.product ?? '').trim() || null;
    return out;
}
export function coolantLimitsForm({ row, onSave, onCancel }) {
    const inp = Object.fromEntries(FIELDS.map(([k]) => [k, h('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-testid': `cl-${k}`, value: row?.[k] === null || row?.[k] === undefined ? '' : tr(row[k]) })]));
    const product = h('input', { type: 'text', maxlength: '120', 'data-testid': 'cl-product', value: row?.product ?? '' }), err = h('div', { 'data-testid': 'cl-err' });
    const save = h('button', { type: 'button', class: 'okb', 'data-testid': 'cl-save', onClick: async () => {
            save.disabled = true;
            try {
                await onSave(parseLimits({ ...Object.fromEntries(Object.entries(inp).map(([k, e]) => [k, e.value])), product: product.value }));
            }
            catch (e) {
                err.className = 'banner error';
                err.textContent = errorText(e);
                save.disabled = false;
            }
        } }, 'Sınırları kaydet');
    const f = (t, el) => h('label', { style: 'display:grid;gap:4px;font-size:12px;color:#94a3b8' }, t, el);
    return h('div', { 'data-testid': 'cl-form', style: 'display:grid;gap:10px;border:1px solid #334155;border-radius:12px;padding:12px;margin:8px 0' }, h('div', { class: 'mut' }, 'Değerleri bor yağının ürün bilgi sayfasından girin. Boş bıraktığınız alan izlenmez.'),
        h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px' }, ...FIELDS.map(([k, , t]) => f(t, inp[k]))), f('Kullanılan ürün', product), err, h('div', { style: 'display:flex;gap:8px' }, save, h('button', { type: 'button', class: 'ghost', onClick: onCancel }, 'Vazgeç')));
}
/** Tezgâh sayfası: durum + sınırlar. */
export function createCoolantStatus({ api, machineId, onState }) {
    const el = h('div', { 'data-testid': 'cs' }, '');
    async function load() {
        try {
            const s = await api.coolantStatus(machineId), r = s.rows?.[0] ?? null, notes = r ? coolantNotes(r) : [];
            onState?.(notes);
            const host = h('div', {});
            el.replaceChildren(h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, ...notes.map(([t, c]) => h('span', { 'data-testid': 'cs-note', 'data-tone': c }, pill(t, c))), r?.product ? h('span', { class: 'mut' }, r.product) : null, r?.refill30d ? h('span', { class: 'mut', 'data-testid': 'cs-refill' }, `Son 30 günde eklenen: ${tr(r.refill30d)} L`) : null,
                s.canEdit ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'cs-edit', onClick: () => host.replaceChildren(coolantLimitsForm({ row: r, onSave: async (p) => { await api.coolantLimits(machineId, p); await load(); }, onCancel: () => host.replaceChildren() })) }, 'Sınırlar') : null), host);
        }
        catch (e) {
            el.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
        }
    }
    void load();
    return { el, load };
}
/** Bakım ekranı: yalnız ölçümü ya da sınırı olan tezgâhlar; uyarılı olanlar üstte. */
export function createCoolantOverview({ api }) {
    const out = h('div', { 'data-testid': 'co-list' }, 'Yükleniyor…');
    void (async () => {
        try {
            const rows = (await api.coolantStatus(null)).rows ?? [], bad = (r) => coolantNotes(r).some(([, t]) => t !== 'ok');
            out.replaceChildren(...(rows.length ? [...rows].sort((a, b) => Number(bad(b)) - Number(bad(a))).map((r) => h('div', { class: 'item', 'data-testid': 'co-row', style: 'display:flex;gap:8px;flex-wrap:wrap;align-items:center' }, h('a', { href: stationHref(r.machineCode), style: 'font-weight:800' }, r.machineCode), r.brix !== null && r.brix !== undefined ? h('span', {}, `Brix ${tr(r.brix)}${r.ph !== null && r.ph !== undefined ? ` · pH ${tr(r.ph)}` : ''} · ${dateTr(r.measuredAt)}`) : null, ...coolantNotes(r).map(([t, c]) => pill(t, c)))) : [h('div', { class: 'empty' }, 'Bor yağı ölçümü ya da sınırı girilmemiş. Tezgâh sayfasındaki Bor yağı bölümünden girilir.')]));
        }
        catch (e) {
            out.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
        }
    })();
    return h('div', { class: 'panel', 'data-testid': 'co' }, h('h2', {}, 'Bor yağı'), out);
}
