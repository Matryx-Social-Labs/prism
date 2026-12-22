/* A photograph's colours, thrown into the room. Each photograph is drawn once, small and soft, and only scaled and faded after that,
   so nothing is blurred while the page scrolls. The picture is never read back, so photographs from other sites work. */
const W = 72, H = 72;
export const REST = 120;
export function ambience([a, b]) {
  let on = a, off = b, now = null;
  [a, b].forEach((c) => { c.width = W; c.height = H; });
  const paint = (img) => {
    const g = off.getContext('2d'), tiny = document.createElement('canvas'), t = tiny.getContext('2d');
    tiny.width = tiny.height = 7; t.drawImage(img, 0, 0, 7, 7);
    g.clearRect(0, 0, W, H); g.filter = 'blur(5px) saturate(2.2)'; g.imageSmoothingQuality = 'high'; g.drawImage(tiny, 0, 0, W, H); g.filter = 'none';
    g.globalAlpha = 0.42; g.fillStyle = getComputedStyle(off).color; g.fillRect(0, 0, W, H); g.globalAlpha = 1;   // through the subject's own glass, so a green photograph does not repaint a politics story
    g.globalCompositeOperation = 'destination-in';
    const f = g.createRadialGradient(W / 2, H / 2, W * 0.12, W / 2, H / 2, W / 2); f.addColorStop(0, '#000'); f.addColorStop(1, 'transparent');
    g.fillStyle = f; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    [on, off] = [off, on];
    on.classList.add('on'); off.classList.remove('on');
  };
  const take = (img) => {
    now = img;
    if (img.complete && img.naturalWidth) paint(img); else img.addEventListener('load', () => now === img && paint(img), { once: true });
  };
  /* Drawing a photograph makes the browser decode it there and then, up to 46 ms. So the room takes its colours once the page has come to rest;
     this is called on every frame of a scroll, and each call puts it off. The first photograph does not wait. */
  let rest = 0;
  return (img) => {
    clearTimeout(rest); if (!img || img === now) return;
    if (now) rest = setTimeout(take, REST, img); else take(img);
  };
}
/* The light at the hour being read. A colour that changes over 1.4 s is worked out again on the page's own thread for every frame of a scroll, so there are
   two lights in one place, and one fades up while the other fades down: the same change to look at, done by the compositor. */
export function sun(el, key, paint) {
  let [on, off] = [...el.children], now = null;
  return (t) => {
    if (key(t) === now) return; now = key(t);
    [on, off] = [off, on]; paint(on, t); on.classList.add('on'); off.classList.remove('on');
  };
}
