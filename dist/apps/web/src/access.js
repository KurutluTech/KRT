export const NO_ACCESS = { linked: false, roles: [], actions: [], economics: false, owner: false };
export const OPEN_RULES = {
    // r26: Kamera Merkezi — menüde yalnız sunucunun camera_my_access'inin "izleyebilir" dediği kişiye görünür. Yalnız gezinme; her kamera ve bilet sunucuda yeniden kontrol edilir.
    '/kameralar': { camera: true },
    '/ekonomi': { economics: true },
    '/maliyet': { economics: true },
    // D-007: the APPLICATION screen is separate from economic data. Seeing it grants nothing (the server decides); only ADMIN is offered it.
    '/ekonomi-basvuru': { roles: ['ADMIN'] },
    '/alacaklar': { any: ['ACCOUNTING_MUTATION'], economics: true },
    '/uretim': { any: ['WORK_ORDER_ASSIGN_MACHINE', 'WORK_ORDER_MULTI_MACHINE_ASSIGN', 'MANAGEMENT_RELEASE'], roles: ['ADMIN', 'MANAGEMENT'] },
    // KMI-004: a quality user sees HIS OWN gates (first piece, HOLD release) here — decided at their own screen; commercial / purchasing / task sources are loaded only for holders of those actions (sourcesFor).
    '/onaylar': { any: ['MANAGEMENT_RELEASE', 'COMMERCIAL_RELEASE', 'PURCHASING_APPROVE', 'TASK_MANAGE', 'FIRST_PIECE_APPROVE', 'QUALITY_HOLD_RELEASE', 'MAINTENANCE_TEST_RELEASE'], roles: ['ADMIN', 'MANAGEMENT'] },
    '/yonetim': { any: ['MANAGEMENT_RELEASE', 'COMMERCIAL_RELEASE', 'PURCHASING_APPROVE', 'TASK_MANAGE'], roles: ['ADMIN', 'MANAGEMENT'] },
    '/onay-kuyrugu': { any: ['COMMERCIAL_RELEASE', 'MANAGEMENT_RELEASE', 'ACCOUNTING_MUTATION', 'SHIPMENT_MANAGE'] },
    '/muhasebe': { any: ['ACCOUNTING_MUTATION'], economics: true },
    '/tedarikci-fatura': { any: ['PURCHASE_ORDER_MANAGE', 'ACCOUNTING_MUTATION'], economics: true },
    '/ana-veri-aktarim': { any: ['MASTER_DATA_IMPORT'] },
    // r69 takma adlar: sunucu (entity_alias_can) her türü o kaydı yönetebilene açar.
    // r71 Veri Kapısı: müşteri listesini müşteri, tedarikçi listesini satınalma, ürün listesini ürün (r78), personel listesini personel yetkilisi (r78) alır (data_gate_*).
    '/veri-kapisi': { any: ['CUSTOMER_MANAGE', 'PURCHASE_ORDER_MANAGE', 'BOM_RELEASE', 'PERSONNEL_MANAGE'], economics: true },
    '/takma-adlar': { any: ['CUSTOMER_MANAGE', 'BOM_RELEASE', 'PURCHASE_ORDER_MANAGE', 'TOOL_MASTER_CREATE', 'PERSONNEL_MANAGE'] },
    '/muhendislik': { any: ['BOM_RELEASE'] },
    '/cam-kokpiti': { any: ['BOM_RELEASE'] },
    '/takimhane-montaj': { any: ['TOOL_RECORD', 'TOOL_MASTER_CREATE'] },
    '/fikstur-setup': { any: ['BOM_RELEASE', 'TOOL_RECORD', 'TOOL_MASTER_CREATE'] },
    '/is-emri-ac': { any: ['WORK_ORDER_CREATE', 'WORK_ORDER_ASSIGN_MACHINE'], roles: ['ADMIN', 'MANAGEMENT'] },
    '/katalog': { any: ['ORDER_CREATE', 'PURCHASE_ORDER_MANAGE', 'MASTER_DATA_IMPORT', 'CUSTOMER_MANAGE', 'CUSTOMER_CONTACT_VIEW', 'BOM_RELEASE'] }, // Katalog Merkezi: each tab is further gated by its own entry (/musteriler, /tedarikciler, /urun-master) and by the server
    '/siparis-komuta': { any: ['ORDER_CREATE', 'ORDER_CONFIRM', 'WORK_ORDER_CREATE', 'COMMERCIAL_RELEASE', 'MANAGEMENT_RELEASE'] },
    '/siparisler': { any: ['ORDER_CREATE', 'ORDER_CONFIRM', 'WORK_ORDER_CREATE', 'COMMERCIAL_RELEASE', 'MANAGEMENT_RELEASE'] },
    '/musteriler': { any: ['CUSTOMER_MANAGE', 'CUSTOMER_CONTACT_VIEW'] },
    '/fizibilite': { any: ['RFQ_FEASIBILITY', 'QUOTE_TECH'] }, // 0115: technical feasibility only (no customer / price)
    '/teklifler': { any: ['QUOTE_VIEW', 'QUOTE_PREPARE', 'QUOTE_TECH', 'QUOTE_APPROVE'] },
    // 0116 cards: the server decides (supplier = commercial floor; tool = any non-operator-only user); these rules only keep the entries off unrelated menus.
    '/tedarikciler': { any: ['PURCHASE_ORDER_MANAGE', 'PURCHASING_APPROVE', 'ACCOUNTING_MUTATION', 'MANAGEMENT_RELEASE'], roles: ['ADMIN', 'MANAGEMENT', 'PURCHASING', 'ACCOUNTING'] },
    '/takim-kartlari': { roles: ['ADMIN', 'MANAGEMENT', 'CAM', 'MAINTENANCE', 'QUALITY'], any: ['ROUTING_MANAGE'] },
    '/olcum-ekipmani': { roles: ['ADMIN', 'MANAGEMENT', 'QUALITY', 'MAINTENANCE'], any: ['MACHINE_PASSPORT_EDIT', 'OPERATION_QC_RECORD'] },
    '/personel': { any: ['PERSONNEL_MANAGE'] },
    '/personel-liste': { any: ['PERSONNEL_MANAGE'] },
    '/musteriler-liste': { any: ['CUSTOMER_MANAGE', 'CUSTOMER_CONTACT_VIEW'] },
    // KMI-CARD-COMPLETION-001: these two were reachable by direct URL / menu for every signed-in user (a CAM operator saw them). Navigation only — the RPCs stay the security boundary.
    '/yetki-yonetimi': { owner: true },
    '/pdf-siparis': { any: ['ORDER_CREATE'] },
    // KMI-012: planner screens. Navigation only — plan_blocks / plan_slot_capacity / plan_operator_load / scenarios gate on the server (operator-only users get their own work orders only, no customer, no other operator names).
    '/planlama-kokpit': { any: ['WORK_ORDER_ASSIGN_MACHINE'], roles: ['ADMIN', 'MANAGEMENT'] },
    '/cutprep-hazirlik': { any: ['WORK_ORDER_ASSIGN_MACHINE', 'ROUTING_MANAGE', 'FIRST_PIECE_APPROVE'], roles: ['ADMIN', 'MANAGEMENT', 'CAM', 'QUALITY'] },
    '/vardiya-planlayici': { any: ['WORK_ORDER_ASSIGN_MACHINE'], roles: ['ADMIN', 'MANAGEMENT'] },
    '/sevkiyat-belgeleri': { any: ['SHIPMENT_MANAGE', 'ACCOUNTING_MUTATION'], roles: ['ADMIN', 'MANAGEMENT', 'ACCOUNTING', 'SHIPPING'] },
    '/sevkiyat-iade': { any: ['SHIPMENT_MANAGE', 'WAREHOUSE_RECORD', 'QUALITY_HOLD_RELEASE', 'QUALITY_HOLD_OPEN', 'QUALITY_REJECT', 'ACCOUNTING_MUTATION'], roles: ['ADMIN', 'MANAGEMENT', 'QUALITY', 'SHIPPING', 'WAREHOUSE', 'ACCOUNTING'] },
    // Yeni makine ekle: menüde yalnız ekranın kendi kuralıyla (machineTypeUi.canCreateMachine: owner / ADMIN / MACHINE_CREATE) aynı kişilere görünür. Yalnız gezinme; yetkiyi sunucu (machine_create) belirler.
    '/makine-ekle': { owner: true, roles: ['ADMIN'], any: ['MACHINE_CREATE'] },
    '/personel-makine': { any: ['MACHINE_SKILL_VERIFY', 'WORK_ORDER_ASSIGN_MACHINE'], roles: ['ADMIN', 'MANAGEMENT'] },
    '/rota-hazirlik': { any: ['ROUTING_MANAGE', 'BOM_RELEASE'], roles: ['ADMIN', 'MANAGEMENT', 'CAM'] },
    '/personel-yetki': { any: ['PERSONNEL_LOGIN_LINK', 'WORK_ORDER_ASSIGN_MACHINE', 'WORK_ORDER_MULTI_MACHINE_ASSIGN'] },
    // PUANTAJ_MANAGE is defined by migration 0073; until it is installed no one holds it, so ADMIN/MANAGEMENT (the roles 0073 grants it to) keep the entry
    // visible and the screen itself says "Kurulum bekleniyor". The server (puantaj_month_facts) remains the only authority.
    '/puantaj': { any: ['PUANTAJ_MANAGE'], roles: ['ADMIN', 'MANAGEMENT'] },
    // /zirvedekiler: open to every signed-in user; the screen picks the MANAGEMENT or EMPLOYEE view, and the server (RPC authorization) decides what each may read.
    // audit history: management only in the UI. NOTE the server's audit_log read policy is broader (see docs/TEMPORAL_MIGRATION_DRAFT.md) — hiding here is not the security boundary.
    '/gecmis': { roles: ['ADMIN', 'MANAGEMENT'] },
    '/personel-aktarim': { any: ['PERSONNEL_MANAGE'] },
    '/yetkinlik-aktarim': { any: ['COMPETENCY_APPROVE'] },
    // /ik-merkezi: her oturum açmış kullanıcıya açık (kendi verisi); sunucu RPC'leri yalnız SELF veri döndürür. /ik-yonetim: yalnız yönetim yetkileri; asıl sınır sunucudadır.
    '/ik-yonetim': { any: ['PERSONNEL_MANAGE', 'PUANTAJ_MANAGE', 'PUANTAJ_APPROVE', 'PUANTAJ_BONUS_MANAGE', 'ACADEMY_MANAGE', 'COMPETENCY_APPROVE', 'GECKO_MAPPING_VERIFY', 'ACCOUNTING_MUTATION'] },
    '/giris-cikis': { any: ['GECKO_ATTENDANCE_VIEW', 'GECKO_SYNC_RUN', 'GECKO_VIEW_GRANT', 'GECKO_MAPPING_VERIFY'] },
    // r68 Entegrasyon Merkezi: sunucu (integration_center) aynı iki yetkiyi denetler; cihaz kaydı yine yalnız DEVICE_MANAGE.
    '/cihazlar': { any: ['DEVICE_MANAGE', 'GECKO_ATTENDANCE_VIEW'] },
    '/tahsis': { any: ['QUALITY_REJECT', 'OPERATION_QC_RECORD', 'FIRST_PIECE_APPROVE', 'QUALITY_HOLD_RELEASE'] },
    '/kalite': { any: ['FIRST_PIECE_APPROVE', 'QUALITY_HOLD_RELEASE', 'QUALITY_REJECT', 'OPERATION_QC_RECORD', 'FINAL_PRODUCTION_RELEASE'] },
    '/sevkiyat': { any: ['SHIPMENT_MANAGE', 'SHIPPING_READINESS_RECORD', 'COMMERCIAL_RELEASE', 'MANAGEMENT_RELEASE'] },
    '/depo': { any: ['WAREHOUSE_RECORD'] },
    // r60 üretime çıkış: sunucu (wip_overview) aynı yetkileri denetler; hareketler ayrıca MATERIAL_ISSUE ister.
    '/uretime-cikis': { any: ['WAREHOUSE_RECORD', 'MATERIAL_ISSUE', 'WORK_ORDER_CREATE', 'MANAGEMENT_VIEW'] },
    // r59 raf ve sayım: sunucu (stock_place_guard) aynı yetkileri denetler; farka karar PRODUCTION_CORRECTION ve ikinci kişi ister.
    '/stok-sayim': { any: ['WAREHOUSE_RECORD', 'PRODUCTION_CORRECTION', 'MANAGEMENT_VIEW', 'PURCHASE_ORDER_MANAGE', 'QUALITY_HOLD_OPEN', 'OPERATION_QC_RECORD', 'SHIPMENT_MANAGE'] },
    // r38 KMI-060: Bitmiş Ürün Deposu — sunucu (fg_warehouse_overview) aynı yetkileri ayrıca denetler.
    '/mamul-depo': { any: ['WAREHOUSE_RECORD', 'SHIPMENT_MANAGE', 'MANAGEMENT_VIEW', 'QUALITY_HOLD_OPEN', 'OPERATION_QC_RECORD'] },
    // r40 koli/palet: sunucu (ship_packing_overview / ship_package_*) aynı yetkiyi ayrıca denetler.
    // r61 teslimat takibi: sunucu (shipment_can_read) aynı rolleri denetler; bildirim RISK_MANAGE, paket listesi SHIPMENT_MANAGE ister.
    '/teslimat-takip': { roles: ['ADMIN', 'MANAGEMENT', 'ACCOUNTING', 'PURCHASING', 'SHIPPING', 'QUALITY'] },
    '/paketleme': { any: ['SHIPMENT_MANAGE', 'SHIPPING_READINESS_RECORD', 'WAREHOUSE_RECORD', 'MANAGEMENT_VIEW'] },
    // r51 bakım deposu: sunucu (spare_overview) yalnız-operatöre kapalıdır; yazma MAINTENANCE_TEST_RELEASE ister.
    // r76 QR / Barkod Kütüphanesi (/etiket-kutuphanesi) ve okut-aç adımı (/okut-ac) kurala bağlı DEĞİL: oturumu olan herkes açar;
    // hangi türü göreceğine, basacağına, ayarı yöneteceğine sunucu (label_scan_policy + nesne görünürlüğü) karar verir.
    '/bakim-depo': { any: ['MAINTENANCE_TEST_RELEASE', 'PURCHASE_ORDER_MANAGE', 'WAREHOUSE_RECORD'], roles: ['ADMIN', 'MANAGEMENT', 'MAINTENANCE'] },
    // r58 teklif fiyatı ticari veridir: sunucu (supplier_rfq_overview) aynı dört rolü ayrıca denetler.
    '/tedarikci-teklif': { roles: ['ADMIN', 'MANAGEMENT', 'ACCOUNTING', 'PURCHASING'] },
    '/satinalma': { any: ['PURCHASE_ORDER_MANAGE', 'PURCHASING_APPROVE', 'WAREHOUSE_RECORD'] },
};
/**
 * V3.6 — VISIBILITY ONLY. my_access() is role based; the server's real decision (access_decide: personal deny/allow, job profile, department, role)
 * is available through my_access_matrix(). We keep it in SEPARATE fields (viewGranted / viewDenied) that only canOpen reads, so the action flags
 * built from `actions` (who sees an approve/record button) are NOT widened: seeing a screen never grants an action — the server decides each call.
 * Any malformed/missing answer returns the base unchanged (fail closed: nothing extra is shown).
 */
