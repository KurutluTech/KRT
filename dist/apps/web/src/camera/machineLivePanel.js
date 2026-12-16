// KMI r26 · Makine Pasaportu → "Canlı Seyret". Yalnız bu makineye bağlı VE bu kullanıcının izleyebildiği kameralar listelenir (machine_cameras, sunucu karar verir).
// Birden fazla kamera varsa seçim sorulur; tek kameraysa doğrudan açılır. NFC etiketi de aynı pasaporta açılır — etiket yetki vermez.
import { h } from '../../../../packages/ui/src/h.js';
import { CAMERA_CSS } from './cameraCss.js';
import { cameraDeepLink, machineLiveLink } from './cameraModel.js';
import { renderNfcPanel } from './nfcPanel.js';

export async function renderMachineLivePanel(host, { machine, rpc }) {
    const box = h('div', { class: 'cam-acc', 'data-testid': 'mlive' }, h('h3', {}, `Canlı Seyret · ${machine.code ?? ''}`));
    host.replaceChildren(h('style', {}, CAMERA_CSS), box);
    let rows;
    const nfc = async () => { try { const a = await rpc('camera_my_access'); if (a?.edit || a?.manage) renderNfcPanel(box, { title: `Makine ${machine.code ?? ''}`.trim(), hash: machineLiveLink(machine.id) }); } catch { /* NFC bölümü yetkiye bağlı; hata görünmez */ } };
    try { rows = await rpc('machine_cameras', { p_machine: machine.id }); } catch { box.append(h('div', { 'data-testid': 'mlive-err' }, 'Kamera bilgisi alınamadı.')); return; }
    rows = (rows ?? []).filter((r) => r.active !== false);
    if (!rows.length) { box.append(h('div', { 'data-testid': 'mlive-none', style: 'color:#64748b' }, 'Bu makine için görüntüleyebileceğiniz kamera yok (tanımlı değil ya da erişiminiz yok).')); await nfc(); return; }
    const go = (id) => { location.hash = cameraDeepLink(id).slice(1); };
    if (rows.length === 1) { box.append(h('button', { type: 'button', class: 'btn primary', 'data-testid': 'mlive-go', onClick: () => go(rows[0].id) }, `Canlı Seyret · ${rows[0].name}`)); await nfc(); return; }
    box.append(h('div', { style: 'margin-bottom:8px;color:#475569' }, 'Bu makinede birden fazla kamera var. Hangisini izlemek istiyorsunuz?'),
        ...rows.map((r) => h('button', { type: 'button', class: 'btn', style: 'display:block;margin:6px 0;width:100%;text-align:left', 'data-testid': 'mlive-choice', onClick: () => go(r.id) }, `${r.cameraNo ? `${r.cameraNo} · ` : ''}${r.name}${r.ptz ? ' · PTZ' : ''}`)));
    await nfc();
}
