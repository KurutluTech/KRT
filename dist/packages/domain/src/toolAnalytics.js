// MASTER 029 — Takımhane analitiği: saf mantık. Sayılar sunucudan gelir; burada pay/sıralama/öneri metni üretilir, veri uydurulmaz.
export const ANALYTICS_PERIODS = [30, 90, 180, 365];
/** Pareto: yalnız tüketimi olan tipler; pay ve birikimli pay. A = birikimli payın %80'ine kadar olan tipler (ilk tip her zaman A). */
export function toolPareto(types) {
    const rows = (types ?? []).filter((t) => t.consumed > 0).sort((a, b) => b.consumed - a.consumed || a.toolType.localeCompare(b.toolType, 'tr'));
    const total = rows.reduce((a, t) => a + t.consumed, 0);
    let before = 0;
    return rows.map((t) => {
        const r = { toolType: t.toolType, consumed: t.consumed, share: t.consumed / total, cumulative: (before + t.consumed) / total, top: before / total < 0.8 };
        before += t.consumed;
        return r;
    });
}
export function minutesText(m) {
    const n = Math.round(Number(m) || 0);
    return n < 60 ? `${n} dk` : `${Math.floor(n / 60)} sa${n % 60 ? ` ${n % 60} dk` : ''}`;
}
export const pct = (v) => `%${Math.round(v * 100)}`;
/** Tüketim uyarısı: geçmiş yetersizse "normal" denmez, bilinmiyor denir. */
export function consumptionState(t) {
    if (t.abnormal === null || t.abnormal === undefined) return { code: 'UNKNOWN', label: 'Karşılaştırma için geçmiş yetersiz', tone: '' };
    return t.abnormal ? { code: 'ABNORMAL', label: `Anormal: son 30 günde ${t.last30}, normalde ${String(t.normal30).replace('.', ',')}`, tone: 'bad' } : { code: 'NORMAL', label: 'Normal', tone: 'ok' };
}
export const PRICE_KIND_TR = { UNIT_ERROR: ['Birim/ondalık hatası olabilir', 'bad'], HIGH: ['Alışılandan yüksek', 'warn'], LOW: ['Alışılandan düşük', 'warn'] };
/** Öneriler yalnız kayıtlı sayılardan doğar; her biri dayanağını yazar. Kayıt azsa öneri üretilmez. */
export function toolSuggestions(a) {
    const out = [];
    for (const t of a.types ?? []) {
        if (t.breaks >= 3 && t.breaks > t.worn) out.push({ kind: 'BREAK', text: `${t.toolType}: aşınmadan çok kırılıyor. Kesme şartı, bağlama boyu ve tutucuyu kontrol edin.`, basis: `${t.breaks} kırılma, ${t.worn} aşınma bildirimi` });
        if (t.abnormal) out.push({ kind: 'ABNORMAL', text: `${t.toolType}: tüketim arttı. Son değişimleri ve kullanılan programı inceleyin.`, basis: `son 30 gün ${t.last30}, normalde ${String(t.normal30).replace('.', ',')}` });
    }
    for (const w of a.waiting ?? []) if (w.stops >= 3) out.push({ kind: 'WAIT', text: `${w.machineCode}: takım yüzünden sık bekliyor. Sıradaki işin takımlarını önceden hazırlayın.`, basis: `${w.stops} bekleme, ${minutesText(w.minutes)}` });
    return out;
}
