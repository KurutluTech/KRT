// r42 · Kamera Merkezi: anlık kare havuzu + yazı bantlarını kesen yerleşim. Ekran dosyasından ayrı tutulur ki ağsız test edilsin.
import { cropRect } from './cameraModel.js';

/** Canlı açılmayan kutuların hepsini TEK havuz sırayla yeniler: 40 kutu köprüye aynı anda yüklenmez, biletler toplu alınır.
 *  item: {id, load(ticket) → Promise<bool>, denied(status)}. Yetki kaldırılınca (403) kutu havuzdan çıkar. */
export function createSnapshotPool({ fetchTickets, parallel = 2, minRoundMs = 5000, ticketMs = 30000, now = () => Date.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), isPaused = () => false }) {
    const items = new Map(); let running = false, stopped = false; const tk = new Map();
    async function round() {
        const need = [...items.keys()].filter((id) => !tk.has(id) || now() - tk.get(id).at > ticketMs);
        if (need.length) {
            const r = await fetchTickets(need);
            for (const id of need) { const x = r.get(id); if (x?.ok) tk.set(id, { t: x.ticket, at: now() }); else { tk.delete(id); const it = items.get(id); if (x?.status === 403) items.delete(id); it?.denied(x?.status ?? 0); } }
        }
        const queue = [...items.entries()].filter(([id]) => tk.has(id));
        const worker = async () => { for (let e = queue.shift(); e && !stopped; e = queue.shift()) { const [id, it] = e; if (items.get(id) !== it) continue; const t = tk.get(id); if (!t || now() - t.at > ticketMs + 10000) continue; let ok = false; try { ok = await it.load(t.t); } catch { ok = false; } if (!ok) tk.delete(id); } };
        await Promise.all(Array.from({ length: parallel }, worker));
    }
    async function loop() {
        if (running) return; running = true;
        while (!stopped && items.size) { if (isPaused()) { await wait(1000); continue; } const t0 = now(); try { await round(); } catch { /* ağ hatası: sonraki turda yeniden */ } if (!stopped) await wait(Math.max(500, minRoundMs - (now() - t0))); }
        running = false;
    }
    return { add(id, it) { items.set(id, it); if (!stopped) setTimeout(() => void loop(), 0); return () => { if (items.get(id) === it) items.delete(id); }; }, stop() { stopped = true; items.clear(); tk.clear(); }, get size() { return items.size; } };
}

/** Görüntüyü çerçeveye yerleştirir; üst/alt yazı bandını çerçevenin dışında bırakır. getCrop() → {t,b} yüzde. */
export function attachCrop(box, frame, media, getCrop) {
    const apply = () => {
        const r = cropRect(box.clientWidth, box.clientHeight, media.videoWidth || media.naturalWidth || 0, media.videoHeight || media.naturalHeight || 0, getCrop());
        if (!r) return;
        Object.assign(frame.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
        Object.assign(media.style, { left: '0', top: `${r.mediaTop}px`, width: '100%', height: `${r.mediaHeight}px` });
        frame.classList.add('ready');                                  // boyut bilinmeden görüntü gösterilmez: yazılar bir an bile görünmez
    };
    for (const ev of ['loadedmetadata', 'resize', 'load']) media.addEventListener(ev, apply);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(apply) : null; ro?.observe(box);
    return { apply, dispose: () => ro?.disconnect() };
}
