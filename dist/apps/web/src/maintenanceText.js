// KMI r47 · bakım kayıtlarının Türkçe adları (tek yer)
export const TICKET_TR = { OPEN: ['Açık', 'bad'], IN_PROGRESS: ['Onarımda', 'warn'], TEST_PENDING: ['Yetkili test bekliyor', 'info'], RETURNED_TO_SERVICE: ['Servise döndü', 'ok'], CLOSED: ['Kapalı', ''] };
export const KIND_TR = { FAULT: 'Arıza', PLANNED: 'Planlı bakım', INSPECTION: 'Muayene' };
export const SEV_TR = { LOW: ['Düşük', ''], MEDIUM: ['Orta', 'warn'], HIGH: ['Yüksek', 'bad'], CRITICAL: ['Kritik', 'bad'] };
export const MACHINE_TR = { UP: ['Üretimde / Hazır', 'ok'], HOLD: ['Beklemede', 'warn'], DOWN: ['Arıza / Duruş', 'bad'], MAINTENANCE: ['Bakımda', 'info'] };
export const WAITING_TR = { PART: 'Parça bekliyor', SERVICE: 'Servis bekliyor', NEXT_STOP: 'Uygun duruş bekliyor' };
export const PHASE_TR = { BEFORE: 'Önce', DURING: 'Sırasında', AFTER: 'Sonra' };
export const phaseForStatus = (s) => (s === 'OPEN' ? 'BEFORE' : s === 'IN_PROGRESS' ? 'DURING' : 'AFTER');
