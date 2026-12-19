// Canlı görüntü oturumu: bilet alır, görüntüyü açar, süresi dolmadan yeniler, YETKİ İPTALİNDE görüntüyü keser.
// Saat, ağ ve görüntü öğesi dışarıdan verilir → ağ/saat olmadan test edilir.
import { ticketErrorText } from './cameraModel.js';
export function createLiveSession(deps) {
    const { fetchTicket, gatewayUrl, streamExtra = '', setSource, renew, onState, schedule = (fn, ms) => setTimeout(fn, ms), cancel = (t) => clearTimeout(t), maxRetries = 3 } = deps;
    let timer = null, stopped = false, retries = 0, current = null;
    const state = (s, extra = {}) => { try { onState?.({ state: s, ...extra }); } catch { /* arayüz hatası oturumu bozmaz */ } };
    const stop = (s = 'STOPPED', extra = {}) => { stopped = true; if (timer) cancel(timer); timer = null; try { setSource(null); } catch { /* */ } state(s, extra); };
    async function start() {
        if (stopped) return;
        state('CONNECTING');
        const r = await fetchTicket();
        if (stopped) return;
        if (!r.ok) { const e = ticketErrorText(r.status); stop(e.code === 'DENIED' ? 'REVOKED' : 'ERROR', { reason: e.code, text: e.text }); return; }
        current = r.ticket;                                // r42: sayaç burada SIFIRLANMAZ; köprü akışı reddederse (429) sonsuz bilet döngüsü olurdu. İlk başarılı yenilemede sıfırlanır.
        setSource(`${gatewayUrl}/v1/stream.mp4?t=${encodeURIComponent(r.ticket)}${streamExtra}`);
        state('LIVE');
        loop(r.renewAfter ?? 20);
    }
    function loop(sec) {
        timer = schedule(async () => {
            if (stopped) return;
            const r = await fetchTicket();
            if (stopped) return;
            if (!r.ok) {                                   // 403 → yetki kaldırıldı: görüntü HEMEN kesilir
                if (r.status === 0 || r.status >= 500) { retries++; if (retries > maxRetries) { const e = ticketErrorText(r.status); stop('ERROR', { reason: e.code, text: e.text }); return; } loop(5); return; }
                const e = ticketErrorText(r.status); stop(r.status === 403 ? 'REVOKED' : 'ERROR', { reason: e.code, text: e.text }); return;
            }
            current = r.ticket; retries = 0;
            try { const ok = await renew(r.ticket); if (ok === false) { stop('REVOKED', { reason: 'DENIED', text: ticketErrorText(403).text }); return; } } catch { /* köprüye ulaşılamadı: bilet kısa ömürlü, süre dolunca köprü keser */ }
            loop(r.renewAfter ?? 20);
        }, sec * 1000);
    }
    /** Video öğesi hata verirse (köprü bağlantıyı kopardı): yeni biletle bir kez daha dener; yetki yoksa bilet verilmez → REVOKED. */
    async function onStreamError() {
        if (stopped) return;
        retries++;
        if (retries > maxRetries) { stop('ERROR', { reason: 'STREAM', text: 'Görüntü bağlantısı koptu.' }); return; }
        if (timer) cancel(timer);
        if (retries > 1) { state('CONNECTING'); timer = schedule(() => void start(), (retries - 1) * 1500); return; }
        await start();
    }
    return { start, stop: () => stop('STOPPED'), onStreamError, get state() { return { stopped, current }; } };
}

/** Canlı yayın durdu mu? Köprü bağlantıyı keserse (yetki iptali, süre dolumu) tarayıcı hata vermeden son karede donabilir.
 *  İki ardışık ölçümde currentTime ilerlemediyse `onStall` çağrılır → yeni bilet istenir; yetki yoksa bilet verilmez ve görüntü anında "iptal" ekranına döner. */
export function watchStall(video, onStall, { everyMs = 2000, strikes = 2, isAlive = () => video.isConnected, timer = { set: (f, ms) => setInterval(f, ms), clear: (i) => clearInterval(i) } } = {}) {
    let last = -1, n = 0;
    const id = timer.set(() => {
        if (!isAlive()) { timer.clear(id); return; }
        if (!video.getAttribute('src') || video.paused && video.readyState < 2) { n = 0; last = -1; return; }
        const t = video.currentTime;
        if (t === last) { n++; if (n >= strikes) { n = 0; last = -1; onStall(); } } else { n = 0; last = t; }
    }, everyMs);
    return () => timer.clear(id);
}

/** iPhone gibi canlı video oynatamayan cihazlar için: saniyede bir yenilenen kare. Her ~8 sn'de bilet yeniden alınır;
 *  bilet verilmezse (yetki iptali) kare kaldırılır ve oturum durur — canlı videoyla aynı iptal davranışı. */
export function createSnapshotSession(deps) {
    const { fetchTicket, frameUrl, setImage, onState, everyMs = 1000, ticketEveryMs = 8000, now = () => Date.now(), schedule = (fn, ms) => setTimeout(fn, ms), cancel = (t) => clearTimeout(t) } = deps;
    let stopped = false, timer = null, tk = null, tkAt = 0;
    const st = (s, extra = {}) => { try { onState?.({ state: s, ...extra }); } catch { /* */ } };
    const end = (s, extra) => { stopped = true; if (timer) cancel(timer); timer = null; try { setImage(null); } catch { /* */ } st(s, extra); };
    async function tick() {
        if (stopped) return;
        if (!tk || now() - tkAt >= ticketEveryMs) {
            const r = await fetchTicket(); if (stopped) return;
            if (!r.ok) { const e = ticketErrorText(r.status); if (r.status === 0 || r.status >= 500) { st('CONNECTING'); } else { end(e.code === 'DENIED' ? 'REVOKED' : 'ERROR', { reason: e.code, text: e.text }); return; } }
            else { tk = r.ticket; tkAt = now(); }
        }
        if (tk) { setImage(frameUrl(tk) + `&_=${now()}`); st('LIVE'); }
        timer = schedule(tick, everyMs);
    }
    return { start: () => { st('CONNECTING'); void tick(); }, stop: () => end('STOPPED'), onImageError: () => { tkAt = 0; } };
}
