import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DesignProject } from '../types/karta.ts';
import { renderProjectToCanvas } from './canvasRenderer.ts';
import { sha256HexPureJs } from './qrUtils.ts';

export interface SignedQrTicket {
  serial: string;
  category: string;
  token: string;
  hash: string;
  qrPayload: string;
}

export interface OfflineTicketManifest {
  version: 1;
  eventId: string;
  eventName: string;
  eventDate?: string;
  eventVenue?: string;
  createdAt: string;
  tickets: Array<{
    serial: string;
    category: string;
    hash: string;
  }>;
}

export interface OfflineScanRecord {
  serial: string;
  category: string;
  verdict: 'valid' | 'duplicate' | 'invalid';
  scannedAt: string;
  rawCode?: string;
}

const STORAGE_PREFIX = 'karta_offline_scanner_';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomHex(byteCount: number): string {
  const arr = new Uint8Array(byteCount);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

export async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return bytesToHex(new Uint8Array(digest));
    }
  } catch {
    // Fall back to pure-JS FIPS 180-4 SHA-256 on non-secure origins (e.g. file://)
  }
  return sha256HexPureJs(input);
}

export function explainQrMismatch(code: string, activeEventId: string): string {
  const trimmed = code.trim();
  if (trimmed.startsWith('K1.')) {
    const parts = trimmed.split('.');
    const scannedEvent = parts[1] || '';
    const scannedSerial = parts[2] || '';
    if (scannedEvent.startsWith('PRV')) {
      return `QR d’aperçu détecté (${scannedSerial || 'modèle'}). Générez et imprimez la planche PDF dans « Billets QR & Scanner » pour le contrôle.`;
    }
    if (scannedEvent && scannedEvent !== activeEventId) {
      return `Ce billet appartient à un autre événement (${scannedEvent}). Sélectionnez ce manifeste (actif : ${activeEventId}).`;
    }
  }
  return 'Ce QR code ne correspond pas à cet événement.';
}

function sanitizePdfText(value: string): string {
  // pdf-lib StandardFonts (Helvetica) support WinAnsi / Latin-1 characters cleanly.
  // Replace typographic punctuation and strip unsupported glyphs to prevent encoding errors.
  return value
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function generateQrTicketBatch(params: {
  eventName: string;
  eventDate?: string;
  eventVenue?: string;
  batches: Array<{ category: string; count: number }>;
}): Promise<{
  manifest: OfflineTicketManifest;
  tickets: SignedQrTicket[];
}> {
  const eventId = `EV${randomHex(4).toUpperCase()}`;
  const eventSecret = randomHex(16);
  const tickets: SignedQrTicket[] = [];
  let seq = 1;

  for (const batch of params.batches) {
    const qty = Math.max(0, Math.min(500, Math.floor(batch.count)));
    const category = batch.category.trim().slice(0, 40) || 'Standard';
    for (let i = 0; i < qty; i++) {
      const serial = `KS-${String(seq).padStart(4, '0')}`;
      seq += 1;
      const token = randomHex(6).toUpperCase();
      const qrPayload = `K1.${eventId}.${serial}.${token}`;
      const hash = await sha256Hex(`${qrPayload}|${eventSecret}`);
      tickets.push({
        serial,
        category,
        token,
        hash,
        qrPayload,
      });
    }
  }

  // Embed verification token hash only (never eventSecret) into the offline manifest.
  // For standalone offline verification, we store sha256(qrPayload) so any scanned QR
  // string is hashed on the device and matched against the pre-loaded valid set!
  const offlineTickets = await Promise.all(
    tickets.map(async (tk) => ({
      serial: tk.serial,
      category: tk.category,
      hash: await sha256Hex(tk.qrPayload),
    }))
  );

  const manifest: OfflineTicketManifest = {
    version: 1,
    eventId,
    eventName: params.eventName.trim() || 'Événement Karta Services',
    eventDate: params.eventDate?.trim() || undefined,
    eventVenue: params.eventVenue?.trim() || undefined,
    createdAt: new Date().toISOString(),
    tickets: offlineTickets,
  };

  return { manifest, tickets };
}

export function saveManifestToLocalScanner(manifest: OfflineTicketManifest): void {
  localStorage.setItem(`${STORAGE_PREFIX}active_manifest`, JSON.stringify(manifest));
  try {
    const list = listSavedManifests().filter((m) => m.eventId !== manifest.eventId);
    list.unshift(manifest);
    localStorage.setItem(`${STORAGE_PREFIX}saved_manifests`, JSON.stringify(list.slice(0, 12)));
  } catch {
    // ignore storage quota errors
  }
}

export function listSavedManifests(): OfflineTicketManifest[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}saved_manifests`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineTicketManifest[];
    return Array.isArray(parsed)
      ? parsed.filter((m) => m && m.eventId && Array.isArray(m.tickets))
      : [];
  } catch {
    return [];
  }
}

export function saveProjectQrBatch(
  projectId: string,
  manifest: OfflineTicketManifest,
  tickets: SignedQrTicket[]
): void {
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}project_${projectId}`,
      JSON.stringify({ manifest, tickets })
    );
  } catch {
    // ignore storage quota errors
  }
  saveManifestToLocalScanner(manifest);
}

