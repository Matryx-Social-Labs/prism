/* The rim of a small control bends what passes beneath it. Chromium only: elsewhere the same control is blurred glass.
   shortcut: detected by engine name because @supports accepts url() where it is not drawn; drop when WebKit ships it. */
const can = navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium') && !matchMedia('(prefers-reduced-transparency:reduce)').matches;
let k = 0;
const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute'; svg.setAttribute('aria-hidden', 'true');
if (can) document.body.append(svg);

function map(w, h, r, bezel) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), p = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = Math.abs(x + 0.5 - w / 2) - (w / 2 - r), py = Math.abs(y + 0.5 - h / 2) - (h / 2 - r);
    const ox = Math.max(px, 0), oy = Math.max(py, 0), d = r - Math.hypot(ox, oy) - Math.min(Math.max(px, py), 0); // distance in from the rim
    let nx = 0, ny = 0;
    if (ox || oy) { const l = Math.hypot(ox, oy); nx = ox / l; ny = oy / l; } else if (px > py) nx = 1; else ny = 1;
    const t = Math.min(1, Math.max(0, d / bezel)), m = (1 - t) ** 2.2, i = (y * w + x) * 4;
    p[i] = 128 - 127 * nx * Math.sign(x + 0.5 - w / 2) * m; p[i + 1] = 128 - 127 * ny * Math.sign(y + 0.5 - h / 2) * m; p[i + 2] = 128; p[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return c.toDataURL();
}

export function refract(el, { bezel = 22, scale = 64, blur = 9, tail = 'saturate(1.8) brightness(.66)', light = 'saturate(1.6) brightness(1.12)' } = {}) {
  if (!can) return;
  const id = `rim-${++k}`;
  let t = 0;
  const make = () => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (w < 20 || h < 20) return;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    document.getElementById(id)?.remove();
    svg.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/><feImage href="${map(w, h, r, bezel)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feDisplacementMap in="b" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`);
    apply();
  };
  const apply = () => {
    const solid = document.documentElement.dataset.glass === 'solid';
    el.style.backdropFilter = solid ? '' : `url(#${id}) ${document.documentElement.dataset.theme === 'light' ? light : tail}`;
  };
  new ResizeObserver(() => { clearTimeout(t); el.style.backdropFilter = ''; t = setTimeout(make, 90); }).observe(el);
  new MutationObserver(apply).observe(document.documentElement, { attributeFilter: ['data-theme', 'data-glass'] });
}
