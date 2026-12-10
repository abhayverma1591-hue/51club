import type { AviatorChannel } from '../shared/financeTypes';

export const AVIATOR_BG_MUSIC_URL = '/assets/audio/aviator-bg-music.mp3?v=2';
export const AVIATOR_CRASH_SFX_URL = '/assets/audio/aviator-crash-sfx.mp3?v=2';

const SPRIBE_POWERED_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 110" fill="none">` +
  `<text x="130" y="28" text-anchor="middle" font-family="'Inter',system-ui,sans-serif" font-weight="600" font-size="13" letter-spacing="3.5" fill="#9ca3af">POWERED BY</text>` +
  `<text x="130" y="72" text-anchor="middle" font-family="'Plus Jakarta Sans','Inter',system-ui,sans-serif" font-weight="800" font-size="38" letter-spacing="4" fill="#ffffff">SPRIBE</text>` +
  `<text x="130" y="96" text-anchor="middle" font-family="'Inter',system-ui,sans-serif" font-weight="500" font-size="11" letter-spacing="2.2" fill="#e50539">INSIGHTFUL ENTERTAINMENT</text>` +
  `</svg>`;

export const AVIATOR_WORDMARK_LOGO_URL = 'https://i.ibb.co/ynCZQ2gn/file-00000000beac8211a3944559d654d0ee.png';
export const SPRIBE_POWERED_LOGO_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SPRIBE_POWERED_SVG)}`;
export const AVIATOR_LOADER_LOGO_URL = '/assets/aviator-loader-logo.png';
export const AVIATOR_UFC_PARTNER_URL = '/assets/aviator-ufc-partner.png';
export const AVIATOR_SPRIBE_S_URL = '/assets/spribe-s-logo.png';

// Keep strong references to preloaded HTMLImageElement instances so decoded bitmaps stay hot in memory
const imageCache = new Map<string, HTMLImageElement>();
const readyUrls = new Set<string>();
const inflightPromises = new Map<string, Promise<boolean>>();

export function isImagePreloaded(url: string): boolean {
  if (readyUrls.has(url)) return true;
  const cached = imageCache.get(url);
  if (cached && cached.complete && cached.naturalWidth > 0) {
    readyUrls.add(url);
    return true;
  }
  return false;
}

export function preloadImage(url: string, timeoutMs = 3500): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (isImagePreloaded(url)) return Promise.resolve(true);

  const existing = inflightPromises.get(url);
  if (existing) return existing;

  const promise = new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (ok) readyUrls.add(url);
      inflightPromises.delete(url);
      resolve(ok);
    };

    const timer = window.setTimeout(() => finish(false), timeoutMs);

    const img = imageCache.get(url) ?? new Image();
    img.decoding = 'sync';
    img.referrerPolicy = 'no-referrer';
    imageCache.set(url, img);

    const handleDecode = () => {
      if (typeof img.decode === 'function') {
        img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(img.naturalWidth > 0));
      } else {
        finish(img.naturalWidth > 0);
      }
    };

    if (img.src && img.complete && img.naturalWidth > 0) {
      handleDecode();
      return;
    }

    img.onload = handleDecode;
    img.onerror = () => finish(false);
    img.src = url;
  });

  inflightPromises.set(url, promise);
  return promise;
}

export function preloadAviatorImages(channel?: AviatorChannel, timeoutMs = 3500): Promise<boolean[]> {
  const urls: string[] = [
    AVIATOR_WORDMARK_LOGO_URL,
    AVIATOR_UFC_PARTNER_URL,
    AVIATOR_SPRIBE_S_URL,
  ];
  if (!channel || channel === 'spribe') {
    urls.unshift(SPRIBE_POWERED_LOGO_URL);
  }
  if (!channel || channel === 'main') {
    urls.push(AVIATOR_LOADER_LOGO_URL);
  }
  return Promise.all(urls.map((u) => preloadImage(u, timeoutMs)));
}
