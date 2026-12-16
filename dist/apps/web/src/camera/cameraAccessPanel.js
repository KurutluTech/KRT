// KMI r26 · Personel Pasaportu → Yetki → KAMERA ERİŞİMİ. Yönetici bir kişiye tek kamera, birkaç kamera, kategori ya da tüm kameraları verir.
// Mevcut KMI yetki mimarisi kullanılır (kişi bazlı, açık yasak önceliği, denetim kaydı); sahip hesaplar da aynı ekrandan yönetilir — gizli sahip geçişi yoktur.
import { h } from '../../../../packages/ui/src/h.js';
import { CAMERA_CSS } from './cameraCss.js';
import { ACTION_LABELS, CATEGORIES, CATEGORY_TR, accessFromServer, accessToServer, accessSummary, categoryCovered, filterCameras } from './cameraModel.js';

export async function renderCameraAccessPanel(host, deps) {
    const { api, personnelId, personnelName } = deps;
    host.replaceChildren(h('style', {}, CAMERA_CSS), h('div', { class: 'cam-acc', 'data-testid': 'cam-acc-loading' }, 'Kamera erişimi yükleniyor…'));
    let cams, srv;
    try { [cams, srv] = await Promise.all([api.catalog(), api.accessGet(personnelId)]); }
    catch (e) { host.replaceChildren(h('style', {}, CAMERA_CSS), h('div', { class: 'cam-acc', 'data-testid': 'cam-acc-denied' }, h('h3', {}, 'Kamera erişimi'), 'Kamera yetkilerini yönetme yetkiniz yok.')); return; }
    const a = accessFromServer(srv); const f = { cat: null, q: '' }; let dirty = false; const msg = h('div', { style: 'margin-top:10px;font-size:13px', 'data-testid': 'cam-acc-msg' });
    const root = h('div', { class: 'cam-acc', 'data-testid': 'cam-acc' }); host.replaceChildren(h('style', {}, CAMERA_CSS), root);
    const touch = () => { dirty = true; draw(); };
    const chk = (label, get, set, { testid, disabled = false, hint } = {}) => h('label', { class: 'chk', ...(testid ? { 'data-testid': testid } : {}) }, h('input', { type: 'checkbox', ...(get() ? { checked: true } : {}), ...(disabled ? { disabled: true } : {}), onChange: (e) => { set(e.target.checked); touch(); } }), h('span', {}, label), hint ? h('small', { style: 'color:#64748b' }, ` — ${hint}`) : null);
    const vis = () => filterCameras(cams, f);
    function draw() {
        const sum = accessSummary(a, cams.map((c) => ({ ...c, machineId: c.machineId })), {});
        const list = vis();
        root.replaceChildren(
            h('h3', {}, `Kamera erişimi · ${personnelName ?? 'Personel'}`),
            chk('Kamera erişimi aktif', () => a.enabled, (v) => { a.enabled = v; }, { testid: 'cam-acc-enabled', hint: 'kapalıyken bu kişi hiçbir kamerayı göremez' }),
            h('div', { class: 'sub', style: a.enabled ? '' : 'opacity:.5' },
                chk('Tüm kameralara erişim', () => a.all, (v) => { a.all = v; }, { testid: 'cam-acc-all', hint: 'sonradan eklenecek kameralar da dahil' }),
                ...CATEGORIES.map((c) => chk(`Tüm ${c.label.startsWith('CNC') ? c.label : c.label.toLocaleLowerCase('tr-TR')}`, () => categoryCovered(a, c.key), (v) => { a.categories[c.key] = v; }, { testid: `cam-acc-cat-${c.key}`, disabled: a.all, hint: 'sonradan eklenenler dahil' })),
                chk('Atandığı makinenin kameraları', () => a.assigned, (v) => { a.assigned = v; }, { testid: 'cam-acc-assigned', hint: 'kişi o an hangi makinede çalışıyorsa' })),
            h('h3', { style: 'margin-top:16px' }, 'Yapabilecekleri'),
            ...ACTION_LABELS.map((x) => chk(x.label, () => a.actions[x.key], (v) => { a.actions[x.key] = v; }, { testid: `cam-acc-act-${x.key}` })),
            h('h3', { style: 'margin-top:16px' }, 'Tek tek kamera seçimi'),
            h('div', { class: 'tools' },
                h('select', { 'data-testid': 'cam-acc-filter', onChange: (e) => { f.cat = e.target.value || null; draw(); } }, h('option', { value: '' }, 'Tüm kategoriler'), ...CATEGORIES.map((c) => h('option', { value: c.key, ...(f.cat === c.key ? { selected: true } : {}) }, c.label))),
                h('input', { type: 'search', placeholder: 'No veya ad ara…', value: f.q, 'data-testid': 'cam-acc-search', onInput: (e) => { f.q = e.target.value; draw(); const s = root.querySelector('[data-testid="cam-acc-search"]'); s?.focus(); s?.setSelectionRange(f.q.length, f.q.length); } }),
                h('button', { type: 'button', 'data-testid': 'cam-acc-selall', onClick: () => { for (const c of list) if (!a.allow.includes(c.id)) a.allow.push(c.id); touch(); } }, `Görünenlerin hepsini seç (${list.length})`),
                h('button', { type: 'button', 'data-testid': 'cam-acc-clear', onClick: () => { a.allow = []; a.deny = []; touch(); } }, 'Seçimi temizle')),
            h('div', { class: 'list' }, h('table', {}, h('thead', {}, h('tr', {}, ...['İzin', 'No', 'Ad', 'Kategori', 'Makine', 'Durum', 'Yasak'].map((t) => h('th', {}, t)))),
                h('tbody', {}, ...list.map((c) => h('tr', { 'data-testid': 'cam-acc-row', 'data-id': c.id },
                    h('td', {}, h('input', { type: 'checkbox', 'data-testid': 'cam-acc-pick', ...(a.allow.includes(c.id) ? { checked: true } : {}), onChange: (e) => { a.allow = e.target.checked ? [...a.allow, c.id] : a.allow.filter((x) => x !== c.id); touch(); } })),
                    h('td', {}, c.cameraNo ?? '—'), h('td', {}, c.name), h('td', {}, CATEGORY_TR[c.category] ?? c.category), h('td', {}, c.machineNo ?? '—'), h('td', {}, c.active ? 'Aktif' : 'Pasif'),
                    h('td', {}, h('input', { type: 'checkbox', title: 'Bu kişi için bu kamerayı engelle (diğer izinlerden önce gelir)', 'data-testid': 'cam-acc-deny', ...(a.deny.includes(c.id) ? { checked: true } : {}), onChange: (e) => { a.deny = e.target.checked ? [...a.deny, c.id] : a.deny.filter((x) => x !== c.id); touch(); } })))),
                    ...(list.length ? [] : [h('tr', {}, h('td', { colspan: '7', style: 'color:#64748b;padding:14px' }, 'Kamera yok ya da filtreye uymuyor.'))])))),
            h('div', { class: 'sum', 'data-testid': 'cam-acc-sum' }, a.enabled && a.actions.view ? `Önizleme: bu kişi şu an ${sum.visible} / ${sum.total} kamerayı görecek (atandığı makine kuralı önizlemeye dahil değildir).` : 'Önizleme: canlı izleme yetkisi ya da ana anahtar kapalı — hiçbir kamera görünmez.'),
            ...(a.actions.manage ? [h('div', { class: 'warn' }, 'Bu kişi başkalarının kamera yetkilerini de yönetebilecek.')] : []),
            ...(a.deny.length ? [h('div', { class: 'warn' }, `${a.deny.length} kamera bu kişiye açıkça engelli.`)] : []),
            h('div', { class: 'tools' }, h('input', { placeholder: 'Gerekçe (isteğe bağlı)', 'data-testid': 'cam-acc-reason', style: 'flex:1;min-width:200px' }),
                h('button', { type: 'button', 'data-testid': 'cam-acc-save', ...(dirty ? {} : { disabled: true }), onClick: save }, dirty ? 'Kaydet' : 'Değişiklik yok')),
            msg);
    }
    async function save() {
        const reason = root.querySelector('[data-testid="cam-acc-reason"]')?.value || null;
        try { const r = await api.accessSet(personnelId, accessToServer(a), reason); Object.assign(a, accessFromServer(r)); dirty = false; draw(); msg.textContent = 'Kaydedildi. Açık canlı görüntüler birkaç saniye içinde yetkiye göre güncellenir.'; msg.style.color = '#166534'; root.append(msg); }
        catch (e) { msg.textContent = /FORBIDDEN|42501/.test(String(e?.message)) ? 'Bu kişinin kamera yetkisini değiştirme yetkiniz yok.' : 'Kaydedilemedi.'; msg.style.color = '#b91c1c'; root.append(msg); }
    }
    draw();
}
