// KMI r54 · Bakım iş emri kartı: kim bakacak, üretime etkisi, etiketi. Karar ve yetki sunucuda; etikette yalnız kayıt kimliği vardır.
import { h } from '../../../packages/ui/src/h.js';
import { errorText } from './errorText.js';
import { formatStamp } from '../../../packages/domain/src/temporal.js';
import { ticketPayload } from '../../../packages/domain/src/stationLink.js';
import { KIND_TR } from './maintenanceText.js';
import { minutesTr } from './faultMemory.js';
import { passportHref } from './passport/registry.js';
import { renderLabel } from './screens/LabelScreen.js';
import { SHEET_PRINT } from './screens/MachineLabelsScreen.js';
import { createOutsideWork } from './outsideWork.js';
/** Etiket: QR = yalnız KMI:TICKET:<id>; yazılar tezgâh, kayıt no, tür ve tarih. Arıza metni ve kişi adı etikete yazılmaz. */
export const ticketLabel = (s) => ({ qrPayload: ticketPayload(s.id), labelCode: `BAKIM ${s.no}`, fields: [['Tezgâh', s.machineCode ?? '—'], ['Tür', KIND_TR[s.kind] ?? s.kind], ['Açılış', formatStamp(s.createdAt)]], printNo: 1, barcode: false, qrMm: 46 });
/** Üretime etkisi: [özet, satırlar]. Çevrim süresi girilmemişse sayı yazılmaz, eksik olduğu söylenir. */
export function impactLines(i) {
    const held = Number(i?.held ?? 0), rows = i?.rows ?? [], t = minutesTr(i?.minutes);
    if (i?.running) return ['Tezgâh çalışıyor, duruş yok', [], 0];
    const head = [t ? `Duruş ${t}` : 'Duruş süresi kayıtlı değil', held ? `${held} iş emri beklemeye alındı` : 'bekletilen iş emri yok'].join(' · ');
    return [head, rows.map((r) => ({ id: r.id, text: `${r.no}${r.product ? ` · ${r.product}` : ''} · kalan ${Number(r.remaining)} adet`,
            lost: r.maxLost !== null && r.maxLost !== undefined ? `en çok ${Number(r.maxLost)} parça` : r.cycleSeconds ? 'süre bilinmediği için hesaplanmadı' : 'çevrim süresi girilmemiş, hesaplanmadı' })), held - rows.length];
}
export function createTicketSheet({ api, ticketId, onAssigned }) {
    const body = h('div', { 'data-testid': 'ts-body' }, 'Okunuyor…'), sheet = h('div', { class: 'ml-sheet', 'data-testid': 'ml-sheet' });
    const el = h('div', { 'data-testid': 'ts', style: 'display:grid;grid-template-columns:minmax(0,1fr);gap:8px' }, h('style', {}, SHEET_PRINT), body, sheet);
    let outside = null; // r66: kart okununca bir kez eklenir; atama sonrası yeniden çizilmez, yazılan form kaybolmaz
    const btn = (testid, cls, label, onClick) => h('button', { type: 'button', class: cls, 'data-testid': testid, onClick }, label);
    let msg = null;
    async function load() {
        let s;
        try {
            s = await api.ticketSheet(ticketId);
        }
        catch (e) {
            body.replaceChildren(h('div', { class: 'banner error', 'data-testid': 'ts-error' }, errorText(e)));
            return;
        }
        if (api.outside && !outside) {
            outside = createOutsideWork({ api, ticketId }).el;
            el.append(h('div', { 'data-testid': 'ts-outside' }, h('b', {}, 'Dış servis ve onarım'), outside));
        }
        const [head, rows, hidden] = impactLines(s.impact);
        const staff = (s.staff ?? []).filter((p) => p.hasAccount), noAcc = (s.staff ?? []).length - staff.length;
        const who = h('select', { 'data-testid': 'ts-who', 'aria-label': 'Teknisyen' }, h('option', { value: '' }, 'Teknisyen seçin'), ...staff.map((p) => h('option', { value: p.id }, p.name)));
        const go = btn('ts-assign', 'primary', s.assignee ? 'Değiştir' : 'Ata', async () => {
            if (!who.value)
                return who.focus();
            go.disabled = true;
            try {
                await api.assignTicket(ticketId, who.value);
                msg = ['info', 'Teknisyen atandı.'];
                onAssigned?.(staff.find((p) => p.id === who.value)?.name ?? null);
                await load();
            }
            catch (e) {
                note.className = 'banner error';
                note.textContent = errorText(e);
                note.hidden = false;
                go.disabled = false;
            }
        });
        const note = h('div', { class: `banner ${msg?.[0] ?? ''}`, hidden: !msg, role: 'status', 'data-testid': 'ts-msg' }, msg?.[1] ?? '');
        msg = null;
        body.replaceChildren(h('div', { style: 'display:grid;grid-template-columns:minmax(0,1fr);gap:8px' }, note,
            h('div', {}, h('b', {}, 'Teknisyen: '), h('span', { 'data-testid': 'ts-assignee' }, s.assignee ? `${s.assignee.name ?? 'Adı bulunamadı'} · ${formatStamp(s.assignee.at)}` : 'atanmadı')),
            s.canAssign && staff.length ? h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, who, go) : null,
            s.canAssign && !staff.length ? h('div', { class: 'mut', 'data-testid': 'ts-nostaff' }, noAcc ? 'Bakım kadrosundaki kişilerin KMI hesabı bağlı değil; atama için hesap gerekir.' : 'Bakım kadrosu tanımlı değil. Atama için bakım rolünde hesabı olan ya da bakım kadrosunda bir kişi gerekir.') : null,
            h('div', { 'data-testid': 'ts-impact' }, h('b', {}, 'Üretime etkisi: '), head),
            ...rows.map((r) => h('div', { 'data-testid': 'ts-wo', style: 'padding-left:10px;border-left:2px solid #334155' }, h('a', { href: passportHref('WORK_ORDER', r.id), style: 'color:#67e8f9' }, r.text), h('span', { class: 'mut' }, ` · ${r.lost}`))),
            hidden > 0 ? h('div', { class: 'mut' }, `${hidden} iş emrini görme yetkiniz yok.`) : null,
            rows.some((r) => r.lost.startsWith('en çok')) ? h('div', { class: 'mut', style: 'font-size:12px' }, '“En çok”: tezgâh hiç durmadan çalışsaydı hedef çevrimle çıkacak adet. Gerçek kayıp daha az olabilir.') : null,
            h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, btn('ts-label', 'ghost', 'İş emri etiketi', () => {
                document.querySelectorAll('[data-testid="ml-sheet"]').forEach((x) => x.replaceChildren()); // yalnız bu kaydın etiketi basılır
                sheet.replaceChildren(h('div', { style: 'min-width:0' }, renderLabel(ticketLabel(s), 'A4_SHEET'), btn('ts-print', 'okb', 'Yazdır', () => window.print())));
            }), h('span', { class: 'mut', style: 'font-size:12px;align-self:center' }, 'Okutulunca bu kayıt açılır; yetki vermez.'))));
    }
    void load();
    return { el, load };
}
/** Master 047.07 · Ölçüm cihazlarının kalibrasyonu: yalnız kişinin görebildiği varlıklar (sunucu süzer). Tarihi dolan ve sertifikası olmayan yazılır. */
export function calibrationRows(assets, today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })) {
    const soon = new Date(Date.parse(`${today}T00:00:00Z`) + 30 * 864e5).toISOString().slice(0, 10), rank = { EXPIRED: 0, SOON: 1, UNKNOWN: 2, VALID: 3 };
    return assets.filter((a) => a.calibration && a.lifecycle !== 'ARCHIVED').map((a) => {
        const until = a.calibration.valid_until ?? null, state = a.calibration.state === 'VALID' && until && until <= soon ? 'SOON' : a.calibration.state;
        return { id: a.id, name: [a.asset_code ?? a.code, a.name].filter(Boolean).join(' · '), state, until };
    }).sort((a, b) => (rank[a.state] ?? 2) - (rank[b.state] ?? 2) || String(a.until).localeCompare(String(b.until)));
}
const CAL_TR = { EXPIRED: ['Süresi doldu', 'bad'], SOON: ['30 gün içinde doluyor', 'warn'], UNKNOWN: ['Sertifika kaydı yok', 'warn'], VALID: ['Geçerli', 'ok'] };
export function createCalibrationPanel({ api }) {
    const out = h('div', { 'data-testid': 'cal-list' }, 'Okunuyor…');
    void (async () => {
        try {
            const rows = calibrationRows(await api.list());
            out.replaceChildren(...(rows.length ? rows.map((r) => h('div', { class: 'item', 'data-testid': 'cal-row', 'data-state': r.state }, h('span', { class: `pill ${(CAL_TR[r.state] ?? CAL_TR.UNKNOWN)[1]}` }, (CAL_TR[r.state] ?? CAL_TR.UNKNOWN)[0]), h('a', { href: `#/varlik?id=${encodeURIComponent(r.id)}`, class: 'grow', style: 'color:#67e8f9' }, r.name), h('span', { class: 'mut' }, r.until ? `bitiş ${r.until.split('-').reverse().join('.')}` : '')))
                : [h('div', { class: 'empty', 'data-testid': 'cal-none' }, 'Görebildiğiniz kayıtlı ölçüm cihazı yok.')]));
        }
        catch (e) {
            out.replaceChildren(h('div', { class: 'banner error' }, errorText(e)));
        }
    })();
    return h('div', { class: 'panel', 'data-testid': 'cal' }, h('h2', {}, 'Ölçüm cihazları ve kalibrasyon'), out);
}
