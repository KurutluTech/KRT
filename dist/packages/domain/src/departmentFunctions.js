import { RELEASES } from './releaseRecord.js';
/** x: { href, pkg, rel } — rel = işlevi canlıya çıkaran sürüm; "canlıda" yazısı yalnız yayın kaydında (releaseRecord.js) varsa görünür. */
const A = (label, path, x) => ({ label, state: 'AVAILABLE', path, ...(typeof x === 'string' ? { href: x } : x ?? {}) });
const P = (label, path, note, pkg, x) => ({ label, state: 'PARTIAL', path, note, ...(pkg ? { pkg } : {}), ...(x ?? {}) });
const L = (label, note, pkg) => ({ label, state: 'PLANNED', note, ...(pkg ? { pkg } : {}) });
const B = (label, note, pkg) => ({ label, state: 'BLOCKED', note, ...(pkg ? { pkg } : {}) });
/** workspace id (nav.ts) → function list. Departments without a list show only their real pages (and a note that the map is not complete). */
export const DEPT_FUNCTIONS = {
    prod: [
        A('Üretim Ana Ekranı', '/uretim'),
        A('Aktif Üretim', '/uretim'),
        A('İş Emirlerim', '/operator'),
        P('Makine Parkı', '/komuta', 'Makine parkı yalnız Performance Center’da yaşar (ikinci bir park kopyalanmaz).', 'KMI-031'),
        A('Shop Floor Live', '/terminal'),
        P('Adet ve Hurda', '/terminal', 'Sağlam / hurda sayacı terminalde; TAHSİS sayacı ve ayrı sayfa planlı.', 'KMI-034'),
        P('Duruşlar', '/terminal', 'DURUŞ kaydı terminalde; duruş geçmişi/analiz sayfası planlı.', 'KMI-035'),
        P('Takım Olayları', '/operator', 'Takım olayı Benim İşlerim’den girilir; ayrı sayfa planlı.', 'KMI-028'),
        P('Vardiya Devri', '/operator', 'Vardiya özeti ve onayı Benim İşlerim’de; devir sayfası planlı.', 'KMI-036'),
        A('Kaliteye Gönder', '/terminal'),
        P('Üretim Geçmişi', '/gecmis', 'Genel olay geçmişi var; üretime özel geçmiş sayfası planlı.', 'KMI-037'),
        A('Üretim Analitiği', '/departman', '?d=prod&v=analitik'),
    ],
    order: [
        P('Müşteri ve ilişki yönetimi (liste · profil · kişiler · şartlar · teslimat)', '/musteriler', 'Müşteri takma adları ve sevk adresi/etiket profili yapılmadı; kârlılık KMI-070 bekliyor.', 'KMI-006'),
        P('Teklif ve talep yönetimi (RFQ · fizibilite · teklif · revizyon · onay · siparişe dönüşüm)', '/teklifler', 'Gerçekleşen maliyetle karşılaştırma KMI-070 gerektirir.', 'KMI-007'),
        P('Sipariş Komuta Merkezi (kalan · termin riski · iş emri ihtiyacı · değişiklik · yazdırma)', '/siparis-komuta', 'Ekran çalışıyor; paketin bütün maddeleri henüz tek tek kanıtlanmadı.', 'KMI-008'),
        A('Siparişler', '/siparisler'),
        A('Katalog (müşteri · tedarikçi · ürün)', '/katalog'),
    ],
    plan: [
        A('Açık siparişlerden üretim ihtiyacı', '/planlama'),
        A('İş emri oluşturma ve yönetme', '/is-emirleri'),
        A('Makine ve vardiya ataması', '/planlama'),
        P('Operatör ataması', '/planlama', 'Atama gerekçesi ve denetim izi zincir içinde henüz görünmüyor.', 'KMI-014'),
        P('Makine uygunluğu ve bakım durumu', '/bakim', 'Uygunluk atamada kontrol edilir; planlama ekranında birleşik görünüm planlı.', 'KMI-014'),
        A('Routing / operasyon sırası', '/rota'),
        P('Malzeme ve takım hazırlığı', '/is-emirleri', 'Hazırlık durumu iş emri merkezinde; planlama ekranında özet planlı.', 'KMI-016'),
        A('Termin ve kapasite görünümü', '/planlama'),
    ],
    qc: [
        A('Karar kuyruğu (ilk parça, HOLD, NCR, gelen kontrol, final)', '/kalite'),
        A('İlk parça kararı', '/kalite'),
        A('Quality HOLD ve serbest bırakma', '/kalite'),
        A('TAHSİS (ölçü düzeltme)', '/tahsis'),
        P('İlk parça ölçüm girişi', '/kalite', 'Ölçüm girişi, tolerans kontrolü ve etiket şartı var; kanıt fotoğrafı planlı.', 'KMI-040', { href: '?k=FIRST_PIECE' }),
        P('Proses içi kontrol (in-process)', '/kalite', 'Elle ölçüm, eğilim ve SPC var; ölçüm cihazı bağlantısı ve kanıt fotoğrafı yok.', 'KMI-041'),
    ],
    tool: [
        A('Takım envanteri ve konum', '/takimhane'),
        A('Takım ver / al / makineye tak', '/takimhane'),
        A('Takım montajı ve montaj pasaportu', '/takimhane-montaj', { pkg: 'KMI-025', rel: 'r27' }),
        P('Preset (takım boyu ölçümü)', '/takimhane-montaj', 'Ölçüm elle ve CSV ile girilir; Nikken cihazının gerçek dosyasıyla denenmedi.', 'KMI-026', { rel: 'r29' }),
        P('Takımhane analitiği (ömür · kırılma · stok eğilimi)', '/takimhane', 'Ekran canlı; takım maliyeti hesabı yok (KMI-028 kapanınca).', 'KMI-029', { rel: 'r46' }),
        B('LockCell entegrasyonu', 'Cihaz protokolü ve kanıtı yok; sahte bağlantı gösterilmez.', 'KMI-027'),
    ],
    cam: [
        P('Ürün Master / Digital DNA (kimlik · revizyon onayı · geçmiş · lojistik kartı · pasaport/QR)', '/urun-master', 'Ürün takma adları yapılmadı; AI yalnız taslak/onay akışıdır; maliyet KMI-070 gerektirir.', 'KMI-009', { rel: 'r41' }),
        P('Ürün Çalışma Alanı (rota · operasyon · parametre standardı · süre hesabı · iş kartı belgeleri)', '/urun-calisma', 'Yürürlükteki revizyonda yapısal rota değişikliği yeni taslak revizyon ister.', 'KMI-011'),
        A('CAM / Programlama', '/muhendislik'),
        A('Routing / operasyon rotası', '/rota'),
        P('NC program yönetimi', '/cam-kokpiti', 'Program, sürüm, SHA kontrolü ve QR var; makineye dağıtım kaydı yok (karar bekliyor).', 'KMI-019', { rel: 'r26' }),
        A('CAM hazırlık kokpiti', '/cam-kokpiti', { pkg: 'KMI-018', rel: 'r26' }),
        A('Setup föyü ve iş talimatı', '/fikstur-setup', { pkg: 'KMI-020', rel: 'r26' }),
        A('Fikstür ve aparat yönetimi', '/fikstur-setup', { pkg: 'KMI-021', rel: 'r26' }),
        A('CAM–Takımhane hazırlığı', '/cam-kokpiti', { pkg: 'KMI-022', rel: 'r39' }),
    ],
    maint: [
        // Ender Bey 19.12.2026: sarı (Kısmi) satırlar adıyla kalır; kanıtlanmadan yeşile dönmez, birleştirilmez.
        A('Tezgâhlar, arıza ve bakım kayıtları', '/bakim'),
        P('Arıza bildirimi (tezgâh QR’ı · fotoğraf · geçmiş)', '/bakim', 'Ekranlar hazır; gerçek telefon ve etiketle henüz denenmedi.', 'KMI-048', { href: '?b=ariza', rel: 'r47' }),
        P('Gruptan gelen arızalar (onay bekleyen)', '/bakim', 'Onay ekranı hazır; Mac okuyucusu kurulunca taslaklar kendiliğinden düşer.', 'KMI-048', { href: '?b=gruptan' }),
        A('Yapılacak işler (tezgâh tezgâh)', '/bakim', { href: '?b=isler' }),
        A('Dış servis ve onarımdaki parçalar', '/bakim', { href: '?b=disarida' }),
        P('Bakım iş emri (müdahale · çözüm notu · parça)', '/bakim', 'Çözüm notu, parça, teknisyen atama ve etiket var; maliyet KMI-013 kapanınca.', 'KMI-049', { href: '?b=kayitlar', rel: 'r49' }),
        A('Yetkili test ve servise dönüş', '/bakim', { href: '?b=kayitlar&d=test', pkg: 'KMI-050', rel: 'r44' }),
        A('Önleyici bakım takvimi ve analitik', '/bakim', { href: '?b=plan', pkg: 'KMI-051', rel: 'r43' }),
        A('Bor yağı takibi', '/bakim', { href: '?b=bor', rel: 'r50' }),
        A('Bakım deposu (yedek parça)', '/bakim-depo', { rel: 'r51' }),
        A('Haftalık ve aylık bakım raporu', '/bakim', { href: '?b=rapor', rel: 'r52' }),
        P('Bakım özeti (arıza · açık iş · gecikme · stok riski)', '/bakim', 'Özet, teknisyen atama ve ölçüm cihazı kalibrasyonu var; bakım kadrosu ve planlar henüz girilmedi.', 'KMI-047', { href: '?b=ozet', rel: 'r53' }),
    ],
    wh: [
        A('Stok ve lotlar', '/depo'),
        P('Canonical stok hareketleri', '/depo', 'Hareket kaydı var; tam defter ve ayrıştırılmış görünüm planlı.', 'KMI-057'),
        P('Lokasyon, LOT ve sayım', '/stok-sayim', 'Raf, lot no, kullanım sırası ve ikinci kişi onaylı sayım var; bir lotu birden çok rafa bölme ve sayım takvimi yok.', 'KMI-058'),
        P('Üretime çıkış ve WIP', '/uretime-cikis', 'Malzeme ayırma, çıkış, iade, harcama ve operasyon arası ara stok var; ara stokun parasal değeri yok.', 'KMI-059'),
        A('Bitmiş ürün deposu', '/mamul-depo', { pkg: 'KMI-060', rel: 'r38' }),
        P('Depo özeti', '/departman', 'Durum dağılımı ve istisnalar bu departmanın ana ekranında; stok riski hesabı yok.', 'KMI-056', { href: '?d=wh' }),
    ],
    buy: [
        A('Satınalma ve mal kabul', '/satinalma'),
        A('Satınalma talepleri', '/talepler'),
        P('PO ve tedarikçi yönetimi', '/satinalma', 'PO ve onay var; tedarikçi performansı planlı.', 'KMI-054'),
        P('Mal kabul', '/satinalma', 'Mal kabul kaydı var; giriş kalite kontrol bağlantısı planlı.', 'KMI-055'),
        P('Tedarikçiden teklif toplama (RFQ)', '/tedarikci-teklif', 'Teklif isteme, giriş ve kıyas var; e-postayla otomatik gönderim ve kur çevirisi yok.', 'KMI-053'),
        P('Satınalma özeti', '/departman', 'Sipariş durumu ve eksik teslim bu departmanın ana ekranında; tedarik süresi ve risk hesabı yok.', 'KMI-052', { href: '?d=buy' }),
    ],
    ship: [
        A('Sevkiyat ve lojistik', '/sevkiyat'),
        P('Paketleme (koli / palet) ve sevkiyat hazırlığı', '/paketleme', 'Koli/palet, etiket ve okutma var; gerçek yazıcı ve okuyucuyla denenmedi.', 'KMI-062', { rel: 'r40' }),
        P('İrsaliye ve sevkiyat kaydı', '/sevkiyat-belgeleri', 'Kayıt, baskı ve okutma var; müşteriye elektronik sevk bildirimi yok.', 'KMI-063'),
        P('Teslimat yükümlülüğü takibi', '/teslimat-takip', 'Kalan adet, gecikme, müşteri bildirimi, paket listesi ve arşiv var; irsaliye KMI dışında kesilir.', 'KMI-064'),
        P('Sevkiyat özeti', '/departman', 'Sevke hazır, bekleyen ve sevk edilen lotlar bu departmanın ana ekranında.', 'KMI-061', { href: '?d=ship' }),
    ],
    fin: [
        A('Alacaklar ve muhasebe', '/alacaklar'),
        A('Muhasebe kuyruğu', '/onay-kuyrugu'),
        P('Maliyet zekâsı', '/maliyet', 'Ekonomik yetki doğrulaması tamamlanmadı; veri yalnız açıkça yetkili kişide görünür.', 'KMI-070'),
        P('Ekonomi ve kararlar', '/ekonomi', 'Yalnız ekonomik sahip/yetkili; yetkilendirme kapısı açık.', 'KMI-070'),
        P('Fatura ve cari işlemler', '/alacaklar', 'Fatura, açık bakiye ve vade var; ödeme planı ve kasa KMI-013 kapanınca.', 'KMI-066'),
        L('Muhasebe defteri ve dönem kapanışı', 'Planlı.', 'KMI-067'),
    ],
    hr: [
        A('Personel', '/personel'),
        A('Puantaj ve prim havuzu', '/puantaj'),
        A('Giriş-çıkış (GEÇKO)', '/giris-cikis'),
        A('KMI Academy', '/akademi'),
        A('Zirvedekiler', '/zirvedekiler'),
        A('Personel erişimi', '/personel-yetki'),
        P('Personel ve yetkinlik pasaportu', '/personel', 'Pasaport var; yetkinlik matrisi ve onay akışı kısmen.', 'KMI-071'),
        P('Akıllı atama (Smart Assignment)', '/planlama', 'Planlamada operatör önerisi gerekçesiyle gösterilir; kararı yönetici verir.', 'KMI-076'),
        B('Operatör Sicil No + PIN girişi', 'Sunucu giriş fonksiyonu yayınlanmadı; güvenlik kapıları (G1–G5) kapanmadan açılmaz.', 'KMI-083'),
    ],
    intel: [
        A('KMI Zekâ', '/zeka'),
        A('Raporlama', '/raporlar'),
        A('Dokümanlar', '/dokumanlar'),
        A('Doküman ve Revizyon Kontrolü (sürüm · onay · dağıtım · geçerlilik · kontrollü baskı)', '/dokuman-kontrol', { pkg: 'KMI-010' }),
        A('Olay geçmişi', '/gecmis'),
        P('Yönetim komuta merkezi', '/yonetim', 'Kararlar ekranı var; birleşik yönetim komuta merkezi planlı.', 'KMI-068'),
        P('Yönetim onay merkezi', '/onaylar', 'Onay kutusu var; yönetim bakışı ve toplu karar planlı.', 'KMI-069'),
        P('PULSE ve istisna merkezi', '/bildirimler', 'Uyarının sahibi, görevi, tekrarı ve yükseltmesi izlenir; telefona anlık bildirim yok.', 'KMI-079'),
        P('Factory Intelligence', '/zeka', 'Süreç analizi ve “makine durursa” hesabı var; tahmin modelleri gerçek veri birikince.', 'KMI-084'),
    ],
};
export function resolveFunctions(wsId, canOpen) {
    const list = DEPT_FUNCTIONS[wsId];
    if (!list)
        return null;
    return list.map((f) => {
        if (!f.path)
            return { ...f, link: null, forbidden: false };
        const ok = f.path === '/departman' || canOpen(f.path);
        return { ...f, link: ok ? `#${f.path}${f.href ?? ''}` : null, forbidden: !ok };
    });
}
export const FUNCTION_STATE_TR = { AVAILABLE: 'Açık', PARTIAL: 'Kısmi', PLANNED: 'Planlandı', BLOCKED: 'Engelli' };
/** Yayın kaydı: RELEASED = işlevi çıkaran sürüm canlıda doğrulandı. Gerçek kullanıcı onayı değildir; o ayrıca izlenir. */
export function functionMaturity(f, releases = RELEASES) {
    if (f.state === 'PLANNED' || f.state === 'BLOCKED' || !f.path)
        return { screen: false, backend: false, authz: false, workflow: false, live: 'NOT_APPLICABLE' };
    const rel = f.rel && f.rel in releases ? f.rel : null;
    return { screen: true, backend: true, authz: true, workflow: f.state === 'AVAILABLE', live: rel ? 'RELEASED' : 'UNRECORDED', rel };
}
/** the label shown for a function: a state may only claim "Açık" when the four build facts hold; an incomplete flow is never labelled open */
export function functionStateOf(f) {
    const m = functionMaturity(f);
    if (f.state === 'BLOCKED')
        return 'BLOCKED';
    if (!m.screen)
        return 'PLANNED';
    return m.backend && m.authz && m.workflow ? 'AVAILABLE' : 'PARTIAL';
}
export function liveLabelTr(m) {
    return m.live === 'RELEASED' ? `canlıda (${m.rel})` : null;
}
