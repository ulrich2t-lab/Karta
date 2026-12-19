import QRCode from 'qrcode';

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
  const base = eventCode || `EV${stableShortHash(params.title || 'KARTA')}`;
  const check = stableShortHash(`${params.title || 'KARTA'}|${serial}`);
  return `K1.${base}.${serial}.${check}`;
}

export async function generateQrDataUrl(
  payload: string,
  pixelSize = 260
): Promise<string> {
  const size = Math.max(120, Math.min(800, Math.round(pixelSize)));
  const cacheKey = `${size}:${payload}`;
  const cached = qrCache.get(cacheKey);
  if (cached) return cached;

  const dataUrl = await QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: size,
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });

  if (qrCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = qrCache.keys().next().value;
    if (firstKey) qrCache.delete(firstKey);
  }
  qrCache.set(cacheKey, dataUrl);
  return dataUrl;
}
