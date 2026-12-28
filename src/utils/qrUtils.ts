import QRCode from 'qrcode';
import jsQR from 'jsqr';

const qrCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 120;

function extractSerialNumber(elements: Array<{ role?: string; text?: string }>): string {
  const serialEl = elements.find(
    (el) => el.role === 'serial' || /N°\s*KS-/i.test(el.text || '')
  );
  const raw = (serialEl?.text || 'KS-0001').replace(/^N°\s*/i, '').trim();
  const cleaned = raw.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase().slice(0, 16);
  return cleaned || 'KS-0001';
}

function stableShortHash(input: string): string {
  // Fast deterministic 32-bit FNV-1a checksum encoded in base36 for compact preview QR codes.
  // Signed offline-verifiable tickets always pass their SHA-256 K1.<eventId>.<serial>.<token> payload explicitly.
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36).toUpperCase().padStart(7, '0').slice(0, 7);
}

export function buildTicketQrPayload(params: {
  title: string;
  elements?: Array<{ role?: string; text?: string }>;
  serialOverride?: string;
  eventId?: string;
  qrPayloadOverride?: string;
}): string {
  if (params.qrPayloadOverride && params.qrPayloadOverride.trim()) {
    return params.qrPayloadOverride.trim();
  }
  const serial = params.serialOverride
    ? params.serialOverride.replace(/^N°\s*/i, '').replace(/[^A-Za-z0-9_-]/g, '').toUpperCase().slice(0, 16) || 'KS-0001'
    : extractSerialNumber(params.elements || []);
  const eventCode = (params.eventId || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 10);
  const base = eventCode || `PRV${stableShortHash(params.title || 'KARTA')}`;
  const check = stableShortHash(`${params.title || 'KARTA'}|${serial}`);
  return `K1.${base}.${serial}.${check}`;
}

export async function generateQrDataUrl(
  payload: string,
  pixelSize = 260,
  colors?: { dark?: string; light?: string }
): Promise<string> {
  const size = Math.max(120, Math.min(800, Math.round(pixelSize)));
  const dark = colors?.dark || '#000000';
  const light = colors?.light || '#FFFFFF';
  const cacheKey = `${size}:${dark}:${light}:${payload}`;
  const cached = qrCache.get(cacheKey);
  if (cached) return cached;

  const dataUrl = await QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: size,
    color: {
      dark,
      light,
    },
  });

  if (qrCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = qrCache.keys().next().value;
    if (firstKey) qrCache.delete(firstKey);
  }
  qrCache.set(cacheKey, dataUrl);
  return dataUrl;
}

// Pure-JS FIPS 180-4 SHA-256 fallback (works on file:// and non-HTTPS origins where crypto.subtle is undefined)
export function sha256HexPureJs(asciiOrUtf8: string): string {
  const bytes = new TextEncoder().encode(asciiOrUtf8);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  const W = new Uint32Array(64);
  const ror = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ror(W[i - 15], 7) ^ ror(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = ror(W[i - 2], 17) ^ ror(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

function tryJsQrOnCanvasRegion(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLVideoElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  maxDim: number,
  highContrast = false
): string | null {
  if (sw <= 0 || sh <= 0) return null;
  const scale = Math.min(2, maxDim / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));
  canvas.width = dw;
  canvas.height = dh;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, dw, dh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  const imageData = ctx.getImageData(0, 0, dw, dh);
  if (highContrast) {
    const d = imageData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      const v = lum > 135 ? 255 : 0;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
  }
  const found = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return found?.data?.trim() || null;
}

export async function decodeQrFromImage(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement
): Promise<string | null> {
  // 1. Native BarcodeDetector if available (wrapped safely)
  try {
    const BD = (window as unknown as {
      BarcodeDetector?: new (opts: { formats: string[] }) => {
        detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
      };
    }).BarcodeDetector;
    if (BD) {
      const detector = new BD({ formats: ['qr_code'] });
      const codes = await detector.detect(img);
      const hit = codes.find((c) => c.rawValue && c.rawValue.trim());
      if (hit?.rawValue) return hit.rawValue.trim();
    }
  } catch {
    // Fall through to multi-pass jsQR
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const passes: Array<[number, number, number, number, number, boolean]> = [
    [0, 0, w, h, 1200, false],
    [0, 0, w, h, 800, false],
    [Math.round(w * 0.56), 0, Math.round(w * 0.44), h, 1000, false], // Right stub crop (ticket QR zone)
    [Math.round(w * 0.15), Math.round(h * 0.15), Math.round(w * 0.7), Math.round(h * 0.7), 1000, false],
    [0, 0, w, h, 1800, false],
    [Math.round(w * 0.56), 0, Math.round(w * 0.44), h, 1000, true], // Right stub high-contrast
    [0, 0, w, h, 1200, true], // Full image high-contrast
  ];

  for (const [sx, sy, sw, sh, maxDim, hc] of passes) {
    const hit = tryJsQrOnCanvasRegion(canvas, ctx, img, sx, sy, sw, sh, maxDim, hc);
    if (hit) return hit;
  }
  return null;
}

export function diagnoseCameraError(err: unknown): string {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return 'Caméra en direct indisponible sur ce lien ou navigateur. Appuyez sur « Prendre en photo le QR » : cela ouvre directement l’appareil photo de votre téléphone.';
  }
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: string }).name || '')
      : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Accès à la caméra refusé ou bloqué par la fenêtre. Autorisez la caméra dans votre navigateur, ouvrez le scanner en plein écran, ou appuyez sur « Prendre en photo le QR ».';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Aucune caméra détectée sur cet appareil. Utilisez « Prendre en photo le QR » ou « Choisir une image ».';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Caméra déjà utilisée par une autre application. Fermez-la puis réessayez.';
  }
  return 'Impossible de démarrer la caméra en direct. Utilisez « Prendre en photo le QR » ou « Choisir une image ».';
}

export async function openCameraStreamWithFallback(
  facing: 'environment' | 'user'
): Promise<MediaStream> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('mediaDevices_unavailable');
  }
  const candidates: MediaStreamConstraints[] = [
    {
      video: {
        facingMode: { ideal: facing },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    },
    { video: { facingMode: facing }, audio: false },
    { video: true, audio: false },
  ];
  let lastErr: unknown = null;
  for (const constraints of candidates) {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err) {
      lastErr = err;
      const name =
        err && typeof err === 'object' && 'name' in err
          ? String((err as { name?: string }).name || '')
          : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        throw err;
      }
    }
  }
  throw lastErr ?? new Error('camera_failed');
}