export function loadProjectQrBatch(projectId: string): {
  manifest: OfflineTicketManifest;
  tickets: SignedQrTicket[];
} | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}project_${projectId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      manifest?: OfflineTicketManifest;
      tickets?: SignedQrTicket[];
    };
    if (
      parsed?.manifest?.eventId &&
      Array.isArray(parsed.manifest.tickets) &&
      Array.isArray(parsed.tickets)
    ) {
      return { manifest: parsed.manifest, tickets: parsed.tickets };
    }
    return null;
  } catch {
    return null;
  }
}

export function loadManifestFromLocalScanner(): OfflineTicketManifest | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}active_manifest`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineTicketManifest;
    if (parsed && Array.isArray(parsed.tickets) && parsed.eventId) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function loadScanState(eventId: string): {
  used: Record<string, string>;
  log: OfflineScanRecord[];
} {
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}state_${eventId}`);
    if (!raw) return { used: {}, log: [] };
    const parsed = JSON.parse(raw) as {
      used?: Record<string, string>;
      log?: OfflineScanRecord[];
    };
    return {
      used: parsed.used ?? {},
      log: Array.isArray(parsed.log) ? parsed.log : [],
    };
  } catch {
    return { used: {}, log: [] };
  }
}

export function saveScanState(
  eventId: string,
  state: { used: Record<string, string>; log: OfflineScanRecord[] }
): void {
  localStorage.setItem(`${STORAGE_PREFIX}state_${eventId}`, JSON.stringify(state));
}

export function buildTicketCsv(tickets: SignedQrTicket[]): string {
  const header = 'serie,categorie,code_qr';
  const rows = tickets.map((t) =>
    [t.serial, `"${t.category.replace(/"/g, '""')}"`, t.qrPayload].join(',')
  );
  return [header, ...rows].join('\n');
}

