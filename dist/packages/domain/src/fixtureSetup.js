// KMI-020/021 — Fikstür kullanılabilirlik/bakım vadesi ve Setup föyü tamlığı/süre sapması. SAF fonksiyon; karar sunucudadır (fixture_* ve setup_sheet_* RPC'leri).
export const FX_STATE_TR = { FREE: 'KULLANILABİLİR', RESERVED: 'REZERVE', MAINTENANCE: 'BAKIMDA', RETIRED: 'EMEKLİ' };
export const MAINT_TR = { OK: 'bakım vadesi uygun', DUE_IN_RANGE: 'seçili aralıkta bakım vadesi doluyor', OVERDUE: 'BAKIM VADESİ GEÇMİŞ', NO_HISTORY: 'bakım kaydı yok — vade bilinmiyor', NO_INTERVAL: 'bakım aralığı tanımsız — vade bilinmiyor' };
export const KIND_TR = { FIXTURE: 'Fikstür', VISE: 'Mengene', JAW: 'Çene', PALLET: 'Palet', CLAMP: 'Bağlama aparatı', OTHER: 'Diğer' };
/** Fikstür için tekil QR içeriği (kod = FX-…): yalnız kimlik; yetki/yer bilgisi QR'da taşınmaz. */
export const fixtureQr = (f) => (f?.code ? `KMI:FIXTURE:${f.code}` : null);
export const fixtureWarnings = (f) => {
    const w = [];
    if (f.maintState === 'OVERDUE') w.push('bakım vadesi geçmiş: rezervasyon sunucuda reddedilir');
    if (f.maintState === 'DUE_IN_RANGE') w.push('aralık içinde bakım vadesi doluyor');
    if (f.maintState === 'NO_HISTORY' || f.maintState === 'NO_INTERVAL') w.push(MAINT_TR[f.maintState]);
    if (f.state === 'MAINTENANCE') w.push('bakımda — rezerve edilemez');
    return w;
};
/**
 * 020.05 hazırlık tamlığı: föy alanlarının doluluğu + süre sapması (föy planlı kurulum − rotadaki kurulum hedefi). Eksik alan adıyla söylenir; onaylı föy yoksa "föy yok".
 * sheet: {state, workOffset, zeroPoint, setupMinutesPlanned, fixtureId, machineId, instructions, visualDocumentId}; routingSetupMinutes: rota hedefi (null olabilir).
 */
export function setupCompleteness(sheet, routingSetupMinutes = null) {
    if (!sheet) return { state: 'NO_SHEET', missing: ['setup föyü'], deviationMin: null, text: 'Setup föyü yok' };
    const miss = [];
    if (!sheet.workOffset) miss.push('iş koordinatı (G54…)');
    if (!String(sheet.zeroPoint ?? '').trim()) miss.push('sıfır noktası tarifi');
    if (!(Number(sheet.setupMinutesPlanned) > 0)) miss.push('planlı kurulum süresi');
    if (!sheet.fixtureId) miss.push('fikstür');
    if (!sheet.visualDocumentId) miss.push('görsel');
    const dev = Number(sheet.setupMinutesPlanned) > 0 && Number(routingSetupMinutes) > 0 ? Math.round((Number(sheet.setupMinutesPlanned) - Number(routingSetupMinutes)) * 10) / 10 : null;
    const state = sheet.state === 'APPROVED' ? (miss.length ? 'APPROVED_INCOMPLETE' : 'READY') : sheet.state === 'DRAFT' ? 'DRAFT' : sheet.state;
    return { state, missing: miss, deviationMin: dev, text: state === 'READY' ? 'Onaylı ve tam' : state === 'DRAFT' ? 'Taslak — onay bekliyor' : state === 'APPROVED_INCOMPLETE' ? `Onaylı ama eksik: ${miss.join(', ')}` : state };
}
/** 020.07 Setup föyü baskı modeli: makine/operasyon/fikstür ilişkisi ve onay bilgisi; taslak ise baskıda filigran. */
export function setupSheetPrintModel({ sheet, product, machine, fixture }) {
    return {
        title: `Setup Föyü — ${product?.code ?? '?'} OP${sheet?.opNo ?? '?'}`,
        watermark: sheet?.state === 'APPROVED' ? null : 'TASLAK — ONAYSIZ',
        lines: [
            ['Ürün', `${product?.code ?? '—'} ${product?.name ?? ''}`.trim()], ['Operasyon', sheet?.opNo ? `OP${sheet.opNo}` : '—'], ['Makine', machine?.code ?? 'tanımsız'],
            ['Fikstür', fixture ? `${fixture.code} ${fixture.name}` : 'tanımsız'], ['İş koordinatı', sheet?.workOffset ?? '—'], ['Sıfır noktası', sheet?.zeroPoint ?? '—'],
            ['Planlı kurulum', sheet?.setupMinutesPlanned ? `${sheet.setupMinutesPlanned} dk` : '—'], ['Talimat', sheet?.instructions ?? '—'], ['Görsel / teknik doküman', sheet?.visualDocTitle ?? (sheet?.visualDocumentId ? 'bağlı (başlık okunamadı)' : 'bağlı değil')], ['Sürüm / durum', `v${sheet?.version ?? '?'} · ${sheet?.state ?? '?'}`],
        ],
        qr: sheet?.id ? `KMI:SETUP:${sheet.id}` : null,
    };
}