export function withServerDecisions(base, rows) {
    if (!Array.isArray(rows) || rows.length === 0)
        return base;
    const granted = [], denied = [];
    for (const r of rows) {
        if (!r || typeof r.action_code !== 'string' || typeof r.allowed !== 'boolean')
            return base;
        (r.allowed ? granted : denied).push(r.action_code);
    }
    return { ...base, viewGranted: granted, viewDenied: denied, matrixLoaded: true };
}
/** r47 (Ender, 19.12.2026): yalnız BAKIM rolü olan kişi şimdilik yalnız bakım ekranlarını görür. Kamera kendi kuralıyla (Ender'in vereceği izin) açılır. Yalnız gezinme; yetkiyi sunucu verir. */
export const MAINTENANCE_ONLY_PATHS = ['/', '/bakim', '/bakim-depo', '/tezgah', '/tara', '/gorevler', '/makineler', '/kart', '/nesne', '/varlik', '/etiket', '/etiket-tezgahlar', '/etiket-kutuphanesi', '/okut-ac', '/nesne-etiketi', '/bildirimler', '/kameralar', '/akademi'];
export const isMaintenanceOnly = (a) => !a?.owner && (a?.roles ?? []).length > 0 && a.roles.every((r) => r === 'MAINTENANCE');
export function canOpen(path, a) {
    if (isMaintenanceOnly(a) && !MAINTENANCE_ONLY_PATHS.includes(path))
        return false;
    const r = OPEN_RULES[path];
    if (!r)
        return true;
    if (r.owner && a.owner)
        return true;
    if (r.economics && a.economics)
        return true;
    if (r.camera)
        return !!(a.camera?.enabled && a.camera?.view);
    if ((r.roles ?? []).some((x) => a.roles.includes(x)))
        return true;
    // ADMIN (Ender, Hakan) keeps full module access: a personal deny narrows the menu for everyone else, never for ADMIN.
    const adminKeeps = a.roles.includes('ADMIN');
    const denied = a.matrixLoaded && !adminKeeps ? new Set(a.viewDenied ?? []) : new Set();
    const have = new Set([...(a.actions ?? []).filter((x) => !denied.has(x)), ...(a.viewGranted ?? [])]);
    return (r.any ?? []).some((x) => have.has(x));
}
/** Role → the screens featured first on that role's home (directive §3 examples, mapped onto existing roles only). */
export const ROLE_HOME = {
    OPERATOR: ['/operator', '/is-karti', '/gorevler', '/terminal', '/varliklar', '/tara', '/giris-cikislarim', '/rozetlerim', '/zirvedekiler'],
    QUALITY: ['/kalite', '/is-emirleri', '/gorevler', '/dokumanlar', '/tara'],
    MAINTENANCE: ['/bakim', '/tara', '/gorevler', '/makineler', '/takimhane', '/takimhane-montaj', '/terminal'],
    CAM: ['/takimhane-montaj', '/fikstur-setup', '/cam-kokpiti', '/muhendislik', '/fizibilite', '/rota', '/takimhane', '/dokumanlar', '/gorevler'],
    PURCHASING: ['/talepler', '/tedarikci-teklif', '/satinalma', '/depo', '/tedarikci-fatura', '/gorevler'],
    ACCOUNTING: ['/muhasebe', '/onay-kuyrugu', '/alacaklar', '/tedarikci-fatura', '/gorevler'],
    SHIPPING: ['/sevkiyat', '/teslimat-takip', '/paketleme', '/mamul-depo', '/stok-sayim', '/uretime-cikis', '/depo', '/is-emirleri', '/tara', '/gorevler'],
    MANAGEMENT: ['/komuta', '/is-emirleri', '/planlama-kokpit', '/planlama', '/siparis-komuta', '/siparisler', '/puantaj', '/zirvedekiler', '/cam-kokpiti', '/muhendislik', '/oee', '/gorevler'],
    ADMIN: ['/komuta', '/is-emirleri', '/planlama-kokpit', '/planlama', '/siparis-komuta', '/siparisler', '/puantaj', '/zirvedekiler', '/personel-yetki', '/personel', '/gorevler'],
};
/** Operator-only users land directly on their own work screen. */
export function landingPath(a) {
    return isMaintenanceOnly(a) ? '/bakim' : a.roles.length > 0 && a.roles.every((r) => r === 'OPERATOR') ? '/operator' : null;
}
/** Featured paths for the user's roles (deduplicated, in role order, only those the user may open and that exist). */
export function featuredPaths(a, existing) {
    const out = [];
    const economicsFirst = a.economics ? ['/ekonomi'] : [];
    for (const p of [...economicsFirst, ...a.roles.flatMap((r) => ROLE_HOME[r] ?? [])]) {
        if (!out.includes(p) && existing.includes(p) && canOpen(p, a))
            out.push(p);
    }
    return out;
}
