import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';
import type {
  CustomDesignRequest,
  DesignProject,
  PricingGridConfig,
  PrintOrder,
  TemplateItem,
} from './src/types/fetecarte.ts';
import { DEFAULT_PRICING_GRID } from './src/data/offers.ts';
import { INITIAL_TEMPLATES } from './src/data/templates.ts';

const PORT = Number(process.env.PORT ?? 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'fetecarte_db.json');
const DEFAULT_ADMIN_CODE = (process.env.ADMIN_PASSCODE ?? '').trim() || 'FETECARTE2026';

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
  pricing: PricingGridConfig;
  templates: TemplateItem[];
  publicInvitations: PublicInvitationRecord[];
  customRequests: CustomDesignRequest[];
  printOrders: PrintOrder[];
}

function createInitialDb(): ServerDatabase {
  return {
    pricing: DEFAULT_PRICING_GRID,
    templates: INITIAL_TEMPLATES,
    publicInvitations: [],
    customRequests: [],
    printOrders: [],
  };
}

function loadDb(): ServerDatabase {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    saveDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDatabase>;
    const initial = createInitialDb();
    return {
      pricing: parsed.pricing ?? initial.pricing,
      templates:
        Array.isArray(parsed.templates) && parsed.templates.length >= 12
          ? parsed.templates
          : initial.templates,
      publicInvitations: Array.isArray(parsed.publicInvitations)
        ? parsed.publicInvitations
        : [],
      customRequests: Array.isArray(parsed.customRequests) ? parsed.customRequests : [],
      printOrders: Array.isArray(parsed.printOrders) ? parsed.printOrders : [],
    };
  } catch {
    const initial = createInitialDb();
    saveDb(initial);
    return initial;
  }
}

function saveDb(db: ServerDatabase): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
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

