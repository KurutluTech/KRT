// KMI r26 · Ana sayfadaki belirgin KAMERALAR butonu. Yalnız kamera izleme erişimi olan kullanıcıya çizilir (yetkisizde hiç yoktur); tıklayınca sol menüdeki "Kameralar" ile aynı ekrana gider.
import { h } from '../../../../packages/ui/src/h.js';
import { iconSvg } from '../nav.js';
import { CAMERA_CSS } from './cameraCss.js';
export function cameraHomeButton(access) {
    const c = access?.camera;
    if (!(c?.enabled && c?.view)) return null;
    const ic = h('span', { class: 'ic' }); ic.innerHTML = iconSvg('camera', 28);
    const n = c.cameraCount > 0 ? `${c.cameraCount} kamera` : 'canlı görüntü';
    return h('div', { 'data-testid': 'home-camera-host' }, h('style', {}, CAMERA_CSS),
        h('a', { href: '#/kameralar', class: 'cam-home-btn', 'data-testid': 'home-camera-btn', 'aria-label': 'Kameralar: canlı görüntü' }, h('span', { class: 'ic' }, ic), h('span', {}, h('b', {}, 'KAMERALAR'), h('span', { class: 's' }, `${n} · bina içi · bina dışı · CNC içi`)), h('span', { class: 'go', 'aria-hidden': 'true' }, '›')));
}
