// KMI r68 · Entegrasyon Merkezi (KMI-082.05 / 082.06). Her akışın gerçek son verisi, gecikmesi, hatası; GEÇKO için gün gün karşılaştırma.
// Durumu sunucu belirler (integration_center). Okunamayan durum "sorun yok" diye gösterilmez. Cihaz kanıt listesi (madde 40–42) altta durur.
import { h, mount } from '../../../../packages/ui/src/h.js';
import { humanError } from '../errorText.js';
import { ageText } from '../pulseCases.js';
const REFUSAL_TR = { 'FORBIDDEN: DEVICE_MANAGE': 'Bu işlem için cihaz yönetimi yetkisi gerekir.', MACHINE_REQUIRED: 'CNC kontrol ünitesi bir tezgâha bağlanmalı.',
    MACHINE_NOT_FOUND: 'Bu makine kodu kayıtlı değil.', NAME_REQUIRED: 'Cihaz adı en az 3 karakter olmalı.' };
const errText = (e) => { const m = e instanceof Error ? e.message : String(e); return REFUSAL_TR[m] ?? humanError(m, e?.code); };
export const STATE_TR = { OK: ['Güncel', 'ok'], STALE: ['Gecikmiş', 'warn'], FAILING: ['Hatalı', 'bad'], NOT_CONNECTED: ['Veri gelmedi', 'warn'] };
/** Neden ve ne yapılmalı. */
export const REASON_TR = {
    AUTH: ['Karşı sistem KMI’nin giriş bilgisini kabul etmiyor.', 'GEÇKO’da KMI’nin kullandığı hesabın açık olduğunu doğrulayın. Bilgi değiştiyse sunucudaki gizli ayar da yenilenmeli; şifreyi KMI’ye ya da sohbete yazmayın.'],
    SERVER: ['Karşı sunucu hata veriyor.', 'Kendiliğinden düzelmezse GEÇKO desteğini arayın.'],
    NETWORK: ['Karşı sunucuya ulaşılamıyor.', 'Kendiliğinden düzelmezse GEÇKO desteğini arayın.'],
    RATE: ['Karşı sistemin istek sınırına takıldı.', 'Bir süre sonra kendiliğinden düzelmeli; sürerse GEÇKO desteğini arayın.'],
    OTHER: ['Çekim hata veriyor.', 'Sistem yöneticisi çekim kaydını incelemeli.'],
    JOB_SILENT: ['Zamanlanmış iş çalışmıyor.', 'Sistem yöneticisi zamanlanmış işi kontrol etmeli.'],
    ROWS_WAITING: ['Gelen kayıtlar KMI defterine aktarılmamış.', 'Giriş-Çıkış ekranında “Şimdi eşitle” deneyin.'],
    NEVER: ['Henüz hiç veri gelmedi.', 'Kurulumun tamamlandığını kontrol edin.'],
    COLLECTOR_SILENT: ['Tezgâhı okuyan bilgisayardan haber yok.', 'Bilgisayarın açık ve ağa bağlı olduğunu kontrol edin.'],
    COLLECTOR_DISABLED: ['Tezgâhı okuyan toplayıcı kapatılmış.', 'Bilerek kapatılmadıysa yeniden açılmalı.'],
    MACHINE_UNREACHABLE: ['Okuyan bilgisayar çalışıyor ama tezgâha ulaşamıyor.', 'Tezgâh kapalıysa normaldir. Açıksa ağ kablosunu ve tezgâhın ağ ayarını kontrol edin.'],
    READER_SILENT: ['Mesajları okuyan bilgisayardan haber yok.', 'Mac’in açık, WhatsApp’ın çalışır olduğunu kontrol edin.'],
    FORMAT_CHANGED: ['Mesaj dosyasının biçimi değişmiş; okuma güvenlik için durdu.', 'Okuyucunun güncellenmesi gerekir.'],
    NO_ACCESS: ['Mesaj dosyası okunamıyor.', 'Mac’te okuyucunun dosya izni yenilenmeli.'],
};
const IMPORT_TR = { ORDER: ['Müşteri siparişi', '#/siparisler'], MASTER: ['Ana veri', '#/ana-veri-aktarim'], PERSONNEL: ['Personel', '#/personel-aktarim'], COMPETENCY: ['Yetkinlik', '#/yetkinlik-aktarim'], COST: ['Maliyet', '#/maliyet'] };
const REJECT_TR = { AUTH_FAILED: 'kimliği doğrulanmayan gönderi', DEVICE_NOT_REGISTERED: 'kayıtlı olmayan cihaz' };
const stamp = (t) => { const d = new Date(t ?? NaN); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const trDay = (d) => String(d).slice(0, 10).split('-').reverse().join('.');
const ago = (t, now) => { const a = ageText(t, now); return a === 'az önce' || a === 'süre bilinmiyor' ? a : `${a} önce`; };
/** GEÇKO'nun bir günü: [yazı, ton]. Çekimi başarısız gün asla "kayıt yok" diye okunmaz. */
export function dayText(d) {
    const left = d.source - d.copied - d.noCard;
    if (d.source === 0) return d.okRuns > 0 ? ['Kayıt yok', ''] : d.failedRuns > 0 ? [`Veri alınamadı · ${d.failedRuns} başarısız deneme`, 'bad'] : ['Çekim yapılmadı', 'warn'];
    const x = [`${d.source} kayıt`]; let tone = 'ok';
    if (d.noCard > 0) x.push(`${d.noCard} kaydın kart numarası yok`);
    if (d.failedRuns >= 4) { x.push(`${d.failedRuns} deneme başarısız, gün eksik olabilir`); tone = 'warn'; }
    if (left > 0) { x.push(`${left} kayıt KMI’ye aktarılmadı`); tone = 'bad'; }
    return [x.join(' · '), tone];
}
const CSS = `
.entm{max-width:980px;margin:0 auto;color:#e8eefc;padding:0 2px}.entm h1{font-size:20px;margin:0 0 4px;color:#fff}.entm h2{font-size:16px;margin:20px 0 8px;color:#fff}.entm .sub,.entm .mut{color:#9fb0cf;font-size:13px;margin:0;overflow-wrap:anywhere}
.entm .sum{border-radius:12px;padding:12px 14px;margin:12px 0;font-weight:800;background:#14532d;color:#dcfce7}.entm .sum.bad{background:#7f1d1d;color:#fee2e2}.entm .sum.warn{background:#78350f;color:#fef3c7}
.entm .f{border:1px solid #243452;border-left:6px solid #22c55e;border-radius:14px;background:#0f1a30;padding:12px 14px;margin:10px 0}.entm .f.bad{border-left-color:#ef4444}.entm .f.warn{border-left-color:#f59e0b}
.entm .t{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}.entm .t b{font-size:16px;color:#fff;overflow-wrap:anywhere}
.entm .p{border-radius:999px;padding:4px 10px;font-size:13px;font-weight:800;background:#1e293b;color:#e2e8f0}.entm .p.ok{background:#14532d;color:#dcfce7}.entm .p.warn{background:#78350f;color:#fef3c7}.entm .p.bad{background:#7f1d1d;color:#fee2e2}
.entm .why{margin:8px 0 0;font-size:15px;font-weight:700;color:#fff}.entm .do{margin:4px 0 0;font-size:14px;color:#cbd5e1}.entm .f .mut{margin-top:6px}
.entm details{border:1px solid #243452;border-radius:12px;background:#0f1a30;margin:10px 0;padding:0 14px}.entm summary{cursor:pointer;box-sizing:border-box;min-height:44px;line-height:20px;padding:12px 0;font-weight:700;color:#e2e8f0}
.entm ul{list-style:none;margin:0;padding:0 0 10px}.entm li{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;border-top:1px solid #1e2c48;padding:9px 0;font-size:14px;overflow-wrap:anywhere}.entm li>b{min-width:92px;color:#fff}.entm li .bad{color:#fca5a5;font-weight:700}.entm li .warn{color:#fcd34d}
.entm li a{color:#93c5fd;display:inline-flex;align-items:center;min-height:44px;min-width:92px;font-weight:700}.entm form{display:flex;flex-wrap:wrap;gap:8px;padding-bottom:12px}
.entm input,.entm select{flex:1 1 180px;min-width:0;min-height:44px;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0b1222;color:#fff;padding:8px 10px;font-size:16px}
.entm button{min-height:44px;padding:0 16px;border-radius:10px;border:0;background:#1d4ed8;color:#fff;font-weight:800;font-size:14px;cursor:pointer}.entm .msg{border-radius:12px;padding:10px 14px;margin:10px 0;font-weight:700;background:#14532d;color:#dcfce7}.entm .msg.bad{background:#7f1d1d;color:#fee2e2}`;
function feedCard(f, now) {
    const [st, tone] = STATE_TR[f.state] ?? ['Bilinmiyor', 'warn'], why = f.reason ? REASON_TR[f.reason] ?? REASON_TR.OTHER : null;
    const line = [f.lastDataAt ? `Son veri ${stamp(f.lastDataAt)} (${ago(f.lastDataAt, now)})` : 'Son veri yok',
        f.lastTryAt && f.state !== 'OK' ? `${f.kind === 'GECKO' ? 'son deneme' : 'bilgisayardan son haber'} ${stamp(f.lastTryAt)}` : null,
        f.failures > 0 ? `${f.failures} başarısız deneme` : null].filter(Boolean).join(' · ');
    return h('article', { class: `f ${tone}`, 'data-testid': 'ic-feed', 'data-code': f.code, 'data-state': f.state },
        h('div', { class: 't' }, h('b', {}, f.title), h('span', { class: `p ${tone}` }, st)),
        why ? h('p', { class: 'why' }, why[0]) : null, why ? h('p', { class: 'do' }, why[1]) : null,
        f.code === 'GECKO_SOURCE' && f.state !== 'OK' ? h('p', { class: 'do' }, 'Bu sürede giriş-çıkış listesi eksiktir; boş liste “kimse gelmedi” demek değildir.') : null,
        h('p', { class: 'mut' }, line));
}
function daysPanel(days) {
    const rows = days.map((d) => [d, ...dayText(d)]), lost = rows.filter((r) => r[2] === 'bad').length;
    return h('details', { 'data-testid': 'ic-days', ...(lost ? { open: '' } : {}) },
        h('summary', {}, lost ? `GEÇKO gün gün · son ${days.length} günün ${lost} gününde veri eksik` : `GEÇKO gün gün · son ${days.length} gün`),
        h('ul', {}, ...rows.map(([d, text, tone]) => h('li', { 'data-testid': 'ic-day', 'data-tone': tone }, h('b', {}, trDay(d.day)), h('span', { class: tone }, text)))));
}
function importsPanel(imports) {
    return h('details', { 'data-testid': 'ic-imports' }, h('summary', {}, `Dosyadan aktarımlar · ${imports.reduce((a, i) => a + i.waiting, 0)} kayıt karar bekliyor`),
        h('ul', {}, ...imports.map((i) => {
            const [t, href] = IMPORT_TR[i.code] ?? [i.code, null];
            return h('li', { 'data-testid': 'ic-import' }, href ? h('a', { href }, t) : h('b', {}, t), h('span', {}, i.batches ? `${i.batches} aktarım · son ${stamp(i.lastAt)}` : 'Aktarım yapılmadı'),
                i.waiting ? h('span', { class: 'warn' }, `${i.waiting} kayıt karar bekliyor`) : null);
        })));
}
export async function renderDevicesScreen(container, api, state = {}) {
    if (!state.notice) mount(container, h('div', { class: 'entm' }, h('style', {}, CSS), h('h1', {}, 'Entegrasyon Merkezi'), h('p', { class: 'sub' }, 'Yükleniyor…')));
    const read = async (fn) => { try { return [await fn(), null]; } catch (e) { return [null, errText(e)]; } };
    const [[c, cErr], [hl, hErr]] = await Promise.all([read(api.center), read(api.health)]);
    const feeds = c?.feeds ?? [], bad = feeds.filter((f) => f.state !== 'OK'), tone = bad.some((f) => f.state === 'FAILING') ? 'bad' : bad.length ? 'warn' : '';
    const kind = h('select', { 'aria-label': 'Cihaz türü', 'data-testid': 'dev-kind' }, ...(hl?.integrations ?? []).map((k) => h('option', { value: k.code }, k.titleTr)));
    const name = h('input', { type: 'text', 'aria-label': 'Cihaz adı', 'data-testid': 'dev-name', placeholder: 'Cihaz adı' });
    const machine = h('input', { type: 'text', 'aria-label': 'Makine kodu', 'data-testid': 'dev-machine', placeholder: 'Makine kodu (CNC için zorunlu)' });
    const msg = h('div', { role: 'alert', 'data-testid': 'dev-error', class: 'msg bad', hidden: '' });
    const reg = async (e) => {
        e.preventDefault();
        try { await api.register(kind.value, name.value, machine.value.trim() || null, null); void renderDevicesScreen(container, api, { notice: 'Cihaz kaydedildi. Bağlantı kurulmadı; kanıt bekliyor.' }); }
        catch (x) { msg.textContent = errText(x); msg.hidden = false; }
    };
    const evidence = (k) => h('details', { 'data-testid': 'dev-integration', 'data-code': k.code, 'data-status': k.status },
        h('summary', {}, `${k.titleTr} · ${k.status === 'BLOCKED_DEVICE_EVIDENCE' ? 'kanıt bekliyor' : 'kanıt kaydedildi'}${k.devices ? ` · ${k.devices} cihaz` : ''}`),
        h('ul', {}, k.code === 'CNC_CONTROLLER' && feeds.some((f) => f.kind === 'CNC') ? h('li', { 'data-testid': 'ic-cnc-note' }, 'Haas tezgâhlarından okuma ayrı toplayıcıyla çalışıyor (yukarıda). Aşağıdaki liste diğer kontrol üniteleri içindir.') : null,
            ...k.evidenceNeeded.map((x) => h('li', { 'data-testid': 'dev-needed' }, x)), k.evidenceRef ? h('li', {}, `Kanıt: ${k.evidenceRef}`) : null));
    mount(container, h('div', { class: 'entm', 'data-testid': 'ic-root' }, h('style', {}, CSS), h('h1', { 'data-testid': 'dev-heading' }, 'Entegrasyon Merkezi'),
        h('p', { class: 'sub' }, 'Dışarıdan gelen verilerin gerçek durumu. Uzun süren kesinti Bildirimler’e de düşer; düzelince kendiliğinden kapanır.'),
        state.notice ? h('div', { class: 'msg', 'data-testid': 'dev-notice' }, state.notice) : null,
        cErr ? h('div', { class: 'sum bad', 'data-testid': 'ic-error' }, `Akışların durumu okunamadı; “sorun yok” anlamına gelmez. ${cErr}`)
            : h('div', { class: `sum ${tone}`, 'data-testid': 'ic-summary' }, bad.length ? `${feeds.length} akışın ${bad.length} tanesinde sorun var` : `${feeds.length} akışın hepsi güncel`),
        ...feeds.map((f) => feedCard(f, c.now)), c ? daysPanel(c.geckoDays) : null, c ? importsPanel(c.imports) : null,
        c?.cncRejects.length ? h('details', { 'data-testid': 'ic-rejects' }, h('summary', {}, `Reddedilen CNC gönderileri · son 30 günde ${c.cncRejects.reduce((a, r) => a + r.count, 0)}`),
            h('ul', {}, ...c.cncRejects.map((r) => h('li', {}, h('span', {}, `${r.count} ${REJECT_TR[r.reason] ?? 'geçersiz gönderi'} · son ${stamp(r.lastAt)}`))))) : null,
        h('h2', {}, 'Cihaz bağlantı kanıtları'),
        hErr ? h('div', { class: 'msg bad', 'data-testid': 'dev-load-error' }, hErr) : h('p', { class: 'mut' }, 'Üretici belgesi ve örnek çıktı gelmeden bu cihazlar için bağlantı yazılmaz. Cihaz mesajı KMI kaydını değiştirmez.'),
        ...(hl?.integrations ?? []).map(evidence),
        hl?.devices.length ? h('details', {}, h('summary', {}, `Kayıtlı cihazlar · ${hl.devices.length}`), h('ul', {}, ...hl.devices.map((d) => h('li', { 'data-testid': 'dev-device' }, h('b', {}, d.name),
            h('span', {}, `${d.machine ? `tezgâh ${d.machine} · ` : ''}seri no ${d.serialNo ?? 'okunmadı'} · bekletilen ${d.messages} mesaj · deneme ${d.simulatedMessages} (canlı değil)`))))) : null,
        hl ? h('details', { 'data-testid': 'dev-register' }, h('summary', {}, 'Cihaz kaydet (sistem yöneticisi)'), h('form', { onSubmit: reg }, kind, name, machine, h('button', { type: 'submit', 'data-testid': 'dev-save' }, 'Kaydet')), msg) : null));
}
