import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import type { CurrencyCode, DesignProject, PricingConfig, TemplateItem } from './src/types/karta.ts';
import { DEFAULT_PRICING_CONFIG, convertFromEur } from './src/data/offers.ts';
import { INITIAL_TEMPLATES } from './src/data/templates.ts';

const PORT = Number(process.env.PORT ?? 3000);
const DATA_DIR = process.env.VERCEL
  ? path.resolve('/tmp', 'karta_data')
  : path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'karta_db.json');

interface PublicInvitationRecord {
  id: string;
  project: DesignProject;
  musicEnabled: boolean;
  rsvps: Array<{
    id: string;
    name: string;
    phone: string;
    attending: boolean;
    message?: string;
    createdAt: string;
  }>;
  createdAt: string;
}

interface ServerDatabase {
  pricing: PricingConfig;
  templates: TemplateItem[];
  publicInvitations: PublicInvitationRecord[];
}

function createInitialDb(): ServerDatabase {
  return {
    pricing: DEFAULT_PRICING_CONFIG,
    templates: INITIAL_TEMPLATES,
    publicInvitations: [],
  };
}

function loadDb(): ServerDatabase {
  const initial = createInitialDb();
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_PATH)) {
      saveDb(initial);
      return initial;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDatabase>;
    return {
      pricing: parsed.pricing ?? initial.pricing,
      templates:
        Array.isArray(parsed.templates) && parsed.templates.length >= 12
          ? parsed.templates
          : initial.templates,
      publicInvitations: Array.isArray(parsed.publicInvitations)
        ? parsed.publicInvitations
        : [],
    };
  } catch {
    return initial;
  }
}

function saveDb(nextDb: ServerDatabase): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(nextDb, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch {
    // Keep operating in memory on read-only serverless filesystems
  }
}

