// r48 · Kroki düzenleme yardımcıları: ekran ve ağ bilmez, tek başına test edilir.
const r2 = (v) => Math.round(v * 100) / 100;
/** Nokta bina çevresinde kalır (dış kameralar için her yönde 3 m pay). */
export function clampPoint(x, y, W, D, pay = 3) { return { x: r2(Math.min(W + pay, Math.max(-pay, x))), y: r2(Math.min(D + pay, Math.max(-pay, y))) }; }
/** Açıyı -180…180 aralığına getirir (180 ile -180 aynı yön: 180 yazılır). */
export function normDeg(d) { const n = ((d + 180) % 360 + 360) % 360 - 180; return n === -180 ? 180 : n; }
/** Merkezden tutamağa bakış açısı (derece); adıma yuvarlanır. Çok yakında yön belirsizdir: eski açı kalır. */
export function angleTo(cx, cy, px, py, step = 5, eski = 0) { const dx = px - cx, dy = py - cy; if (Math.hypot(dx, dy) < 0.15) return eski; return normDeg(Math.round(Math.atan2(dy, dx) * 180 / Math.PI / step) * step); }
/** Ad kuralı: boşluklar sadeleşir, boş ad ve 40 karakterden uzun ad kaydedilmez. */
export function cleanName(v) { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); return s.length >= 1 && s.length <= 40 ? s : null; }
/** Krokide olmayan kameralar (CNC içi hariç), numara sırasıyla; arama ad ve numarada. */
export function unplacedList(cameras, placedIds, q = '') {
    const s = q.trim().toLocaleLowerCase('tr');
    return cameras.filter((c) => !placedIds.has(c.id) && c.category !== 'CNC_INTERNAL' && (!s || String(c.name).toLocaleLowerCase('tr').includes(s) || String(c.cameraNo ?? '') === s))
        .sort((a, b) => (a.cameraNo ?? 1e9) - (b.cameraNo ?? 1e9) || String(a.name).localeCompare(String(b.name), 'tr'));
}
/** Görünümü (viewBox) bir nokta etrafında yakınlaştırır; aşırı yakın/uzak sınırlıdır. */
export function zoomBox(vb, px, py, z, W) { const w = Math.min(W * 2.2, Math.max(5, vb[2] * z)), k = w / vb[2]; return [px - (px - vb[0]) * k, py - (py - vb[1]) * k, w, vb[3] * k]; }
