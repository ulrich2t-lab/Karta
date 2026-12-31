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
    const hasCoutureTemplates =
      Array.isArray(parsed.templates) &&
      parsed.templates.length >= initial.templates.length &&
      parsed.templates.some(
        (tpl) => Boolean(tpl?.palette?.luxuryStyle && tpl.palette.luxuryStyle !== 'none')
      );
    const nextDb: ServerDatabase = {
      pricing: parsed.pricing ?? initial.pricing,
      templates: hasCoutureTemplates ? parsed.templates! : initial.templates,
      publicInvitations: Array.isArray(parsed.publicInvitations)
        ? parsed.publicInvitations
        : [],
    };
    if (!hasCoutureTemplates) {
      saveDb(nextDb);
    }
    return nextDb;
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
  app.use((req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    if (req.path.endsWith('.webmanifest')) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    }
    next();
  });

  app.get('/api/ping', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json({ ok: true, ts: Date.now() });
  });

  app.get('/api/bootstrap', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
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

  function resolveFedapayConfig(): { key: string; env: 'live' | 'sandbox'; apiBase: string } {
    const key = (process.env.FEDAPAY_SECRET_KEY ?? '').trim();
    const rawEnv = (process.env.FEDAPAY_ENV ?? '').trim().toLowerCase();
    const env: 'live' | 'sandbox' = key.startsWith('sk_live_')
      ? 'live'
      : key.startsWith('sk_sandbox_')
        ? 'sandbox'
        : rawEnv === 'live'
          ? 'live'
          : 'sandbox';
    const apiBase = env === 'live' ? 'https://api.fedapay.com' : 'https://sandbox-api.fedapay.com';
    return { key, env, apiBase };
  }

  app.get('/api/payments/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const fp = resolveFedapayConfig();
    res.json({
      fedapayConfigured: fp.key.length > 10,
      fedapayEnv: fp.env,
    });
  });

  // ---- FedaPay Checkout (Mobile Money & Visa/Mastercard) ----
  app.post('/api/payments/fedapay/checkout', async (req: Request, res: Response) => {
    const { key: fedapayKey, apiBase, env } = resolveFedapayConfig();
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
        console.error(`FedaPay checkout failed (${env}, HTTP ${txRes.status}):`, txData?.message ?? 'missing txId');
        res.status(502).json({
          error: 'Impossible d’initialiser le paiement sécurisé.',
        });
        return;
      }

      const tokenRes = await fetch(`${apiBase}/v1/transactions/${txId}/token`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${fedapayKey}` },
      });
      const tokenData = (await tokenRes.json()) as { url?: string; message?: string };
      if (!tokenRes.ok || !tokenData.url) {
        console.error(`FedaPay token failed (${env}, HTTP ${tokenRes.status}):`, tokenData?.message ?? 'missing url');
        res.status(502).json({ error: 'Impossible d’obtenir le lien de paiement sécurisé.' });
        return;
      }

      res.json({ transactionId: String(txId), url: tokenData.url });
    } catch (err) {
      console.error(`FedaPay checkout exception (${env}):`, err instanceof Error ? err.message : err);
      res.status(502).json({ error: 'Erreur de communication avec le service de paiement.' });
    }
  });

  app.post('/api/payments/fedapay/verify', async (req: Request, res: Response) => {
    const { key: fedapayKey, apiBase } = resolveFedapayConfig();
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

  function extractJsonObject(raw: string): Record<string, unknown> {
    const cleaned = raw
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    const direct = (() => {
      try {
        return JSON.parse(cleaned) as Record<string, unknown>;
      } catch {
        return null;
      }
    })();
    if (direct && typeof direct === 'object') return direct;
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('JSON invalide retourné par le modèle.');
  }

  function formatGeminiError(err: unknown, fallbackMsg: string): string {
    const msg = err instanceof Error ? err.message : String(err);
    if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
      return 'Clé API invalide ou non autorisée. Vérifiez Settings > Secrets.';
    }
    if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
      return 'Quota temporairement atteint. Réessayez dans quelques instants.';
    }
    if (/timeout|aborted/i.test(msg)) {
      return 'L’analyse a pris trop de temps. Réessayez avec une image plus légère.';
    }
    return fallbackMsg;
  }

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
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'Tu es directeur éditorial d’un atelier international de papeterie fine. Tu réponds uniquement en JSON valide.',
        generation_config: { thinking_level: 'low' },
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

      const parsed = extractJsonObject(interaction.output_text ?? '') as {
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
        error: formatGeminiError(err, 'Le service de rédaction est momentanément indisponible.'),
      });
    }
  });

  // Automatic creation & custom color-preference assistant via Gemini Interactions API
  app.post('/api/gemini/design-assistant', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'L’assistant de création automatique n’est pas encore configuré sur le serveur.',
      });
      return;
    }

    const { occasion, preferredColorsText, names, title, venue, date, language } = req.body ?? {};
    const targetLang =
      language === 'en'
        ? 'anglais'
        : language === 'ar'
          ? 'arabe standard soutenu'
          : language === 'bilingue'
            ? 'bilingue français et anglais'
            : 'français';

    const prompt = [
      `Crée une direction artistique complète d'invitation et de pack événement en ${targetLang} correspondant STRICTEMENT aux couleurs souhaitées par le client (évite le noir & or si le client demande d'autres couleurs).`,
      `Occasion : ${String(occasion || 'célébration')}`,
      `Couleurs et ambiance souhaitées par le client : ${String(preferredColorsText || 'élégant, lumineux et chaleureux sans noir dominant')}`,
      `Noms / Hôtes : ${String(names || 'Nos hôtes')}`,
      `Titre : ${String(title || 'Célébration')}`,
      `Date : ${String(date || '')}`,
      `Lieu : ${String(venue || '')}`,
      'Contraintes :',
      '- Propose exactement 4 palettes DISTINCTES, harmonieuses et très lisibles (bon contraste texte/fond >= 4.5:1), avec de vrais codes hex #RRGGBB.',
      '- Varie fond clair, fond profond et fond intermédiaire selon les préférences du client.',
      '- metallicFoil doit être parmi: none, gold, silver, rose_gold, bronze, copper, champagne.',
      '- ambianceId doit être parmi: elegance_doree, tradition, fete_coloree, moderne_epure, jardin_fleuri.',
      '- titleFont parmi: Playfair Display, Bricolage Grotesque, Plus Jakarta Sans, Amiri.',
      '- Fournis aussi un message d’invitation élégant (max 28 mots), un dress code conseillé (max 10 mots) et un court conseil d’élégance et de tenue (max 22 mots).',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'Tu es directeur artistique d’un atelier de papeterie fine et de design événementiel. Réponds uniquement en JSON valide respectant strictement le schéma.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              palettes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    background: { type: 'string' },
                    accent: { type: 'string' },
                    textPrimary: { type: 'string' },
                    textSecondary: { type: 'string' },
                    metallicFoil: { type: 'string' },
                  },
                  required: ['name', 'background', 'accent', 'textPrimary', 'textSecondary', 'metallicFoil'],
                },
              },
              ambianceId: { type: 'string' },
              titleFont: { type: 'string' },
              suggestedMessage: { type: 'string' },
              dressCodeLine: { type: 'string' },
              eleganceAdvice: { type: 'string' },
            },
            required: ['palettes', 'ambianceId', 'titleFont', 'suggestedMessage', 'dressCodeLine', 'eleganceAdvice'],
          },
        },
      });

      const parsed = extractJsonObject(interaction.output_text ?? '') as {
        palettes?: Array<{
          name?: string;
          background?: string;
          accent?: string;
          textPrimary?: string;
          textSecondary?: string;
          metallicFoil?: string;
        }>;
        ambianceId?: string;
        titleFont?: string;
        suggestedMessage?: string;
        dressCodeLine?: string;
        eleganceAdvice?: string;
      };

      if (!Array.isArray(parsed.palettes) || parsed.palettes.length === 0) {
        res.status(502).json({ error: 'Réponse artistique incomplète. Veuillez réessayer.' });
        return;
      }

      const hexRe = /^#[0-9a-fA-F]{6}$/;
      const cleanPalettes = parsed.palettes
        .filter(
          (p) =>
            p.background &&
            p.accent &&
            p.textPrimary &&
            p.textSecondary &&
            hexRe.test(p.background.trim()) &&
            hexRe.test(p.accent.trim()) &&
            hexRe.test(p.textPrimary.trim()) &&
            hexRe.test(p.textSecondary.trim())
        )
        .slice(0, 4)
        .map((p, idx) => ({
          id: `ai_custom_${Date.now().toString(36)}_${idx}`,
          name: (p.name || `Harmonie sur mesure ${idx + 1}`).trim().slice(0, 48),
          background: p.background!.trim().toUpperCase(),
          accent: p.accent!.trim().toUpperCase(),
          textPrimary: p.textPrimary!.trim().toUpperCase(),
          textSecondary: p.textSecondary!.trim().toUpperCase(),
          metallicFoil: ['none', 'gold', 'silver', 'rose_gold', 'bronze', 'copper', 'champagne'].includes(
            String(p.metallicFoil)
          )
            ? p.metallicFoil!
            : 'none',
        }));

      if (cleanPalettes.length === 0) {
        res.status(502).json({ error: 'Aucune palette valide retournée. Veuillez reformuler.' });
        return;
      }

      res.json({
        palettes: cleanPalettes,
        ambianceId: ['elegance_doree', 'tradition', 'fete_coloree', 'moderne_epure', 'jardin_fleuri'].includes(
          String(parsed.ambianceId)
        )
          ? parsed.ambianceId
          : 'moderne_epure',
        titleFont: ['Playfair Display', 'Bricolage Grotesque', 'Plus Jakarta Sans', 'Amiri'].includes(
          String(parsed.titleFont)
        )
          ? parsed.titleFont
          : 'Playfair Display',
        suggestedMessage: String(parsed.suggestedMessage || '').trim().slice(0, 260),
        dressCodeLine: String(parsed.dressCodeLine || '').trim().slice(0, 120),
        eleganceAdvice: String(parsed.eleganceAdvice || '').trim().slice(0, 260),
      });
    } catch (err) {
      console.error('Gemini design assistant error:', err);
      res.status(502).json({
        error: formatGeminiError(
          err,
          'L’assistant de création automatique est momentanément indisponible.'
        ),
      });
    }
  });

  // Event-aware photo retouching, elegance & attire styling advisor via Gemini Interactions API
  app.post('/api/gemini/photo-styling', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'L’assistant photo & élégance n’est pas encore configuré sur le serveur.',
      });
      return;
    }

    const { occasion, language, photoDataUrl, preferredColorsText } = req.body ?? {};
    const targetLang =
      language === 'en' ? 'anglais' : language === 'ar' ? 'arabe standard soutenu' : 'français';

    const instructionText = [
      `Analyse cette occasion (${String(occasion || 'célébration')}) ${
        photoDataUrl ? 'et cette photo portrait ' : ''
      }pour recommander une retouche photo d’une grande élégance, un cadrage flatteur, une mise en page optimale et un habillage / harmonie vestimentaire en ${targetLang}.`,
      preferredColorsText
        ? `Préférences couleurs du client : ${String(preferredColorsText).slice(0, 180)}.`
        : '',
      'Contraintes :',
      '- retouchPreset parmi: elegance_royal, radiant_skin, evening_glam, heritage_warm, portrait, golden, vivid, soft_pastel, bw_cinema.',
      '- frame parmi: circle, arch, rounded, polaroid, rect.',
      '- recommendedLayout parmi: arch_hero, circle_medallion, editorial_split.',
      '- brightness (85 à 120), contrast (85 à 125), saturation (0 à 135), warmth (0 à 28), vignette (0 à 35), softGlow (0 à 26), objectPositionY (0 à 45, bas pour bien cadrer la tête).',
      '- matchedPalette: propose une palette de carte (#RRGGBB) assortie aux tenues visibles ou à l’événement (bon contraste texte/fond >= 4.5:1).',
      '- dressCodeLine: courte mention élégante pour la carte (max 10 mots).',
      '- attireAdvice: conseil pratique d’habillement et d’élégance pour l’événement (max 28 mots).',
      '- retouchSummary: pourquoi cette retouche sublime la photo (max 22 mots).',
    ]
      .filter(Boolean)
      .join('\n');

    const inputParts: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; data: string; mime_type: string }
    > = [{ type: 'text', text: instructionText }];

    if (typeof photoDataUrl === 'string' && photoDataUrl.startsWith('data:image/')) {
      const match = photoDataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (match && match[2].length < 6_000_000) {
        inputParts.push({
          type: 'image',
          data: match[2],
          mime_type: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
        });
      }
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputParts.length === 1 ? instructionText : inputParts,
        system_instruction:
          'Tu es directeur photo et styliste éditorial pour invitations de prestige. Réponds uniquement en JSON valide respectant strictement le schéma.',
        generation_config: { thinking_level: 'low' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              retouchPreset: {
                type: 'string',
                enum: [
                  'elegance_royal',
                  'radiant_skin',
                  'evening_glam',
                  'heritage_warm',
                  'portrait',
                  'golden',
                  'vivid',
                  'soft_pastel',
                  'bw_cinema',
                ],
              },
              frame: {
                type: 'string',
                enum: ['circle', 'arch', 'rounded', 'polaroid', 'rect'],
              },
              recommendedLayout: {
                type: 'string',
                enum: ['arch_hero', 'circle_medallion', 'editorial_split'],
              },
              brightness: { type: 'number' },
              contrast: { type: 'number' },
              saturation: { type: 'number' },
              warmth: { type: 'number' },
              vignette: { type: 'number' },
              softGlow: { type: 'number' },
              objectPositionY: { type: 'number' },
              retouchSummary: { type: 'string' },
              attireAdvice: { type: 'string' },
              dressCodeLine: { type: 'string' },
              matchedPalette: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  background: { type: 'string' },
                  accent: { type: 'string' },
                  textPrimary: { type: 'string' },
                  textSecondary: { type: 'string' },
                },
                required: ['name', 'background', 'accent', 'textPrimary', 'textSecondary'],
              },
            },
            required: [
              'retouchPreset',
              'frame',
              'recommendedLayout',
              'brightness',
              'contrast',
              'saturation',
              'warmth',
              'vignette',
              'softGlow',
              'objectPositionY',
              'retouchSummary',
              'attireAdvice',
              'dressCodeLine',
              'matchedPalette',
            ],
          },
        },
      });

      const parsed = extractJsonObject(interaction.output_text ?? '') as {
        retouchPreset?: string;
        frame?: string;
        recommendedLayout?: string;
        brightness?: number;
        contrast?: number;
        saturation?: number;
        warmth?: number;
        vignette?: number;
        softGlow?: number;
        objectPositionY?: number;
        retouchSummary?: string;
        attireAdvice?: string;
        dressCodeLine?: string;
        matchedPalette?: {
          name?: string;
          background?: string;
          accent?: string;
          textPrimary?: string;
          textSecondary?: string;
        };
      };

      const allowedPresets = new Set([
        'elegance_royal',
        'radiant_skin',
        'evening_glam',
        'heritage_warm',
        'portrait',
        'golden',
        'vivid',
        'soft_pastel',
        'bw_cinema',
        'auto',
      ]);
      const allowedFrames = new Set(['circle', 'arch', 'rounded', 'polaroid', 'rect']);
      const allowedLayouts = new Set(['arch_hero', 'circle_medallion', 'editorial_split']);
      const clamp = (v: unknown, min: number, max: number, def: number) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def;
      const hexRe = /^#[0-9a-fA-F]{6}$/;
      const mp = parsed.matchedPalette;
      const cleanPalette =
        mp &&
        mp.background &&
        mp.accent &&
        mp.textPrimary &&
        mp.textSecondary &&
        hexRe.test(mp.background.trim()) &&
        hexRe.test(mp.accent.trim()) &&
        hexRe.test(mp.textPrimary.trim()) &&
        hexRe.test(mp.textSecondary.trim())
          ? {
              name: (mp.name || 'Palette tenue assortie').trim().slice(0, 48),
              background: mp.background.trim().toUpperCase(),
              accent: mp.accent.trim().toUpperCase(),
              textPrimary: mp.textPrimary.trim().toUpperCase(),
              textSecondary: mp.textSecondary.trim().toUpperCase(),
            }
          : null;

      res.json({
        settings: {
          preset: allowedPresets.has(String(parsed.retouchPreset))
            ? String(parsed.retouchPreset)
            : 'elegance_royal',
          frame: allowedFrames.has(String(parsed.frame)) ? String(parsed.frame) : 'arch',
          brightness: clamp(parsed.brightness, 85, 120, 106),
          contrast: clamp(parsed.contrast, 85, 125, 104),
          saturation: clamp(parsed.saturation, 0, 135, 104),
          warmth: clamp(parsed.warmth, 0, 28, 10),
          vignette: clamp(parsed.vignette, 0, 35, 12),
          softGlow: clamp(parsed.softGlow, 0, 26, 12),
          objectPositionY: clamp(parsed.objectPositionY, 0, 45, 22),
          frameBorder: true,
        },
        recommendedLayout: allowedLayouts.has(String(parsed.recommendedLayout))
          ? String(parsed.recommendedLayout)
          : 'arch_hero',
        retouchSummary: String(parsed.retouchSummary || '').trim().slice(0, 220),
        attireAdvice: String(parsed.attireAdvice || '').trim().slice(0, 260),
        dressCodeLine: String(parsed.dressCodeLine || '').trim().slice(0, 120),
        matchedPalette: cleanPalette,
      });
    } catch (err) {
      console.error('Gemini photo styling error:', err);
      res.status(502).json({
        error: formatGeminiError(
          err,
          'L’assistant photo & élégance est momentanément indisponible.'
        ),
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