let db: ServerDatabase = loadDb();

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/ping', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json({ ok: true, ts: Date.now() });
  });

  app.get('/api/bootstrap', (_req: Request, res: Response) => {
    res.json({
      templates: db.templates.filter((t) => t.published),
      pricing: db.pricing,
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY ?? '').trim()),
    });
  });

  // ---- Payment Gateways Configuration (public status flags only; zero secrets) ----
  const ALLOWED_PLAN_KINDS = new Set(['pro_evenement', 'pro_mensuel', 'pro_annuel']);
  const ALLOWED_CURRENCIES = new Set<CurrencyCode>(['EUR', 'USD', 'XOF', 'GBP', 'MAD', 'CAD']);
  const SAFE_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;

  function getPlanMeta(planKind: string): { label: string; eur: number } | null {
    if (planKind === 'pro_evenement') {
      return { label: 'Pass Karta Studio · 1 Événement', eur: db.pricing.proEventEur };
    }
    if (planKind === 'pro_mensuel') {
      return { label: 'Abonnement Karta Studio · Mensuel', eur: db.pricing.proMonthlyEur };
    }
    if (planKind === 'pro_annuel') {
      return { label: 'Abonnement Karta Studio · Annuel', eur: db.pricing.proAnnualEur };
    }
    return null;
  }

  function resolveSafeBaseUrl(req: Request): string {
    const envUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
    if (envUrl.startsWith('https://') || envUrl.startsWith('http://')) {
      return envUrl;
    }
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
    return `${proto}://${host}`;
  }

  app.get('/api/payments/config', (_req: Request, res: Response) => {
    const fedapayKey = (process.env.FEDAPAY_SECRET_KEY ?? '').trim();
    res.json({
      fedapayConfigured: fedapayKey.length > 10,
      fedapayEnv: process.env.FEDAPAY_ENV === 'live' ? 'live' : 'sandbox',
    });
  });

  // ---- FedaPay Checkout (Mobile Money & Visa/Mastercard) ----
  app.post('/api/payments/fedapay/checkout', async (req: Request, res: Response) => {
    const fedapayKey = (process.env.FEDAPAY_SECRET_KEY ?? '').trim();
    if (!fedapayKey) {
      res.status(503).json({
        error: 'Le paiement sécurisé n’est pas encore disponible.',
      });
      return;
    }
    const { planKind, uid, email, firstName } = req.body ?? {};
    if (typeof planKind !== 'string' || !ALLOWED_PLAN_KINDS.has(planKind)) {
      res.status(400).json({ error: 'Offre invalide.' });
      return;
    }
    if (typeof uid !== 'string' || !SAFE_ID_RE.test(uid)) {
      res.status(401).json({ error: 'Utilisateur non authentifié.' });
      return;
    }
    const meta = getPlanMeta(planKind);
    if (!meta) {
      res.status(400).json({ error: 'Offre introuvable.' });
      return;
    }

    const amountXof = convertFromEur(meta.eur, 'XOF');
    const apiBase =
      process.env.FEDAPAY_ENV === 'live'
        ? 'https://api.fedapay.com'
        : 'https://sandbox-api.fedapay.com';
    const baseUrl = resolveSafeBaseUrl(req);

    try {
      const txRes = await fetch(`${apiBase}/v1/transactions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${fedapayKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: meta.label,
          amount: Math.round(amountXof),
          currency: { iso: 'XOF' },
          callback_url: `${baseUrl}/?payment=fedapay&plan=${encodeURIComponent(planKind)}`,
          custom_metadata: { uid, planKind },
          customer: {
            firstname: typeof firstName === 'string' && firstName.trim() ? firstName.trim().slice(0, 60) : 'Client',
            email: typeof email === 'string' && email.includes('@') ? email.trim().slice(0, 160) : 'client@karta.app',
          },
        }),
      });
      const txData = (await txRes.json()) as {
        'v1/transaction'?: { id?: number };
        message?: string;
      };
      const txId = txData['v1/transaction']?.id;
      if (!txRes.ok || !txId) {
        res.status(502).json({
          error: 'Impossible d’initialiser le paiement sécurisé.',
        });
        return;
      }

      const tokenRes = await fetch(`${apiBase}/v1/transactions/${txId}/token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${fedapayKey}` },
      });
      const tokenData = (await tokenRes.json()) as { url?: string };
      if (!tokenRes.ok || !tokenData.url) {
        res.status(502).json({ error: 'Impossible d’obtenir le lien de paiement sécurisé.' });
        return;
      }

      res.json({ transactionId: String(txId), url: tokenData.url });
    } catch {
      res.status(502).json({ error: 'Erreur de communication avec le service de paiement.' });
    }
  });

  app.post('/api/payments/fedapay/verify', async (req: Request, res: Response) => {
    const fedapayKey = (process.env.FEDAPAY_SECRET_KEY ?? '').trim();
    if (!fedapayKey) {
      res.status(503).json({ error: 'Le paiement sécurisé n’est pas disponible.' });
      return;
    }
    const { transactionId, planKind } = req.body ?? {};
    const idStr = String(transactionId ?? '').trim();
    if (!/^\d{1,24}$/.test(idStr)) {
      res.status(400).json({ error: 'Identifiant de transaction invalide.' });
      return;
    }
    const apiBase =
      process.env.FEDAPAY_ENV === 'live'
        ? 'https://api.fedapay.com'
        : 'https://sandbox-api.fedapay.com';
    try {
      const response = await fetch(`${apiBase}/v1/transactions/${idStr}`, {
        headers: { Authorization: `Bearer ${fedapayKey}` },
      });
      const data = (await response.json()) as {
        'v1/transaction'?: {
          id?: number;
          status?: string;
          amount?: number;
          custom_metadata?: { uid?: string; planKind?: string };
        };
      };
      const tx = data['v1/transaction'];
      if (!response.ok || !tx || tx.status !== 'approved') {
        res.status(400).json({ error: 'Paiement non confirmé.' });
        return;
      }
      const resolvedKind = tx.custom_metadata?.planKind || (typeof planKind === 'string' ? planKind : 'pro_mensuel');
      const meta = getPlanMeta(resolvedKind);
      res.json({
        verified: true,
        provider: 'mobile_money',
        reference: `FP-${idStr}`,
        uid: tx.custom_metadata?.uid || '',
        planKind: resolvedKind,
        label: meta?.label || 'Karta Studio Pro',
        currency: 'XOF',
        amount: Number(tx.amount || convertFromEur(meta?.eur || 9.9, 'XOF')),
      });
    } catch {
      res.status(502).json({ error: 'Vérification du paiement impossible.' });
    }
  });

  // Global multicultural copywriting assistant via @google/genai Interactions API
  app.post('/api/gemini/copywriting', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Service de rédaction indisponible.',
      });
      return;
    }

    const { occasion, names, title, date, time, venue, language } = req.body ?? {};
    const targetLang =
      language === 'en'
        ? 'anglais'
        : language === 'ar'
          ? 'arabe standard soutenu'
          : language === 'bilingue'
            ? 'bilingue français et anglais'
            : 'français';

    const prompt = [
      `Rédige 3 versions courtes et élégantes de texte d'invitation en ${targetLang}, universelles et respectueuses de toutes les cultures.`,
      `Occasion : ${String(occasion || 'célébration')}`,
      `Personnes / Organisateur : ${String(names || 'Nos hôtes')}`,
      `Titre : ${String(title || 'Célébration')}`,
      `Date & Heure : ${String(date || '')} ${String(time || '')}`.trim(),
      `Lieu : ${String(venue || 'lieu de réception')}`,
      'Contraintes : maximum 32 mots par version, aucune référence à un pays précis, aucune marque externe.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction:
          'Tu es directeur éditorial d’un atelier international de papeterie fine. Tu réponds uniquement en JSON valide.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              formel: { type: 'string' },
              chaleureux: { type: 'string' },
              familial: { type: 'string' },
            },
            required: ['formel', 'chaleureux', 'familial'],
          },
        },
      });

      const rawText = interaction.output_text ?? '';
      const parsed = JSON.parse(rawText) as {
        formel?: string;
        chaleureux?: string;
        familial?: string;
      };
      if (!parsed.formel || !parsed.chaleureux || !parsed.familial) {
        res.status(502).json({ error: 'Réponse rédaction incomplète.' });
        return;
      }

      res.json({
        versions: {
          formel: parsed.formel.trim(),
          chaleureux: parsed.chaleureux.trim(),
          familial: parsed.familial.trim(),
        },
      });
    } catch (err) {
      console.error('Gemini copywriting error:', err);
      res.status(502).json({
        error: 'Le service de rédaction est momentanément indisponible.',
      });
    }
  });

  // Public invitation fallback (primary storage is Firestore)
  app.post('/api/public/invitation', (req: Request, res: Response) => {
    const { project, musicEnabled } = req.body ?? {};
    if (!project || typeof project !== 'object' || !Array.isArray(project.elements)) {
      res.status(400).json({ error: 'Projet invalide.' });
      return;
    }
    const id =
      typeof project.id === 'string' && project.id.length > 3
        ? project.id
        : `inv_${crypto.randomBytes(5).toString('hex')}`;
    const existing = db.publicInvitations.find((inv) => inv.id === id);
    if (existing) {
      existing.project = project as DesignProject;
      existing.musicEnabled = Boolean(musicEnabled);
      saveDb(db);
      res.json({ id: existing.id, invitation: existing });
      return;
    }
    const record: PublicInvitationRecord = {
      id,
      project: project as DesignProject,
      musicEnabled: Boolean(musicEnabled),
      rsvps: [],
      createdAt: new Date().toISOString(),
    };
    db.publicInvitations.unshift(record);
    if (db.publicInvitations.length > 200) db.publicInvitations.length = 200;
    saveDb(db);
    res.status(201).json({ id: record.id, invitation: record });
  });

  app.get('/api/public/invitation/:id', (req: Request, res: Response) => {
    const found = db.publicInvitations.find((inv) => inv.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Invitation introuvable.' });
      return;
    }
    res.json({ invitation: found });
  });

  app.post('/api/public/invitation/:id/rsvp', (req: Request, res: Response) => {
    const found = db.publicInvitations.find((inv) => inv.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Invitation introuvable.' });
      return;
    }
    const { name, phone, attending, message } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nom requis.' });
      return;
    }
    const rsvp = {
      id: `rsvp_${crypto.randomBytes(4).toString('hex')}`,
      name: name.trim().slice(0, 80),
      phone: typeof phone === 'string' ? phone.trim().slice(0, 30) : '',
      attending: attending !== false,
      message: typeof message === 'string' ? message.trim().slice(0, 200) : undefined,
      createdAt: new Date().toISOString(),
    };
    found.rsvps.unshift(rsvp);
    saveDb(db);
    res.status(201).json({ rsvp });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
  }
  sheetsMap.delete(id);
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends (typeof HTMLElement !== 'undefined' ? HTMLElement : Object) {
  constructor(err) {
    super();
    if (err && err.message) {
      this.textContent = err.message;
    }
  }
  close() {
    if (this.remove) this.remove();
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('vite-error-overlay')) {
  customElements.define('vite-error-overlay', ErrorOverlay);
}
`);
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}sw.js`)) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Karta Services server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
