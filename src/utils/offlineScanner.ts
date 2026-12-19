import QRCode from 'qrcode';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DesignProject } from '../types/karta.ts';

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
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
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

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [0.06, 0.05, 0.07];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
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
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  // A4 portrait: 595.28 x 841.89 pt — 2 columns x 5 rows = 10 tickets per page
  const pageW = 595.28;
  const pageH = 841.89;
  const marginX = 24;
  const marginY = 28;
  const gapX = 12;
  const gapY = 12;
  const cols = 2;
  const rows = 5;
  const perPage = cols * rows;
  const cardW = (pageW - marginX * 2 - gapX * (cols - 1)) / cols;
  const cardH = (pageH - marginY * 2 - gapY * (rows - 1)) / rows;

  const [bgR, bgG, bgB] = hexToRgbTuple(project.palette.background || '#0F0E12');
  const [acR, acG, acB] = hexToRgbTuple(project.palette.accent || '#D9A441');
  const [txR, txG, txB] = hexToRgbTuple(project.palette.textPrimary || '#FAF6EE');
  const [secR, secG, secB] = hexToRgbTuple(project.palette.textSecondary || '#D6D3D1');

  for (let idx = 0; idx < tickets.length; idx++) {
    if (idx % perPage === 0) {
      doc.addPage([pageW, pageH]);
    }
    const page = doc.getPage(doc.getPageCount() - 1);
    const localIdx = idx % perPage;
    const col = localIdx % cols;
    const row = Math.floor(localIdx / cols);
    const x = marginX + col * (cardW + gapX);
    const y = pageH - marginY - (row + 1) * cardH - row * gapY;

    const tk = tickets[idx];

    // Ticket body background
    page.drawRectangle({
      x,
      y,
      width: cardW,
      height: cardH,
      color: rgb(bgR, bgG, bgB),
      borderColor: rgb(acR, acG, acB),
      borderWidth: 1.5,
    });

    // Subtle cut-line / stub separator
    const stubX = x + cardW - 92;
    page.drawLine({
      start: { x: stubX, y: y + 6 },
      end: { x: stubX, y: y + cardH - 6 },
      thickness: 0.75,
      color: rgb(acR, acG, acB),
      dashArray: [3, 3],
    });

    // White quiet zone behind QR code so cameras scan flawlessly
    const qrSize = 72;
    const qrX = stubX + (92 - qrSize) / 2;
    const qrY = y + cardH - qrSize - 16;
    page.drawRectangle({
      x: qrX - 3,
      y: qrY - 3,
      width: qrSize + 6,
      height: qrSize + 6,
      color: rgb(1, 1, 1),
    });

    const qrDataUrl = await QRCode.toDataURL(tk.qrPayload, {
      errorCorrectionLevel: 'M',
      margin: 0,
      width: 220,
      color: { dark: '#000000', light: '#FFFFFF' },
    });
    const qrBytes = await fetch(qrDataUrl).then((r) => r.arrayBuffer());
    const qrImg = await doc.embedPng(qrBytes);
    page.drawImage(qrImg, {
      x: qrX,
      y: qrY,
      width: qrSize,
      height: qrSize,
    });

    // Serial under QR
    page.drawText(sanitizePdfText(tk.serial), {
      x: stubX + 14,
      y: y + 16,
      size: 9,
      font: fontBold,
      color: rgb(acR, acG, acB),
    });

    // Left text block
    const safeTitle = sanitizePdfText(manifest.eventName).slice(0, 34);
    const safeCategory = sanitizePdfText(tk.category.toUpperCase()).slice(0, 22);
    const safeDate = sanitizePdfText(manifest.eventDate || '').slice(0, 34);
    const safeVenue = sanitizePdfText(manifest.eventVenue || '').slice(0, 34);

    page.drawText(safeCategory, {
      x: x + 12,
      y: y + cardH - 22,
      size: 8.5,
      font: fontBold,
      color: rgb(acR, acG, acB),
    });

    page.drawText(safeTitle, {
      x: x + 12,
      y: y + cardH - 46,
      size: 13,
      font: fontBold,
      color: rgb(txR, txG, txB),
      maxWidth: stubX - x - 20,
    });

    if (safeDate) {
      page.drawText(safeDate, {
        x: x + 12,
        y: y + 48,
        size: 9,
        font: fontRegular,
        color: rgb(secR, secG, secB),
      });
    }

    if (safeVenue) {
      page.drawText(safeVenue, {
        x: x + 12,
        y: y + 32,
        size: 8.5,
        font: fontRegular,
        color: rgb(secR, secG, secB),
      });
    }

    page.drawText(sanitizePdfText(`Ticket ${tk.serial}  -  Controle hors ligne`), {
      x: x + 12,
      y: y + 14,
      size: 6.5,
      font: fontRegular,
      color: rgb(acR, acG, acB),
    });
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
      <video id="video" playsinline muted></video>
      <div class="aim"></div>
      <div id="camHint" style="position:absolute;padding:14px;font-size:13px;color:#E7E5E4;text-align:center;">
        Appuyez sur « Démarrer la caméra » pour scanner les tickets
      </div>
    </div>

    <div class="controls">
      <button id="btnCam" class="primary">Démarrer la caméra</button>
      <button id="btnFlip" class="ghost">Changer caméra</button>
    </div>

    <div class="manual">
      <input id="manualCode" type="text" placeholder="N° de série (ex : KS-0001)" />
      <button id="btnManual" class="primary">Vérifier</button>
    </div>

    <div class="controls">
      <label class="btn ghost">Scanner une photo<input id="fileScan" type="file" accept="image/*" class="hidden" /></label>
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

    async function sha256(str) {
      const buf = new TextEncoder().encode(str);
      const hash = await crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
    }

    document.getElementById("evName").textContent = MANIFEST.eventName;
    document.getElementById("evMeta").textContent = [MANIFEST.eventDate, MANIFEST.eventVenue, MANIFEST.tickets.length + " billets"].filter(Boolean).join(" · ");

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
        return '<div class="log-row"><span><strong>' + r.serial + '</strong> · ' + r.category + '</span><span class="' + cls + '">' + lbl + ' (' + time + ')</span></div>';
      }).join("");
    }
    renderStats();

    let verdictOpen = false;
    let lastCode = "", lastAt = 0;
    function showVerdict(ok, title, main, sub) {
      verdictOpen = true;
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
      if (window.crypto && crypto.subtle) {
        const h = await sha256(code);
        tk = byHash.get(h) || null;
      }
      if (!tk && allowSerialLookup) {
        tk = bySerial.get(code.toUpperCase()) || null;
      }

      const ts = new Date().toISOString();
      if (!tk) {
        state.log.unshift({ serial: "—", category: "Inconnu", verdict: "invalid", scannedAt: ts, rawCode: code.slice(0, 64) });
        persist();
        showVerdict(false, "INVALIDE", "Ticket non reconnu", "Ce code n'appartient pas à cet événement.");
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

    // Camera Scanning
    let stream = null, raf = 0, facing = "environment";
    const video = document.getElementById("video");
    const cvs = document.getElementById("cvs");
    const ctx2d = cvs.getContext("2d");
    const detector = ("BarcodeDetector" in window) ? new BarcodeDetector({ formats: ["qr_code"] }) : null;

    async function stopCam() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
      document.getElementById("camHint").style.display = "block";
      document.getElementById("btnCam").textContent = "Démarrer la caméra";
    }

    async function tick() {
      if (!stream) return;
      if (!verdictOpen && video.readyState >= 2) {
        try {
          if (detector) {
            const codes = await detector.detect(video);
            if (codes && codes.length && codes[0].rawValue) {
              await verifyRaw(codes[0].rawValue, false);
            }
          } else if (window.jsQR) {
            cvs.width = video.videoWidth; cvs.height = video.videoHeight;
            ctx2d.drawImage(video, 0, 0, cvs.width, cvs.height);
            const img = ctx2d.getImageData(0, 0, cvs.width, cvs.height);
            const found = window.jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
            if (found && found.data) await verifyRaw(found.data, false);
          }
        } catch {}
      }
      raf = requestAnimationFrame(tick);
    }

    async function startCam() {
      await stopCam();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false });
        video.srcObject = stream;
        await video.play();
        document.getElementById("camHint").style.display = "none";
        document.getElementById("btnCam").textContent = "Arrêter la caméra";
        tick();
      } catch {
        alert("Impossible d'ouvrir la caméra. Utilisez « Scanner une photo » ou la saisie manuelle.");
      }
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

    document.getElementById("fileScan").onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const img = new Image();
      img.onload = async () => {
        cvs.width = img.width; cvs.height = img.height;
        ctx2d.drawImage(img, 0, 0);
        if (window.jsQR) {
          const data = ctx2d.getImageData(0, 0, cvs.width, cvs.height);
          const found = window.jsQR(data.data, data.width, data.height);
          if (found && found.data) return verifyRaw(found.data, false);
        }
        if (detector) {
          const codes = await detector.detect(img);
          if (codes && codes.length && codes[0].rawValue) return verifyRaw(codes[0].rawValue, false);
        }
        alert("Aucun QR code détecté sur cette image.");
      };
      img.src = URL.createObjectURL(file);
      e.target.value = "";
    };

    function downloadText(content, name, mime) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([content], { type: mime }));
      a.download = name; a.click();
    }
    document.getElementById("btnCsv").onclick = () => {
      const csv = ["horodatage,serie,categorie,resultat", ...state.log.map(r => [r.scannedAt, r.serial, '"' + r.category + '"', r.verdict].join(","))].join("\\n");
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
        if (other.eventId !== MANIFEST.eventId) return alert("Ce fichier appartient à un autre événement.");
        for (const [k, v] of Object.entries(other.used || {})) {
          if (!state.used[k]) state.used[k] = v;
        }
        persist();
        alert("Synchronisation réussie !");
      } catch { alert("Fichier JSON invalide."); }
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
