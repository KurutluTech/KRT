// KMI r59 · 058 raf yeri, FIFO ve sayım (saf hesap). Kurallar sunucudadır (stock_count_*); buradaki hesap yalnız ekrana yazılır.
import { parsePrice } from './supplierRfq.js';
export const STATE_TR = { WIP: 'Ara stok', FG: 'Bitmiş', AVAILABLE: 'Kullanılabilir', RESERVED: 'Ayrıldı', STAGED: 'Sevke hazır', HOLD: 'Beklemede (HOLD)' };
/** Adet: "12", "12,5", "1.234,5"; boş → null; okunamayan veya belirsiz ("1.234") → NaN. Sıfır geçerlidir (rafta yok). */
export const parseQty = parsePrice;
/** Her hammadde için ilk kullanılacak lot: kullanılabilir durumda, serbest adedi olan en eski lot. Sayımı süren lot (adedi gizli) önerilmez. */
export function fifoFirst(lots) {
    const first = new Map();
    for (const l of lots)
        if (l.kind === 'RAW' && l.state === 'AVAILABLE' && l.onHand != null && l.onHand - l.reserved > 0 && (!first.has(l.item) || first.get(l.item).createdAt > l.createdAt))
            first.set(l.item, l);
    return new Set([...first.values()].map((l) => l.id));
}
export const lineDiff = (l) => (l.counted == null || l.expected == null ? null : Number(l.counted) - Number(l.expected));
/** Gönderilebilir mi? null = evet; değilse ekrana yazılacak neden. */
export function submitBlock(count) {
    const missing = count.lines.filter((l) => l.counted == null).length, noNote = count.lines.filter((l) => lineDiff(l) && (l.note ?? '').trim().length < 5).length;
    return missing ? `${missing} lot henüz sayılmadı.` : noNote ? `${noNote} farkın açıklaması yok (en az 5 karakter).` : null;
}
/** Sayımı açan, sayan veya gönderen kişi farka karar veremez. */
export const isCounter = (count, line, me) => [count.openedBy, count.submittedBy, line.countedBy].includes(me);