export function buildScanLogCsv(log: OfflineScanRecord[]): string {
  const header = 'horodatage,serie,categorie,resultat,code';
  const rows = log.map((r) =>
    [
      r.scannedAt,
      r.serial,
      `"${r.category.replace(/"/g, '""')}"`,
      r.verdict,
      `"${(r.rawCode || '').replace(/"/g, '""')}"`,
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

export async function exportQrTicketSheetPdf(
  project: DesignProject,
  manifest: OfflineTicketManifest,
  tickets: SignedQrTicket[]
): Promise<{ blob: Blob; filename: string }> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${manifest.eventName} · Billets QR`);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  // A4 portrait: 595.28 x 841.89 pt — fit actual designed ticket aspect ratio cleanly (up to 2 cols x 5-6 rows)
  const pageW = 595.28;
  const pageH = 841.89;
  const marginX = 24;
  const marginY = 30;
  const gapX = 12;
  const gapY = 12;
  const cols = 2;
  const cardW = (pageW - marginX * 2 - gapX * (cols - 1)) / cols;
  const ratio = Math.max(0.25, Math.min(0.85, (project.heightCm || 8) / (project.widthCm || 21)));
  const cardH = cardW * ratio;
  const rows = Math.max(1, Math.min(6, Math.floor((pageH - marginY * 2 + gapY) / (cardH + gapY))));
  const perPage = cols * rows;
  const totalGridH = rows * cardH + (rows - 1) * gapY;
  const startY = pageH - (pageH - totalGridH) / 2;
  const cutColor = rgb(0.35, 0.35, 0.35);

  for (let idx = 0; idx < tickets.length; idx++) {
    if (idx % perPage === 0) {
      doc.addPage([pageW, pageH]);
      const p = doc.getPage(doc.getPageCount() - 1);
      p.drawText(
        sanitizePdfText(
          `${manifest.eventName} - ID ${manifest.eventId} - Page ${doc.getPageCount()} - Imprimer a 100%`
        ),
        { x: marginX, y: 12, size: 7, font: fontRegular, color: cutColor }
      );
    }
    const page = doc.getPage(doc.getPageCount() - 1);
    const localIdx = idx % perPage;
    const col = localIdx % cols;
    const row = Math.floor(localIdx / cols);
    const x = marginX + col * (cardW + gapX);
    const y = startY - row * (cardH + gapY) - cardH;

    const tk = tickets[idx];
    const canvas = await renderProjectToCanvas(project, {
      dpi: 200,
      includeBleed: false,
      side: 'recto',
      watermark: false,
      serialOverride: `N° ${tk.serial}`,
      qrPayloadOverride: tk.qrPayload,
      qrLabelOverride: tk.category,
    });
    const jpgBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Échec rendu billet QR'))), 'image/jpeg', 0.94);
    });
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const ticketImg = await doc.embedJpg(jpgBytes);

    page.drawImage(ticketImg, {
      x,
      y,
      width: cardW,
      height: cardH,
    });

    // Subtle corner cut guides
    const m = 5;
    page.drawLine({ start: { x: x - m, y }, end: { x: x - 1, y }, thickness: 0.4, color: cutColor });
    page.drawLine({ start: { x: x + cardW + 1, y }, end: { x: x + cardW + m, y }, thickness: 0.4, color: cutColor });
    page.drawLine({ start: { x: x - m, y: y + cardH }, end: { x: x - 1, y: y + cardH }, thickness: 0.4, color: cutColor });
    page.drawLine({ start: { x: x + cardW + 1, y: y + cardH }, end: { x: x + cardW + m, y: y + cardH }, thickness: 0.4, color: cutColor });

    if ((idx + 1) % 4 === 0) await new Promise((r) => setTimeout(r, 0));
  }

  const pdfBytes = await doc.save();
  const safeSlug = manifest.eventName
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  return {
    blob: new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
    filename: `tickets-qr-${safeSlug || 'event'}.pdf`,
  };
}

async function fetchJsQrInlineSource(): Promise<string> {
  try {
    const res = await fetch('/jsQR.js');
    if (!res.ok) return '';
    const src = await res.text();
    if (!src.includes('jsQR')) return '';
    // Escape closing script tags defensively
    return src.replace(/<\/script/gi, '<\\/script');
  } catch {
    return '';
  }
}

export async function buildStandaloneScannerHtml(
  manifest: OfflineTicketManifest
): Promise<{ blob: Blob; filename: string }> {
  const jsQrCode = await fetchJsQrInlineSource();
  const safeManifestJson = JSON.stringify(manifest).replace(/</g, '\\u003c');
  const escapedEventName = manifest.eventName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <title>Scanner Hors Connexion — ${escapedEventName}</title>
  <style>
    :root { --bg:#0F0E12; --card:#17151D; --gold:#D9A441; --gold-soft:#F2CE7A; --ivory:#FAF6EE; --muted:#A8A29E; --ok:#059669; --err:#DC2626; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--ivory); min-height:100vh; }
    .wrap { max-width:540px; margin:0 auto; padding:16px; }
    header { display:flex; align-items:center; justify-content:space-between; gap:10px; border-bottom:1px solid rgba(217,164,65,.28); padding-bottom:12px; }
    .brand { display:flex; align-items:center; gap:8px; font-weight:800; font-size:15px; }
    .badge { width:28px; height:28px; border-radius:6px; background:var(--gold); color:var(--bg); display:inline-flex; align-items:center; justify-content:center; font-weight:900; }
    .offline { font-size:11px; color:var(--gold-soft); border:1px solid rgba(217,164,65,.4); padding:4px 8px; border-radius:999px; white-space:nowrap; }
    .title { margin:14px 0 4px; font-size:20px; font-weight:800; }
    .sub { margin:0 0 14px; font-size:12px; color:var(--muted); }
    .stats { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:14px; }
    .stat { background:var(--card); border:1px solid rgba(255,255,255,.1); border-radius:12px; padding:10px; text-align:center; }
    .stat .n { font-size:22px; font-weight:800; font-variant-numeric:tabular-nums; }
    .stat .l { font-size:11px; color:var(--muted); margin-top:2px; }
    .cam { position:relative; background:#000; border-radius:16px; overflow:hidden; border:2px solid rgba(217,164,65,.45); aspect-ratio:1/1; display:flex; align-items:center; justify-content:center; }
    video { width:100%; height:100%; object-fit:cover; }
    .aim { position:absolute; width:64%; height:64%; border:2px solid rgba(242,206,122,.85); border-radius:14px; box-shadow:0 0 0 999px rgba(0,0,0,.35); pointer-events:none; }
    .controls { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:12px 0; }
    button, label.btn { appearance:none; border:none; border-radius:10px; min-height:46px; font-weight:700; font-size:13px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:0 12px; text-align:center; }
    .primary { background:var(--gold); color:var(--bg); }
    .ghost { background:var(--card); color:var(--ivory); border:1px solid rgba(255,255,255,.18); }
    .danger { background:rgba(220,38,38,.18); color:#FCA5A5; border:1px solid rgba(220,38,38,.45); }
    .manual { display:flex; gap:8px; margin-bottom:14px; }
    .manual input { flex:1; min-height:44px; border-radius:10px; border:1px solid rgba(255,255,255,.22); background:var(--card); color:var(--ivory); padding:0 12px; font-size:14px; }
    .verdict { position:fixed; inset:0; z-index:99; display:none; flex-direction:column; align-items:center; justify-content:center; padding:24px; text-align:center; color:#fff; }
    .verdict.show { display:flex; }
    .verdict.ok { background:var(--ok); }
    .verdict.err { background:var(--err); }
    .verdict h2 { font-size:32px; margin:0 0 10px; }
    .verdict p { font-size:18px; margin:4px 0; }
    .verdict small { font-size:13px; opacity:.9; margin-top:6px; }
    .verdict button { margin-top:24px; min-width:220px; background:#fff; color:#111; }
    .panel { background:var(--card); border:1px solid rgba(255,255,255,.1); border-radius:14px; padding:12px; margin-top:12px; }
    .panel h3 { margin:0 0 8px; font-size:13px; color:var(--gold-soft); }
    .log { max-height:200px; overflow-y:auto; font-size:12px; }
    .log-row { display:flex; justify-content:space-between; gap:8px; padding:6px 0; border-bottom:1px solid rgba(255,255,255,.07); }
    .tag-ok { color:#34D399; font-weight:700; }
    .tag-err { color:#FCA5A5; font-weight:700; }
    .hidden { display:none !important; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="brand"><span class="badge">K</span><span>Scanner Karta</span></div>
      <div class="offline">100% hors connexion</div>
    </header>
    <div class="title" id="evName"></div>
    <div class="sub" id="evMeta"></div>

    <div class="stats">
      <div class="stat"><div class="n" style="color:#34D399" id="sValid">0</div><div class="l">Validés</div></div>
      <div class="stat"><div class="n" style="color:#F2CE7A" id="sRemain">0</div><div class="l">Restants</div></div>
      <div class="stat"><div class="n" style="color:#FCA5A5" id="sRefused">0</div><div class="l">Refusés</div></div>
    </div>

    <div class="cam">
      <video id="video" playsinline webkit-playsinline autoplay muted></video>
      <div class="aim"></div>
      <div id="camHint" style="position:absolute;padding:16px;font-size:13px;color:#E7E5E4;text-align:center;">
        Appuyez sur « Démarrer la caméra » ou « Prendre en photo le QR »
      </div>
    </div>

    <div id="camError" class="hidden" style="margin-top:10px;padding:10px 12px;border-radius:10px;border:1px solid rgba(244,63,94,.45);background:rgba(136,19,55,.4);font-size:12px;color:#FECDD3;"></div>

    <div class="controls">
      <button id="btnCam" class="primary">Démarrer la caméra</button>
      <button id="btnFlip" class="ghost">Changer caméra</button>
    </div>

    <div class="controls" style="margin-top:0;">
      <label class="btn primary" style="grid-column:1 / -1;">Prendre en photo le QR<input id="camCapture" type="file" accept="image/*" capture="environment" class="hidden" /></label>
    </div>

    <div class="manual">
      <input id="manualCode" type="text" placeholder="N° de série (ex : KS-0001)" />
      <button id="btnManual" class="primary">Vérifier</button>
    </div>

    <div class="controls">
      <label class="btn ghost">Choisir une image<input id="fileScan" type="file" accept="image/*" class="hidden" /></label>
      <button id="btnCsv" class="ghost">Exporter journal CSV</button>
    </div>

    <div class="panel">
      <h3>Derniers contrôles (<span id="logCount">0</span>)</h3>
      <div class="log" id="logList"></div>
    </div>

    <div class="controls" style="margin-top:12px;">
      <button id="btnBackup" class="ghost">Sauvegarder JSON</button>
      <label class="btn ghost">Fusionner JSON<input id="fileMerge" type="file" accept=".json" class="hidden" /></label>
    </div>
    <button id="btnReset" class="danger" style="width:100%;margin-top:4px;">Réinitialiser le compteur local</button>
  </div>

  <div id="verdict" class="verdict">
    <h2 id="vTitle"></h2>
    <p id="vMain"></p>
    <small id="vSub"></small>
    <button id="vClose">Continuer le scan</button>
  </div>

  <canvas id="cvs" class="hidden"></canvas>
  <script>${jsQrCode}</script>
  <script>
    const MANIFEST = ${safeManifestJson};
    const KEY = "karta_standalone_" + MANIFEST.eventId;
    const byHash = new Map();
    const bySerial = new Map();
    for (const tk of MANIFEST.tickets) {
      byHash.set(tk.hash, tk);
      bySerial.set(tk.serial.toUpperCase(), tk);
    }

    function esc(s) {
      return String(s || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    }

    function showErr(msg) {
      const box = document.getElementById("camError");
      if (!msg) { box.className = "hidden"; box.textContent = ""; return; }
      box.className = "";
      box.textContent = msg;
    }

    let state = { used: {}, log: [] };
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && saved.used && Array.isArray(saved.log)) state = saved;
    } catch {}

    function persist() { localStorage.setItem(KEY, JSON.stringify(state)); renderStats(); }
    function beep(ok) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = ok ? "sine" : "sawtooth";
        o.frequency.value = ok ? 880 : 210;
        g.gain.value = 0.08;
        o.connect(g); g.connect(ctx.destination);
        o.start(); o.stop(ctx.currentTime + (ok ? 0.16 : 0.35));
      } catch {}
      try { navigator.vibrate && navigator.vibrate(ok ? [80] : [180,80,180]); } catch {}
    }

    // Pure-JS FIPS 180-4 SHA-256 fallback so file:// and non-HTTPS verify signed tickets accurately
    function sha256PureJs(str) {
      const bytes = new TextEncoder().encode(str);
      const K = new Uint32Array([
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
      ]);
      const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
      const bitLen = bytes.length * 8;
      const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
      const padded = new Uint8Array(paddedLen);
      padded.set(bytes); padded[bytes.length] = 0x80;
      const view = new DataView(padded.buffer);
      view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
      view.setUint32(paddedLen - 4, bitLen >>> 0, false);
      const W = new Uint32Array(64);
      const ror = (x, n) => (x >>> n) | (x << (32 - n));
      for (let off = 0; off < paddedLen; off += 64) {
        for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4, false);
        for (let i = 16; i < 64; i++) {
          const s0 = ror(W[i-15],7) ^ ror(W[i-15],18) ^ (W[i-15] >>> 3);
          const s1 = ror(W[i-2],17) ^ ror(W[i-2],19) ^ (W[i-2] >>> 10);
          W[i] = (W[i-16] + s0 + W[i-7] + s1) >>> 0;
        }
        let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
        for (let i = 0; i < 64; i++) {
          const S1 = ror(e,6) ^ ror(e,11) ^ ror(e,25);
          const ch = (e & f) ^ (~e & g);
          const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
          const S0 = ror(a,2) ^ ror(a,13) ^ ror(a,22);
          const maj = (a & b) ^ (a & c) ^ (b & c);
          const t2 = (S0 + maj) >>> 0;
          h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
        }
        H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
        H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
      }
      return Array.from(H).map(x => x.toString(16).padStart(8,"0")).join("");
    }

    async function sha256(str) {
      try {
        if (window.crypto && crypto.subtle) {
          const buf = new TextEncoder().encode(str);
          const hash = await crypto.subtle.digest("SHA-256", buf);
          return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
        }
      } catch {}
      return sha256PureJs(str);
    }

    function explainMismatch(code) {
      if (code.startsWith("K1.")) {
        const parts = code.split(".");
        const ev = parts[1] || "";
        const ser = parts[2] || "";
        if (ev.startsWith("PRV")) {
          return "QR d'aperçu détecté (" + (ser || "modèle") + "). Utilisez la planche PDF générée dans « Billets QR & Scanner ».";
        }
        if (ev && ev !== MANIFEST.eventId) {
          return "Ce billet appartient à un autre événement (" + ev + "). Scanner actif : " + MANIFEST.eventId + ".";
        }
      }
      return "Ce code n'appartient pas à cet événement.";
    }

    document.getElementById("evName").textContent = MANIFEST.eventName;
    document.getElementById("evMeta").textContent = [MANIFEST.eventDate, MANIFEST.eventVenue, MANIFEST.tickets.length + " billets", "ID " + MANIFEST.eventId].filter(Boolean).join(" · ");

    function renderStats() {
      const validCount = Object.keys(state.used).length;
      const refusedCount = state.log.filter(r => r.verdict !== "valid").length;
      document.getElementById("sValid").textContent = String(validCount);
      document.getElementById("sRemain").textContent = String(Math.max(0, MANIFEST.tickets.length - validCount));
      document.getElementById("sRefused").textContent = String(refusedCount);
      document.getElementById("logCount").textContent = String(state.log.length);
      const el = document.getElementById("logList");
      el.innerHTML = state.log.slice(0, 40).map(r => {
        const time = new Date(r.scannedAt).toLocaleTimeString();
        const cls = r.verdict === "valid" ? "tag-ok" : "tag-err";
        const lbl = r.verdict === "valid" ? "VALIDE" : r.verdict === "duplicate" ? "DÉJÀ UTILISÉ" : "INVALIDE";
        return '<div class="log-row"><span><strong>' + esc(r.serial) + '</strong> · ' + esc(r.category) + '</span><span class="' + cls + '">' + lbl + ' (' + esc(time) + ')</span></div>';
      }).join("");
    }
    renderStats();

    let verdictOpen = false;
    let lastCode = "", lastAt = 0;
    function showVerdict(ok, title, main, sub) {
      verdictOpen = true;
      showErr("");
      beep(ok);
      const v = document.getElementById("verdict");
      v.className = "verdict show " + (ok ? "ok" : "err");
      document.getElementById("vTitle").textContent = title;
      document.getElementById("vMain").textContent = main;
      document.getElementById("vSub").textContent = sub || "";
    }
    document.getElementById("vClose").onclick = () => {
      document.getElementById("verdict").className = "verdict";
      verdictOpen = false;
    };

    async function verifyRaw(raw, allowSerialLookup) {
      const code = (raw || "").trim();
      if (!code) return;
      const now = Date.now();
      if (code === lastCode && now - lastAt < 1800) return;
      lastCode = code; lastAt = now;

      let tk = null;
      const h = await sha256(code);
      tk = byHash.get(h) || null;
      if (!tk && allowSerialLookup) {
        tk = bySerial.get(code.toUpperCase()) || null;
      }

      const ts = new Date().toISOString();
      if (!tk) {
        state.log.unshift({ serial: "—", category: "Inconnu", verdict: "invalid", scannedAt: ts, rawCode: code.slice(0, 64) });
        persist();
        showVerdict(false, "INVALIDE", "Ticket non reconnu", explainMismatch(code));
        return;
      }

      if (state.used[tk.serial]) {
        const prev = new Date(state.used[tk.serial]).toLocaleTimeString();
        state.log.unshift({ serial: tk.serial, category: tk.category, verdict: "duplicate", scannedAt: ts });
        persist();
        showVerdict(false, "DÉJÀ UTILISÉ", tk.serial + " · " + tk.category, "Déjà validé à " + prev);
        return;
      }

      state.used[tk.serial] = ts;
      state.log.unshift({ serial: tk.serial, category: tk.category, verdict: "valid", scannedAt: ts });
      persist();
      showVerdict(true, "VALIDE", tk.serial + " · " + tk.category, "Entrée autorisée");
    }

    // Camera & multi-pass QR Scanning
    let stream = null, raf = 0, facing = "environment", frameCount = 0, detecting = false;
    const video = document.getElementById("video");
    const cvs = document.getElementById("cvs");
    const ctx2d = cvs.getContext("2d", { willReadFrequently: true });
    let detector = null;
    try {
      if ("BarcodeDetector" in window) {
        detector = new BarcodeDetector({ formats: ["qr_code"] });
      }
    } catch { detector = null; }

    function tryJsQrRegion(src, sx, sy, sw, sh, maxDim, hc) {
      if (!window.jsQR || sw <= 0 || sh <= 0) return null;
      const scale = Math.min(2, maxDim / Math.max(sw, sh));
      const dw = Math.max(1, Math.round(sw * scale));
      const dh = Math.max(1, Math.round(sh * scale));
      cvs.width = dw; cvs.height = dh;
      ctx2d.fillStyle = "#FFFFFF";
      ctx2d.fillRect(0, 0, dw, dh);
      ctx2d.drawImage(src, sx, sy, sw, sh, 0, 0, dw, dh);
      const data = ctx2d.getImageData(0, 0, dw, dh);
      if (hc) {
        const d = data.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = d[i] * 0.299 + d[i+1] * 0.587 + d[i+2] * 0.114;
          const v = lum > 135 ? 255 : 0;
          d[i] = v; d[i+1] = v; d[i+2] = v;
        }
      }
      const found = window.jsQR(data.data, data.width, data.height, { inversionAttempts: "attemptBoth" });
      return found && found.data ? found.data.trim() : null;
    }

    async function decodeImageMultiPass(img) {
      if (detector) {
        try {
          const codes = await detector.detect(img);
          if (codes && codes.length && codes[0].rawValue) return codes[0].rawValue.trim();
        } catch {}
      }
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const passes = [
        [0, 0, w, h, 1200, false],
        [0, 0, w, h, 800, false],
        [Math.round(w * 0.56), 0, Math.round(w * 0.44), h, 1000, false],
        [Math.round(w * 0.15), Math.round(h * 0.15), Math.round(w * 0.7), Math.round(h * 0.7), 1000, false],
        [0, 0, w, h, 1800, false],
        [Math.round(w * 0.56), 0, Math.round(w * 0.44), h, 1000, true],
        [0, 0, w, h, 1200, true]
      ];
      for (const p of passes) {
        const hit = tryJsQrRegion(img, p[0], p[1], p[2], p[3], p[4], p[5]);
        if (hit) return hit;
      }
      return null;
    }

    async function stopCam() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      document.getElementById("camHint").style.display = "block";
      document.getElementById("btnCam").textContent = "Démarrer la caméra";
    }

    async function tick() {
      if (!stream) return;
      if (!verdictOpen && !detecting && video.readyState >= 2 && video.videoWidth > 0) {
        detecting = true;
        try {
          let hit = null;
          if (detector) {
            try {
              const codes = await detector.detect(video);
              if (codes && codes.length && codes[0].rawValue) hit = codes[0].rawValue.trim();
            } catch {}
          }
          if (!hit && window.jsQR) {
            const vw = video.videoWidth, vh = video.videoHeight;
            frameCount++;
            if (frameCount % 2 === 1) {
              hit = tryJsQrRegion(video, 0, 0, vw, vh, 720, false);
            } else {
              const cw = Math.round(vw * 0.65), ch = Math.round(vh * 0.65);
              hit = tryJsQrRegion(video, Math.round((vw - cw)/2), Math.round((vh - ch)/2), cw, ch, 520, false);
            }
          }
          if (hit) await verifyRaw(hit, false);
        } finally {
          detecting = false;
        }
      }
      raf = requestAnimationFrame(tick);
    }

    async function startCam() {
      await stopCam();
      showErr("");
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showErr("Caméra en direct indisponible sur un fichier local (file://) ou navigateur non HTTPS. Appuyez sur « Prendre en photo le QR » ci-dessous : cela ouvre directement votre appareil photo.");
        return;
      }
      const tries = [
        { video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
        { video: { facingMode: facing }, audio: false },
        { video: true, audio: false }
      ];
      let lastErr = null;
      for (const c of tries) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(c);
          break;
        } catch (err) {
          lastErr = err;
          if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError" || err.name === "SecurityError")) break;
        }
      }
      if (!stream) {
        const n = lastErr && lastErr.name;
        if (n === "NotAllowedError" || n === "PermissionDeniedError" || n === "SecurityError") {
          showErr("Accès caméra refusé. Autorisez la caméra ou appuyez sur « Prendre en photo le QR ».");
        } else if (n === "NotFoundError") {
          showErr("Aucune caméra détectée. Utilisez « Prendre en photo le QR » ou « Choisir une image ».");
        } else {
          showErr("Impossible d'ouvrir la caméra en direct. Appuyez sur « Prendre en photo le QR ».");
        }
        return;
      }
      try {
        video.setAttribute("playsinline", "true");
        video.setAttribute("autoplay", "true");
        video.muted = true;
        video.srcObject = stream;
        await video.play();
        document.getElementById("camHint").style.display = "none";
        document.getElementById("btnCam").textContent = "Arrêter la caméra";
        tick();
      } catch {
        await stopCam();
        showErr("Lecture vidéo bloquée. Utilisez « Prendre en photo le QR ».");
      }
    }

    function handleFileInput(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      showErr("");
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = async () => {
        try {
          const hit = await decodeImageMultiPass(img);
          if (hit) await verifyRaw(hit, false);
          else showErr("Aucun QR code détecté sur cette image. Rapprochez-vous du QR code (carré blanc sur la droite du ticket) et réessayez.");
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        showErr("Impossible de lire cette image.");
      };
      img.src = url;
      e.target.value = "";
    }

    document.getElementById("btnCam").onclick = () => stream ? stopCam() : startCam();
    document.getElementById("btnFlip").onclick = () => { facing = facing === "environment" ? "user" : "environment"; if (stream) startCam(); };
    document.getElementById("btnManual").onclick = () => {
      const val = document.getElementById("manualCode").value;
      document.getElementById("manualCode").value = "";
      verifyRaw(val, true);
    };
    document.getElementById("manualCode").addEventListener("keydown", e => {
      if (e.key === "Enter") document.getElementById("btnManual").click();
    });
    document.getElementById("camCapture").onchange = handleFileInput;
    document.getElementById("fileScan").onchange = handleFileInput;

    function downloadText(content, name, mime) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([content], { type: mime }));
      a.download = name; a.click();
    }
    document.getElementById("btnCsv").onclick = () => {
      const csv = ["horodatage,serie,categorie,resultat", ...state.log.map(r => [r.scannedAt, r.serial, '"' + String(r.category).replace(/"/g,'""') + '"', r.verdict].join(","))].join("\\n");
      downloadText(csv, "journal-scan-" + MANIFEST.eventId + ".csv", "text/csv;charset=utf-8");
    };
    document.getElementById("btnBackup").onclick = () => {
      downloadText(JSON.stringify({ eventId: MANIFEST.eventId, ...state }, null, 2), "sauvegarde-scan-" + MANIFEST.eventId + ".json", "application/json");
    };
    document.getElementById("fileMerge").onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const other = JSON.parse(await file.text());
        if (other.eventId !== MANIFEST.eventId) return showErr("Ce fichier appartient à un autre événement.");
        for (const [k, v] of Object.entries(other.used || {})) {
          if (!state.used[k]) state.used[k] = v;
        }
        persist();
        showErr("");
      } catch { showErr("Fichier JSON invalide."); }
      e.target.value = "";
    };
    document.getElementById("btnReset").onclick = () => {
      if (confirm("Réinitialiser tous les scans enregistrés sur cet appareil ?")) {
        state = { used: {}, log: [] };
        persist();
      }
    };
  </script>
</body>
</html>`;

  const safeSlug = manifest.eventName
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  return {
    blob: new Blob([html], { type: 'text/html;charset=utf-8' }),
    filename: `karta-scanner-hors-ligne-${safeSlug || 'event'}.html`,
  };
}

export async function exportFullOfflineTicketKitZip(
  project: DesignProject,
  manifest: OfflineTicketManifest,
  tickets: SignedQrTicket[]
): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  const [scanner, pdf] = await Promise.all([
    buildStandaloneScannerHtml(manifest),
    exportQrTicketSheetPdf(project, manifest, tickets),
  ]);

  zip.file(scanner.filename, scanner.blob);
  zip.file(pdf.filename, pdf.blob);
  zip.file(`manifest-${manifest.eventId}.json`, JSON.stringify(manifest, null, 2));
  zip.file(`liste-tickets-${manifest.eventId}.csv`, buildTicketCsv(tickets));
  zip.file(
    'LISEZ-MOI.txt',
    [
      `KIT BILLETS QR & SCANNER HORS CONNEXION — ${manifest.eventName}`,
      `ID Événement : ${manifest.eventId}`,
      `Nombre de billets : ${tickets.length}`,
      '',
      '1) Imprimez et découpez les tickets du fichier PDF.',
      `2) Envoyez "${scanner.filename}" sur les téléphones des contrôleurs (WhatsApp, câble, e-mail).`,
      '3) Ouvrez ce fichier HTML directement dans Chrome / Safari : il fonctionne 100% hors connexion et hors application.',
      '4) Chaque billet scanné passe au VERT une seule fois. Un second scan affiche ROUGE (DÉJÀ UTILISÉ).',
      '5) Utilisez "Sauvegarder JSON" / "Fusionner JSON" pour synchroniser plusieurs téléphones si besoin.',
    ].join('\n')
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const safeSlug = manifest.eventName
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

  return {
    blob,
    filename: `kit-tickets-qr-${safeSlug || 'event'}.zip`,
  };
}