function isValidAdminCode(code: unknown): boolean {
  if (typeof code !== 'string') return false;
  const a = Buffer.from(code.trim());
  const b = Buffer.from(DEFAULT_ADMIN_CODE);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '12mb' }));

  // Bootstrap léger pour modèle standard, grille tarifaire et statut API
  app.get('/api/bootstrap', (_req: Request, res: Response) => {
    res.json({
      templates: db.templates.filter((t) => t.published),
      pricing: db.pricing,
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY ?? '').trim()),
    });
  });

  // Rédaction assistée Gemini via Interactions API (@google/genai)
  app.post('/api/gemini/copywriting', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Clé GEMINI_API_KEY non configurée sur le serveur.',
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
            ? 'bilingue français puis arabe'
            : 'français';

    const prompt = [
      `Rédige 3 versions courtes et élégantes de texte d'invitation en ${targetLang} adaptées à l'Afrique de l'Ouest (Niger).`,
      `Occasion : ${String(occasion || 'célébration')}`,
      `Personnes / Organisateur : ${String(names || 'Nos familles')}`,
      `Titre : ${String(title || 'Célébration')}`,
      `Date & Heure : ${String(date || '')} ${String(time || '')}`.trim(),
      `Lieu : ${String(venue || 'Niamey')}`,
      'Contraintes : maximum 35 mots par version, aucune mention de marque externe, ton noble et authentique.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction:
          'Tu es directeur éditorial d’un atelier de papeterie de luxe au Niger. Tu réponds uniquement en JSON valide.',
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
        error: 'Le service de rédaction Gemini est momentanément indisponible.',
      });
    }
  });

  // Page d'invitation animée en ligne (partageable par lien)
  app.post('/api/public/invitation', (req: Request, res: Response) => {
    const { project, musicEnabled } = req.body ?? {};
    if (!project || typeof project !== 'object' || !Array.isArray(project.elements)) {
      res.status(400).json({ error: 'Projet d’invitation invalide.' });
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
    if (db.publicInvitations.length > 300) db.publicInvitations.length = 300;
    saveDb(db);
    res.status(201).json({ id: record.id, invitation: record });
  });

  app.get('/api/public/invitation/:id', (req: Request, res: Response) => {
    const found = db.publicInvitations.find((inv) => inv.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Invitation en ligne introuvable.' });
      return;
    }
    res.json({ invitation: found });
  });

  app.post('/api/public/invitation/:id/rsvp', (req: Request, res: Response) => {
    const found = db.publicInvitations.find((inv) => inv.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Invitation en ligne introuvable.' });
      return;
    }
    const { name, phone, attending, message } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Veuillez indiquer votre nom.' });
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

  // Synchronisation commandes d'impression et demandes sur mesure pour l'admin
  app.post('/api/orders/print', (req: Request, res: Response) => {
    const order = req.body as PrintOrder;
    if (!order || !order.id || !order.projectTitle) {
      res.status(400).json({ error: 'Commande d’impression invalide.' });
      return;
    }
    const idx = db.printOrders.findIndex((o) => o.id === order.id);
    if (idx >= 0) db.printOrders[idx] = order;
    else db.printOrders.unshift(order);
    saveDb(db);
    res.status(201).json({ order });
  });

  app.post('/api/orders/custom', (req: Request, res: Response) => {
    const reqItem = req.body as CustomDesignRequest;
    if (!reqItem || !reqItem.id || !reqItem.title) {
      res.status(400).json({ error: 'Demande sur mesure invalide.' });
      return;
    }
    const idx = db.customRequests.findIndex((c) => c.id === reqItem.id);
    if (idx >= 0) db.customRequests[idx] = reqItem;
    else db.customRequests.unshift(reqItem);
    saveDb(db);
    res.status(201).json({ customRequest: reqItem });
  });

  // Espace Administrateur protégé par code
  app.post('/api/admin/verify', (req: Request, res: Response) => {
    const { code } = req.body ?? {};
    if (!isValidAdminCode(code)) {
      res.status(401).json({ error: 'Code administrateur incorrect.' });
      return;
    }
    res.json({
      ok: true,
      pricing: db.pricing,
      templates: db.templates,
      customRequests: db.customRequests,
      printOrders: db.printOrders,
    });
  });

  app.post('/api/admin/pricing', (req: Request, res: Response) => {
    const { code, pricing } = req.body ?? {};
    if (!isValidAdminCode(code)) {
      res.status(401).json({ error: 'Accès non autorisé.' });
      return;
    }
    if (!pricing || typeof pricing !== 'object') {
      res.status(400).json({ error: 'Grille invalide.' });
      return;
    }
    db.pricing = pricing as PricingGridConfig;
    saveDb(db);
    res.json({ pricing: db.pricing });
  });

  app.post('/api/admin/templates', (req: Request, res: Response) => {
    const { code, templates } = req.body ?? {};
    if (!isValidAdminCode(code)) {
      res.status(401).json({ error: 'Accès non autorisé.' });
      return;
    }
    if (!Array.isArray(templates)) {
      res.status(400).json({ error: 'Liste de modèles invalide.' });
      return;
    }
    db.templates = templates as TemplateItem[];
    saveDb(db);
    res.json({ templates: db.templates });
  });

  app.patch('/api/admin/print-orders/:id', (req: Request, res: Response) => {
    const { code, status } = req.body ?? {};
    if (!isValidAdminCode(code)) {
      res.status(401).json({ error: 'Accès non autorisé.' });
      return;
    }
    const order = db.printOrders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ order });
  });

  app.patch('/api/admin/custom-requests/:id', (req: Request, res: Response) => {
    const { code, status, designerNote } = req.body ?? {};
    if (!isValidAdminCode(code)) {
      res.status(401).json({ error: 'Accès non autorisé.' });
      return;
    }
    const item = db.customRequests.find((c) => c.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Demande introuvable.' });
      return;
    }
    if (status) item.status = status;
    if (typeof designerNote === 'string') item.designerNote = designerNote;
    item.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ customRequest: item });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  // Vite Dev Middleware or Static Production Build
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
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FêteCarte server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
