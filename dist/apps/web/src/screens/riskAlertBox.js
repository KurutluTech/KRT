// r28 · KMI-017.05/.07 — Sunucu taraması (pg_cron) tarafından üretilen termin risk uyarılarının gösterimi. Ekran YAZMAZ-hesaplamaz: uyarıyı sunucu üretir; burada yalnız okunur,
// "ilgilen" (ilgilenme notu) ve LATE için "yönetim görevi aç" (yetkili kişi eylemi; aynı görev tekrar açılmaz). Termin/kapasite/operasyon süresi DEĞİŞMEZ.
import { h } from '../../../../packages/ui/src/h.js';
import { errorText } from '../errorText.js';
export const LEVEL_TR = { 1: 'Bildirim', 2: 'Tırmandı (seviye 2)', 3: 'Üst düzey tırmanma (seviye 3)' };
export const STATE_TR = { LATE: 'GECİKME', TIGHT: 'SIKIŞIK', UNKNOWN_INPUT: 'HESAPLANAMIYOR' };
const day = (x) => (x ? String(x).slice(0, 16).replace('T', ' ') : '—');
export function drawAlertCard(al, api, reload) {
    const causes = Array.isArray(al.causes) ? al.causes : [];
    const note = h('input', { placeholder: 'İlgilenme notu (en az 3 karakter)', 'data-testid': 'ra-note', style: 'margin-right:6px' });
    const run = (fn) => async () => { try { await fn(); await reload(); } catch (e) { box.prepend(h('div', { class: 'banner bad' }, errorText(e))); } };
    const level = Number(al.escalationLevel ?? 1);
    const box = h('div', { class: 'card', 'data-testid': 'ra-card', 'data-level': String(level), 'data-state': al.riskState, style: 'margin:6px 0;padding:8px' },
        h('span', { class: level >= 2 ? 'chip bad' : 'chip warn' }, `${STATE_TR[al.riskState] ?? al.riskState} · ${LEVEL_TR[level] ?? `seviye ${level}`}`),
        ` ilk görülme ${day(al.firstSeenAt)} · son tarama ${day(al.lastSeenAt)} · ${al.seenCount ?? 1}. tarama`,
        causes.length ? h('div', { class: 'mut' }, `Nedenler: ${causes.join(' · ')}`) : h('div', { class: 'mut' }, 'Neden listesi boş (eksik veri nedeniyle hesaplanamıyor olabilir).'),
        al.acknowledgedAt ? h('div', { class: 'mut', 'data-testid': 'ra-acked' }, `İlgilenildi ${day(al.acknowledgedAt)}: ${al.ackNote ?? ''} (tırmandırma durdu)`) : (api.alertAck ? h('div', {}, note, h('button', { type: 'button', class: 'ghost', 'data-testid': 'ra-ack', onClick: run(() => api.alertAck(al.id, note.value)) }, 'İlgileniyorum')) : null),
        al.riskState === 'LATE' ? (al.taskId ? h('div', { class: 'mut', 'data-testid': 'ra-task' }, 'Yönetim görevi bağlı: Görevler ekranında.') : (api.alertTaskOpen ? h('button', { type: 'button', class: 'ghost', 'data-testid': 'ra-task-open', onClick: run(() => api.alertTaskOpen(al.id)) }, 'Yönetim görevi aç') : null)) : null);
    return box;
}
