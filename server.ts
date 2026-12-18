import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import QRCode from 'qrcode';
import { INITIAL_TEMPLATES } from './src/data/templates.ts';
import type {
  AuditLog,
  DesignProject,
  EventRecord,
  FinishType,
  GuestRecord,
  PaperType,
  PaymentProvider,
  PaymentRecord,
  PendingFedaPayIntent,
  PlanTier,
  PricingConfig,
  PrintOrder,
  PrintOrderStatus,
  PrintShop,
  PromoCode,
  ScanLog,
  SecureTicket,
  SupportMessage,
  TemplateItem,
  UserAccount,
  UserRole,
} from './src/types/karta.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'karta-data')
  : path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'karta-db.json');

const ENV_SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : '';

const ENV_TICKET_SECRET =
  process.env.TICKET_SIGNING_SECRET && process.env.TICKET_SIGNING_SECRET.length >= 16
    ? process.env.TICKET_SIGNING_SECRET
    : '';

interface StoredUser extends UserAccount {
  passwordHash: string;
}

interface DatabaseSchema {
  adminCredentialHash: string | null;
  sessionSecret?: string;
  ticketSecret?: string;
  users: StoredUser[];
  templates: TemplateItem[];
  projects: DesignProject[];
  events: EventRecord[];
  tickets: SecureTicket[];
  scanLogs: ScanLog[];
  guests: GuestRecord[];
  printShops: PrintShop[];
  printOrders: PrintOrder[];
  payments: PaymentRecord[];
  promoCodes: PromoCode[];
  pricing: PricingConfig;
  auditLogs: AuditLog[];
  supportMessages: SupportMessage[];
  pendingFedaPay: Record<string, PendingFedaPayIntent>;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function signTicketPayload(
  ticketId: string,
  eventId: string,
  nonce: string,
  secretOverride?: string
): {
  qrPayload: string;
  payloadHash: string;
} {
  const body = `${ticketId}.${eventId}.${nonce}`;
  const sig = crypto
    .createHmac('sha256', secretOverride || getTicketSecret())
    .update(body)
    .digest('hex')
    .slice(0, 20);
  const qrPayload = `KRT1.${body}.${sig}`;
  const payloadHash = crypto.createHash('sha256').update(qrPayload).digest('hex');
  return { qrPayload, payloadHash };
}

function verifyTicketSignature(qrPayload: string): {
  validFormat: boolean;
  ticketId?: string;
  eventId?: string;
} {
  if (typeof qrPayload !== 'string' || !qrPayload.startsWith('KRT1.')) {
    return { validFormat: false };
  }
  const parts = qrPayload.split('.');
  if (parts.length !== 5) return { validFormat: false };
  const [, ticketId, eventId, nonce, sig] = parts;
  if (!ticketId || !eventId || !nonce || !sig) return { validFormat: false };
  const expectedSig = crypto
    .createHmac('sha256', getTicketSecret())
    .update(`${ticketId}.${eventId}.${nonce}`)
    .digest('hex')
    .slice(0, 20);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { validFormat: false };
  }
  return { validFormat: true, ticketId, eventId };
}

interface TokenPayload {
  uid: string;
  role: UserRole;
  name: string;
  contact?: string;
  plan?: PlanTier;
  createdAt?: string;
  exp: number;
}

function deriveRuntimeSecret(purpose: 'session' | 'ticket'): string {
  const seed =
    process.env.SESSION_SECRET ||
    process.env.TICKET_SIGNING_SECRET ||
    process.env.VERCEL_PROJECT_ID ||
    process.env.VERCEL_GIT_REPO_ID ||
    process.env.VERCEL_URL ||
    process.env.APP_URL ||
    'karta-service-runtime-seed-2026';
  return crypto.createHmac('sha256', seed).update(`karta:${purpose}`).digest('hex');
}

function issueBearerToken(payload: Omit<TokenPayload, 'exp'>): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyBearerToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.uid || !parsed.role || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function createInitialDb(existingTicketSecret?: string): DatabaseSchema {
  const now = new Date().toISOString();
  const demoEventId = 'evt_nuit_sahel';
  const demoProjectId = 'prj_mariage_amina';
  const initialSessionSecret = ENV_SESSION_SECRET || deriveRuntimeSecret('session');
  const initialTicketSecret =
    existingTicketSecret || ENV_TICKET_SECRET || deriveRuntimeSecret('ticket');

  const demoTickets: SecureTicket[] = [
    { name: 'Fatima Zahra', cat: 'VIP', price: 15000, phone: '+227 90 11 22 33' },
    { name: 'Oumarou Issa', cat: 'Simple', price: 5000, phone: '+227 96 44 55 66' },
    { name: 'Table Amis Prestige', cat: 'Table', price: 75000, phone: '+227 91 77 88 99' },
  ].map((item, idx) => {
    const ticketId = `tkt_demo_${idx + 1}`;
    const nonce = crypto.randomBytes(6).toString('hex');
    const { qrPayload, payloadHash } = signTicketPayload(
      ticketId,
      demoEventId,
      nonce,
      initialTicketSecret
    );
    return {
      id: ticketId,
      eventId: demoEventId,
      serial: `KRT-2026-000${idx + 1}`,
      categoryName: item.cat,
      priceXof: item.price,
      guestName: item.name,
      guestPhone: item.phone,
      qrPayload,
      payloadHash,
      status: 'valid',
      channel: 'batch',
      createdAt: now,
    };
  });

  const tpl = INITIAL_TEMPLATES[0];

  return {
    adminCredentialHash: null,
    sessionSecret: initialSessionSecret,
    ticketSecret: initialTicketSecret,
    users: [
      {
        id: 'usr_demo_imprimerie',
        name: 'Imprimerie du Sahel',
        contact: 'atelier@imprimerie-sahel.ne',
        role: 'imprimerie',
        plan: 'pro',
        blocked: false,
        passwordHash: hashPassword('Imprimerie2026!'),
        createdAt: now,
      },
    ],
    templates: INITIAL_TEMPLATES,
    projects: [
      {
        id: demoProjectId,
        ownerId: 'public_demo',
        templateId: tpl.id,
        title: 'Mariage Amina & Moussa',
        type: 'invitation',
        occasion: 'mariage',
        language: 'fr',
        formatKey: 'a5',
        widthCm: 14.8,
        heightCm: 21.0,
        palette: tpl.palette,
        elements: tpl.elements,
        eventDate: '2026-08-14',
        eventTime: '16:00',
        eventVenue: 'Salle Prestige, Quartier Plateau, Niamey',
        mapsUrl: 'https://maps.google.com/?q=Niamey+Plateau',
        rsvpEnabled: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    events: [
      {
        id: demoEventId,
        ownerId: 'public_demo',
        title: 'Nuit Acoustique Sahel',
        description:
          'Soirée musicale acoustique et dîner de gala avec contrôle d’entrée sécurisé par QR code unique.',
        date: '2026-10-10',
        time: '20:30',
        venue: 'Palais des Congrès, Niamey',
        mapsUrl: 'https://maps.google.com/?q=Palais+des+Congres+Niamey',
        maxCapacity: 300,
        categories: [
          { id: 'cat_simple', name: 'Simple', priceXof: 5000, quota: 200, sold: 1 },
          { id: 'cat_vip', name: 'VIP', priceXof: 15000, quota: 80, sold: 1 },
          { id: 'cat_table', name: 'Table', priceXof: 75000, quota: 20, sold: 1 },
        ],
        controllerCode: 'SCAN2026',
        publicSalesEnabled: true,
        commissionRatePct: 5,
        createdAt: now,
      },
      {
        id: 'evt_afrobeats_festival',
        ownerId: 'public_demo',
        title: 'Afro-Beats Festival Night',
        description:
          'Festival plein air · 3 scènes live, DJ sets afro-house, espace lounge & carré VIP sous contrôle QR.',
        date: '2026-11-27',
        time: '18:00',
        venue: 'Esplanade Stade Seyni Kountché, Niamey',
        mapsUrl: 'https://maps.google.com/?q=Stade+General+Seyni+Kountche+Niamey',
        maxCapacity: 1200,
        categories: [
          { id: 'cat_fosse', name: 'Simple', priceXof: 3000, quota: 900, sold: 42 },
          { id: 'cat_vip_stage', name: 'VIP', priceXof: 10000, quota: 250, sold: 18 },
          { id: 'cat_lounge', name: 'Table', priceXof: 60000, quota: 50, sold: 6 },
        ],
        controllerCode: 'FEST2026',
        publicSalesEnabled: true,
        commissionRatePct: 5,
        createdAt: now,
      },
      {
        id: 'evt_gaming_esport_cup',
        ownerId: 'public_demo',
        title: 'Arena Champions Cup · E-Sport',
        description:
          'Grand tournoi FC 26, Street Fighter 6 & Valorant sur écran géant avec pass joueur et public.',
        date: '2026-11-15',
        time: '14:00',
        venue: 'Cyber Arena Plateau, Niamey',
        mapsUrl: 'https://maps.google.com/?q=Plateau+Niamey',
        maxCapacity: 240,
        categories: [
          { id: 'cat_spectateur', name: 'Simple', priceXof: 2000, quota: 160, sold: 24 },
          { id: 'cat_joueur', name: 'VIP', priceXof: 5000, quota: 80, sold: 19 },
        ],
        controllerCode: 'ARENA26',
        publicSalesEnabled: true,
        commissionRatePct: 5,
        createdAt: now,
      },
    ],
    tickets: demoTickets,
    scanLogs: [],
    guests: [
      {
        id: 'gst_1',
        projectId: demoProjectId,
        name: 'Hadiza Mamane',
        phone: '+227 90 12 34 56',
        tableName: 'Table Or',
        rsvpStatus: 'confirmed',
        personalToken: 'hadiza-or',
        respondedAt: now,
      },
      {
        id: 'gst_2',
        projectId: demoProjectId,
        name: 'Boubacar Ali',
        phone: '+227 96 98 76 54',
        tableName: 'Table Émeraude',
        rsvpStatus: 'pending',
        personalToken: 'boubacar-emeraude',
      },
    ],
    printShops: [
      {
        id: 'shop_sahel',
        name: 'Imprimerie du Sahel',
        city: 'Niamey — Plateau',
        phone: '+227 20 73 45 10',
        turnaroundHours: 24,
        commissionPct: 12,
        ratingAvg: 4.8,
        ratingCount: 34,
        active: true,
      },
      {
        id: 'shop_prestige',
        name: 'Atelier Prestige Press',
        city: 'Niamey — Yantala',
        phone: '+227 20 75 88 22',
        turnaroundHours: 36,
        commissionPct: 12,
        ratingAvg: 4.9,
        ratingCount: 21,
        active: true,
      },
      {
        id: 'shop_express',
        name: 'Print Express Sahel',
        city: 'Maradi — Centre',
        phone: '+227 20 41 19 05',
        turnaroundHours: 48,
        commissionPct: 10,
        ratingAvg: 4.6,
        ratingCount: 15,
        active: true,
      },
    ],
    printOrders: [
      {
        id: 'ord_demo_1',
        userId: 'public_demo',
        projectId: demoProjectId,
        projectTitle: 'Mariage Amina & Moussa',
        formatLabel: 'A5 (14,8 × 21 cm)',
        paper: 'couche_mat',
        finish: 'dorure',
        quantity: 100,
        isTestPrint: false,
        deliveryMode: 'retrait',
        paymentMethod: 'orange_money',
        paymentStatus: 'paid',
        totalXof: 28000,
        platformCommissionXof: 3360,
        printShopId: 'shop_sahel',
        printShopName: 'Imprimerie du Sahel',
        status: 'en_impression',
        createdAt: now,
        updatedAt: now,
      },
    ],
    payments: [
      {
        id: 'pay_demo_1',
        invoiceNumber: 'FAC-2026-0001',
        userId: 'public_demo',
        userName: 'Amina & Moussa',
        kind: 'print_order',
        label: 'Impression 100× A5 Couché mat + Dorure',
        amountXof: 28000,
        provider: 'orange_money',
        phoneOrLast4: '+227 90•••12',
        status: 'confirmed',
        createdAt: now,
      },
    ],
    promoCodes: [
      { code: 'BIENVENUE20', discountPct: 20, active: true, uses: 3 },
      { code: 'MARIAGE15', discountPct: 15, active: true, uses: 5 },
    ],
    pricing: {
      proEventXof: 2500,
      proMonthlyXof: 9500,
      megaProEventXof: 7500,
      megaProMonthlyXof: 24000,
      ticketCommissionPct: 5,
      printCommissionPct: 12,
    },
    auditLogs: [
      {
        id: 'aud_1',
        actor: 'Système',
        action: 'Initialisation',
        detail: 'Grille tarifaire et imprimeries partenaires initialisées',
        createdAt: now,
      },
    ],
    supportMessages: [],
    pendingFedaPay: {},
  };
}

function loadDb(): DatabaseSchema {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    saveDb(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const initial = createInitialDb(parsed.ticketSecret);

    // Sync any newly added templates from INITIAL_TEMPLATES while preserving custom/admin edits
    const existingTemplates = Array.isArray(parsed.templates) ? parsed.templates : initial.templates;
    const existingTplIds = new Set(existingTemplates.map((t) => t.id));
    const newDefaultTemplates = initial.templates.filter((t) => !existingTplIds.has(t.id));
    const mergedTemplates =
      newDefaultTemplates.length > 0
        ? [...newDefaultTemplates, ...existingTemplates]
        : existingTemplates;

    // Sync any newly added demo entertainment events if missing
    const existingEvents = Array.isArray(parsed.events) ? parsed.events : initial.events;
    const existingEventIds = new Set(existingEvents.map((ev) => ev.id));
    const missingDemoEvents = initial.events.filter((ev) => !existingEventIds.has(ev.id));
    const mergedEvents =
      missingDemoEvents.length > 0 ? [...existingEvents, ...missingDemoEvents] : existingEvents;

    return {
      ...initial,
      ...parsed,
      templates: mergedTemplates,
      events: mergedEvents,
      pendingFedaPay: parsed.pendingFedaPay ?? {},
    };
  } catch {
    const initial = createInitialDb();
    saveDb(initial);
    return initial;
  }
}

function saveDb(db: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

let db: DatabaseSchema = loadDb();

if (!db.sessionSecret || db.sessionSecret.length < 32) {
  db.sessionSecret = crypto.randomBytes(32).toString('hex');
  saveDb(db);
}
if (!db.ticketSecret || db.ticketSecret.length < 32) {
  db.ticketSecret = crypto.randomBytes(32).toString('hex');
  saveDb(db);
}

function getSessionSecret(): string {
  if (ENV_SESSION_SECRET) return ENV_SESSION_SECRET;
  if (process.env.VERCEL) return deriveRuntimeSecret('session');
  if (!db.sessionSecret) {
    db.sessionSecret = deriveRuntimeSecret('session');
    saveDb(db);
  }
  return db.sessionSecret;
}

function getTicketSecret(): string {
  if (ENV_TICKET_SECRET) return ENV_TICKET_SECRET;
  if (process.env.VERCEL) return deriveRuntimeSecret('ticket');
  if (!db.ticketSecret) {
    db.ticketSecret = deriveRuntimeSecret('ticket');
    saveDb(db);
  }
  return db.ticketSecret;
}

// Invalid scan rate limiter (per IP + eventId)
const invalidScanAttempts = new Map<string, { count: number; resetAt: number }>();

function checkInvalidScanRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = invalidScanAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    return false;
  }
  return entry.count >= 8;
}

function recordInvalidScanAttempt(key: string): void {
  const now = Date.now();
  const entry = invalidScanAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    invalidScanAttempts.set(key, { count: 1, resetAt: now + 60_000 });
  } else {
    entry.count += 1;
  }
}

interface AuthedRequest extends Request {
  auth?: TokenPayload | null;
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    req.auth = verifyBearerToken(token);
    if (req.auth && req.auth.uid !== 'admin_root') {
      const existing = db.users.find((u) => u.id === req.auth!.uid);
      if (!existing) {
        const rehydrated: StoredUser = {
          id: req.auth.uid,
          name: req.auth.name || 'Utilisateur Karta',
          contact: req.auth.contact || req.auth.name || req.auth.uid,
          role: req.auth.role,
          plan: req.auth.plan || 'mega_pro',
          blocked: false,
          passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
          createdAt: req.auth.createdAt || new Date().toISOString(),
        };
        db.users.push(rehydrated);
        saveDb(db);
      }
    }
  } else {
    req.auth = null;
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentification requise.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.auth || req.auth.role !== 'admin') {
    res.status(403).json({ error: 'Accès réservé à l’administrateur.' });
    return;
  }
  next();
}

function sanitizeUser(u: StoredUser): UserAccount {
  return {
    id: u.id,
    name: u.name,
    contact: u.contact,
    role: u.role,
    plan: u.plan,
    blocked: u.blocked,
    createdAt: u.createdAt,
  };
}

function addAudit(actor: string, action: string, detail: string): void {
  db.auditLogs.unshift({
    id: `aud_${crypto.randomBytes(4).toString('hex')}`,
    actor,
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 200) db.auditLogs.length = 200;
}

function getFedaPayConfig(): {
  secretKey: string;
  env: 'sandbox' | 'live';
  baseUrl: string;
  configured: boolean;
} {
  const secretKey = (process.env.FEDAPAY_SECRET_KEY ?? '').trim();
  const env = process.env.FEDAPAY_ENV === 'live' ? 'live' : 'sandbox';
  const baseUrl =
    env === 'live' ? 'https://api.fedapay.com/v1' : 'https://sandbox-api.fedapay.com/v1';
  return {
    secretKey,
    env,
    baseUrl,
    configured: secretKey.length > 0,
  };
}

function extractFedaPayTx(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj['v1/transaction'] && typeof obj['v1/transaction'] === 'object') {
    return obj['v1/transaction'] as Record<string, unknown>;
  }
  if (obj.transaction && typeof obj.transaction === 'object') {
    return obj.transaction as Record<string, unknown>;
  }
  return obj;
}

function calculatePrintOrderTotalXof(
  quantity: number,
  isTestPrint: boolean,
  paper: PaperType,
  finish: FinishType,
  deliveryMode: 'retrait' | 'livraison'
): number {
  if (isTestPrint) return 2500;
  const qty = Math.max(10, Math.min(10000, Math.round(Number(quantity) || 100)));
  const unitBase = qty >= 250 ? 150 : qty >= 100 ? 200 : 280;
  const paperExtra =
    paper === 'carton_epais'
      ? 80
      : paper === 'texture'
        ? 60
        : paper === 'couche_brillant'
          ? 20
          : 0;
  const finishExtra =
    finish === 'dorure'
      ? 90
      : finish === 'pelliculage'
        ? 40
        : finish === 'coins_arrondis'
          ? 30
          : 0;
  const deliveryFee = deliveryMode === 'livraison' ? 2000 : 0;
  return qty * (unitBase + paperExtra + finishExtra) + deliveryFee;
}

function resolvePublicBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL ?? '').trim();
  if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] ?? req.protocol ?? 'https')
    .split(',')[0]
    .trim();
  const host = String(req.headers['x-forwarded-host'] ?? req.get('host') ?? 'localhost:3000')
    .split(',')[0]
    .trim();
  return `${proto}://${host}`;
}

function fulfillFedaPayIntent(intent: PendingFedaPayIntent): {
  payment: PaymentRecord | null;
  ticket: SecureTicket | null;
  order: PrintOrder | null;
  user: UserAccount | null;
} {
  if (intent.fulfilledAt) {
    const existingPayment = db.payments.find((p) => p.id === intent.fulfilledPaymentId) ?? null;
    const existingTicket = db.tickets.find((t) => t.id === intent.fulfilledTicketId) ?? null;
    const existingOrder = db.printOrders.find((o) => o.id === intent.fulfilledOrderId) ?? null;
    const existingUser = intent.userId
      ? db.users.find((u) => u.id === intent.userId)
      : undefined;
    return {
      payment: existingPayment,
      ticket: existingTicket,
      order: existingOrder,
      user: existingUser ? sanitizeUser(existingUser) : null,
    };
  }

  const now = new Date().toISOString();
  intent.status = 'approved';
  intent.fulfilledAt = now;

  if (intent.kind === 'plan_upgrade') {
    const planTarget = intent.payload.planTarget === 'mega_pro' ? 'mega_pro' : 'pro';
    const cadence = intent.payload.cadence === 'monthly' ? 'monthly' : 'event';
    const promoCode =
      typeof intent.payload.promoCode === 'string' ? intent.payload.promoCode : undefined;
    if (promoCode) {
      const promo = db.promoCodes.find(
        (p) => p.active && p.code.toUpperCase() === promoCode.toUpperCase()
      );
      if (promo) promo.uses += 1;
    }

    const user = intent.userId ? db.users.find((u) => u.id === intent.userId) : undefined;
    if (user) {
      user.plan = planTarget as PlanTier;
      if (user.role === 'gratuit' || user.role === 'pro' || user.role === 'mega_pro') {
        user.role = planTarget;
      }
    }

    const payment: PaymentRecord = {
      id: `pay_${crypto.randomBytes(5).toString('hex')}`,
      invoiceNumber: `FAC-2026-${String(db.payments.length + 1).padStart(4, '0')}`,
      userId: intent.userId ?? 'guest',
      userName: intent.userName ?? user?.name ?? 'Client Karta',
      kind:
        planTarget === 'mega_pro'
          ? 'plan_mega_pro'
          : cadence === 'monthly'
            ? 'plan_pro_sub'
            : 'plan_pro_event',
      label: `Activation ${planTarget === 'mega_pro' ? 'Mega Pro' : 'Pro'} (${cadence === 'monthly' ? 'Abonnement mensuel' : 'Paiement unique'})`,
      amountXof: intent.amountXof,
      provider: 'fedapay',
      phoneOrLast4: `FedaPay #${intent.transactionId}`,
      status: 'confirmed',
      promoCode,
      externalTransactionId: intent.transactionId,
      createdAt: now,
    };
    db.payments.unshift(payment);
    intent.fulfilledPaymentId = payment.id;
    saveDb(db);
    return {
      payment,
      ticket: null,
      order: null,
      user: user ? sanitizeUser(user) : null,
    };
  }

  if (intent.kind === 'ticket_purchase') {
    const eventId = String(intent.payload.eventId ?? '');
    const categoryId = String(intent.payload.categoryId ?? '');
    const guestName = String(intent.payload.guestName ?? 'Invité').slice(0, 80);
    const guestPhone = String(intent.payload.guestPhone ?? '').slice(0, 30);

    const event = db.events.find((e) => e.id === eventId);
    const category = event?.categories.find((c) => c.id === categoryId);
    if (!event || !category) {
      throw new Error('Événement ou catégorie introuvable pour ce paiement.');
    }

    category.sold += 1;
    const ticketId = `tkt_${crypto.randomBytes(6).toString('hex')}`;
    const nonce = crypto.randomBytes(6).toString('hex');
    const { qrPayload, payloadHash } = signTicketPayload(ticketId, event.id, nonce);
    const seq = String(db.tickets.filter((t) => t.eventId === event.id).length + 1).padStart(
      4,
      '0'
    );

    const ticket: SecureTicket = {
      id: ticketId,
      eventId: event.id,
      serial: `KRT-${new Date().getFullYear()}-${seq}`,
      categoryName: category.name,
      priceXof: category.priceXof,
      guestName,
      guestPhone,
      qrPayload,
      payloadHash,
      status: 'valid',
      channel: 'online',
      createdAt: now,
    };
    db.tickets.unshift(ticket);

    const payment: PaymentRecord = {
      id: `pay_${crypto.randomBytes(5).toString('hex')}`,
      invoiceNumber: `FAC-2026-${String(db.payments.length + 1).padStart(4, '0')}`,
      userId: 'public_buyer',
      userName: guestName,
      kind: 'ticket_sale',
      label: `Billet ${category.name} · ${event.title}`,
      amountXof: intent.amountXof,
      provider: 'fedapay',
      phoneOrLast4: `FedaPay #${intent.transactionId}`,
      status: 'confirmed',
      externalTransactionId: intent.transactionId,
      createdAt: now,
    };
    db.payments.unshift(payment);
    intent.fulfilledPaymentId = payment.id;
    intent.fulfilledTicketId = ticket.id;
    saveDb(db);
    return {
      payment,
      ticket,
      order: null,
      user: null,
    };
  }

  // print_order
  const p = intent.payload;
  const shop =
    db.printShops.find((s) => s.id === String(p.printShopId ?? '')) ?? db.printShops[0];
  const commission = Math.round((intent.amountXof * shop.commissionPct) / 100);
  const order: PrintOrder = {
    id: `ord_${crypto.randomBytes(5).toString('hex')}`,
    userId: intent.userId ?? 'guest',
    projectId: String(p.projectId ?? 'custom'),
    projectTitle: String(p.projectTitle ?? 'Création Karta').slice(0, 120),
    formatLabel: String(p.formatLabel ?? 'A5'),
    paper: (p.paper as PaperType) ?? 'couche_mat',
    finish: (p.finish as FinishType) ?? 'standard',
    quantity: Math.max(1, Number(p.quantity) || 50),
    isTestPrint: Boolean(p.isTestPrint),
    deliveryMode: p.deliveryMode === 'livraison' ? 'livraison' : 'retrait',
    deliveryAddress:
      typeof p.deliveryAddress === 'string' ? p.deliveryAddress.slice(0, 200) : undefined,
    paymentMethod: 'fedapay',
    paymentStatus: 'paid',
    totalXof: intent.amountXof,
    platformCommissionXof: commission,
    printShopId: shop.id,
    printShopName: shop.name,
    status: 'recue',
    createdAt: now,
    updatedAt: now,
  };
  db.printOrders.unshift(order);

  const payment: PaymentRecord = {
    id: `pay_${crypto.randomBytes(5).toString('hex')}`,
    invoiceNumber: `FAC-2026-${String(db.payments.length + 1).padStart(4, '0')}`,
    userId: intent.userId ?? 'guest',
    userName: intent.userName ?? 'Client Karta',
    kind: 'print_order',
    label: `Impression ${order.quantity}× ${order.formatLabel} (${shop.name})`,
    amountXof: intent.amountXof,
    provider: 'fedapay',
    phoneOrLast4: `FedaPay #${intent.transactionId}`,
    status: 'confirmed',
    externalTransactionId: intent.transactionId,
    createdAt: now,
  };
  db.payments.unshift(payment);
  intent.fulfilledPaymentId = payment.id;
  intent.fulfilledOrderId = order.id;
  saveDb(db);
  return {
    payment,
    ticket: null,
    order,
    user: null,
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));
  app.use(optionalAuth);

  // Health & Config
  app.get('/api/bootstrap', (req: AuthedRequest, res: Response) => {
    const currentUser =
      req.auth && req.auth.uid !== 'admin_root'
        ? db.users.find((u) => u.id === req.auth!.uid)
        : null;
    const fp = getFedaPayConfig();
    res.json({
      templates: db.templates.filter((t) => t.published),
      pricing: db.pricing,
      printShops: db.printShops.filter((s) => s.active),
      publicEvents: db.events.filter((e) => e.publicSalesEnabled),
      fedapayConfigured: fp.configured,
      fedapayEnv: fp.env,
      user:
        req.auth?.role === 'admin'
          ? {
              id: 'admin_root',
              name: 'Administrateur Karta',
              contact: 'admin@karta.app',
              role: 'admin',
              plan: 'mega_pro',
              blocked: false,
              createdAt: new Date().toISOString(),
            }
          : currentUser
            ? sanitizeUser(currentUser)
            : null,
    });
  });

  // Auth routes
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { name, contact, password, requestedRole, preserveUserId } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      typeof contact !== 'string' ||
      typeof password !== 'string' ||
      name.trim().length < 2 ||
      contact.trim().length < 4 ||
      password.length < 6
    ) {
      res.status(400).json({
        error: 'Nom (2+ car.), téléphone/e-mail et mot de passe (6+ car.) requis.',
      });
      return;
    }
    const normContact = contact.trim().toLowerCase();
    if (db.users.some((u) => u.contact.toLowerCase() === normContact)) {
      res.status(409).json({ error: 'Un compte existe déjà avec ce numéro ou cet e-mail.' });
      return;
    }
    const safeRole: UserRole =
      requestedRole === 'imprimerie' ? 'imprimerie' : 'mega_pro';
    const validPreservedId =
      typeof preserveUserId === 'string' &&
      /^usr_[a-f0-9]{12}$/.test(preserveUserId) &&
      !db.users.some((u) => u.id === preserveUserId)
        ? preserveUserId
        : null;
    const user: StoredUser = {
      id: validPreservedId || `usr_${crypto.randomBytes(6).toString('hex')}`,
      name: name.trim().slice(0, 80),
      contact: contact.trim().slice(0, 120),
      role: safeRole,
      plan: 'mega_pro',
      blocked: false,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    saveDb(db);
    const token = issueBearerToken({
      uid: user.id,
      role: user.role,
      name: user.name,
      contact: user.contact,
      plan: user.plan,
      createdAt: user.createdAt,
    });
    res.status(201).json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { contact, password } = req.body ?? {};
    if (typeof contact !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Identifiants invalides.' });
      return;
    }
    const normContact = contact.trim().toLowerCase();
    const user = db.users.find((u) => u.contact.toLowerCase() === normContact);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Téléphone/e-mail ou mot de passe incorrect.' });
      return;
    }
    if (user.blocked) {
      res.status(403).json({ error: 'Ce compte a été suspendu par l’administration.' });
      return;
    }
    const token = issueBearerToken({
      uid: user.id,
      role: user.role,
      name: user.name,
      contact: user.contact,
      plan: user.plan,
      createdAt: user.createdAt,
    });
    res.json({ token, user: sanitizeUser(user) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.auth?.role === 'admin') {
      res.json({
        id: 'admin_root',
        name: 'Administrateur Karta',
        contact: 'admin@karta.app',
        role: 'admin',
        plan: 'mega_pro',
        blocked: false,
        createdAt: new Date().toISOString(),
      });
      return;
    }
    const user = db.users.find((u) => u.id === req.auth!.uid);
    if (!user) {
      res.status(404).json({ error: 'Utilisateur introuvable.' });
      return;
    }
    res.json(sanitizeUser(user));
  });

  // Admin status, first-run claim, and login (SecureCoder compliant)
  app.get('/api/auth/admin-status', (_req: Request, res: Response) => {
    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    const configured = envPasscode.length > 0 || db.adminCredentialHash !== null;
    res.json({
      configured,
      needsFirstRunClaim: !configured,
    });
  });

  app.post('/api/auth/admin-claim', (req: Request, res: Response) => {
    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    if (envPasscode.length > 0 || db.adminCredentialHash !== null) {
      res.status(409).json({ error: 'Le mot de passe administrateur est déjà configuré.' });
      return;
    }
    const { passcode } = req.body ?? {};
    if (typeof passcode !== 'string' || passcode.length < 8) {
      res.status(400).json({ error: 'Choisissez un mot de passe d’au moins 8 caractères.' });
      return;
    }
    db.adminCredentialHash = hashPassword(passcode);
    addAudit('Administrateur', 'Configuration initiale', 'Mot de passe administrateur défini');
    saveDb(db);
    const token = issueBearerToken({
      uid: 'admin_root',
      role: 'admin',
      name: 'Administrateur Karta',
    });
    res.status(201).json({
      token,
      user: {
        id: 'admin_root',
        name: 'Administrateur Karta',
        contact: 'admin@karta.app',
        role: 'admin',
        plan: 'mega_pro',
        blocked: false,
        createdAt: new Date().toISOString(),
      },
    });
  });

  app.post('/api/auth/admin-login', (req: Request, res: Response) => {
    const { passcode } = req.body ?? {};
    if (typeof passcode !== 'string') {
      res.status(400).json({ error: 'Mot de passe requis.' });
      return;
    }
    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    let valid = false;
    if (envPasscode.length > 0) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (db.adminCredentialHash) {
      valid = verifyPassword(passcode, db.adminCredentialHash);
    }
    if (!valid) {
      res.status(401).json({ error: 'Mot de passe administrateur incorrect.' });
      return;
    }
    const token = issueBearerToken({
      uid: 'admin_root',
      role: 'admin',
      name: 'Administrateur Karta',
    });
    res.json({
      token,
      user: {
        id: 'admin_root',
        name: 'Administrateur Karta',
        contact: 'admin@karta.app',
        role: 'admin',
        plan: 'mega_pro',
        blocked: false,
        createdAt: new Date().toISOString(),
      },
    });
  });

  // Projects ("Mes créations")
  app.get('/api/projects', requireAuth, (req: AuthedRequest, res: Response) => {
    const list = db.projects.filter(
      (p) => p.ownerId === req.auth!.uid || req.auth!.role === 'admin'
    );
    res.json({ projects: list });
  });

  app.post('/api/projects', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body ?? {};
    if (typeof body.title !== 'string' || !body.palette || !Array.isArray(body.elements)) {
      res.status(400).json({ error: 'Données du projet invalides.' });
      return;
    }
    const now = new Date().toISOString();
    const project: DesignProject = {
      id: typeof body.id === 'string' && body.id.startsWith('prj_')
        ? body.id
        : `prj_${crypto.randomBytes(6).toString('hex')}`,
      ownerId: req.auth!.uid,
      templateId: String(body.templateId ?? 'custom'),
      title: body.title.trim().slice(0, 120) || 'Création sans titre',
      type: body.type ?? 'invitation',
      occasion: body.occasion ?? 'mariage',
      language: body.language ?? 'fr',
      formatKey: body.formatKey ?? 'a5',
      widthCm: Math.max(5, Math.min(40, Number(body.widthCm) || 14.8)),
      heightCm: Math.max(4, Math.min(50, Number(body.heightCm) || 21.0)),
      palette: body.palette,
      elements: body.elements.slice(0, 30),
      eventDate: body.eventDate,
      eventTime: body.eventTime,
      eventVenue: body.eventVenue,
      mapsUrl: body.mapsUrl,
      rsvpEnabled: Boolean(body.rsvpEnabled),
      createdAt: now,
      updatedAt: now,
    };
    const existingIdx = db.projects.findIndex((p) => p.id === project.id);
    if (existingIdx >= 0) {
      if (db.projects[existingIdx].ownerId !== req.auth!.uid && req.auth!.role !== 'admin') {
        res.status(403).json({ error: 'Accès refusé.' });
        return;
      }
      project.createdAt = db.projects[existingIdx].createdAt;
      db.projects[existingIdx] = project;
    } else {
      db.projects.unshift(project);
    }
    saveDb(db);
    res.status(201).json({ project });
  });

  app.delete('/api/projects/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const idx = db.projects.findIndex((p) => p.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Projet introuvable.' });
      return;
    }
    if (db.projects[idx].ownerId !== req.auth!.uid && req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    db.projects.splice(idx, 1);
    saveDb(db);
    res.json({ deleted: true });
  });

  // Public Digital Invitation & Personalized Guest Link + 1-click RSVP
  app.get('/api/public/invitation/:id', (req: Request, res: Response) => {
    const project = db.projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Invitation introuvable.' });
      return;
    }
    const guestToken = typeof req.query.guest === 'string' ? req.query.guest : null;
    const guest = guestToken
      ? db.guests.find((g) => g.projectId === project.id && g.personalToken === guestToken)
      : null;
    res.json({
      project,
      guest: guest
        ? {
            id: guest.id,
            name: guest.name,
            tableName: guest.tableName,
            rsvpStatus: guest.rsvpStatus,
            personalToken: guest.personalToken,
          }
        : null,
    });
  });

  app.post('/api/public/rsvp/:projectId', (req: Request, res: Response) => {
    const project = db.projects.find((p) => p.id === req.params.projectId);
    if (!project) {
      res.status(404).json({ error: 'Invitation introuvable.' });
      return;
    }
    const { name, phone, status, personalToken } = req.body ?? {};
    if (status !== 'confirmed' && status !== 'declined') {
      res.status(400).json({ error: 'Statut RSVP invalide.' });
      return;
    }
    const now = new Date().toISOString();
    if (typeof personalToken === 'string' && personalToken.length > 0) {
      const existingGuest = db.guests.find(
        (g) => g.projectId === project.id && g.personalToken === personalToken
      );
      if (existingGuest) {
        existingGuest.rsvpStatus = status;
        existingGuest.respondedAt = now;
        saveDb(db);
        res.json({ guest: existingGuest });
        return;
      }
    }
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Veuillez renseigner votre nom.' });
      return;
    }
    const guest: GuestRecord = {
      id: `gst_${crypto.randomBytes(5).toString('hex')}`,
      projectId: project.id,
      name: name.trim().slice(0, 80),
      phone: typeof phone === 'string' ? phone.trim().slice(0, 30) : '',
      rsvpStatus: status,
      personalToken: crypto.randomBytes(4).toString('hex'),
      respondedAt: now,
    };
    db.guests.push(guest);
    saveDb(db);
    res.status(201).json({ guest });
  });

  // Guest list management for a project
  app.get('/api/projects/:id/guests', requireAuth, (req: AuthedRequest, res: Response) => {
    const project = db.projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Projet introuvable.' });
      return;
    }
    if (project.ownerId !== req.auth!.uid && req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    res.json({ guests: db.guests.filter((g) => g.projectId === project.id) });
  });

  app.post('/api/projects/:id/guests', requireAuth, (req: AuthedRequest, res: Response) => {
    const project = db.projects.find((p) => p.id === req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Projet introuvable.' });
      return;
    }
    if (project.ownerId !== req.auth!.uid && req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    const rows = Array.isArray(req.body?.guests) ? req.body.guests : [req.body];
    const added: GuestRecord[] = [];
    for (const r of rows.slice(0, 200)) {
      if (!r || typeof r.name !== 'string' || r.name.trim().length < 1) continue;
      const g: GuestRecord = {
        id: `gst_${crypto.randomBytes(5).toString('hex')}`,
        projectId: project.id,
        name: r.name.trim().slice(0, 80),
        phone: typeof r.phone === 'string' ? r.phone.trim().slice(0, 30) : '',
        tableName: typeof r.tableName === 'string' ? r.tableName.trim().slice(0, 40) : undefined,
        rsvpStatus: 'pending',
        personalToken: `${r.name.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10) || 'invite'}-${crypto.randomBytes(3).toString('hex')}`,
      };
      db.guests.push(g);
      added.push(g);
    }
    saveDb(db);
    res.status(201).json({ guests: added });
  });

  // Server-side 300 DPI PDF generation with 3 mm bleed & crop marks
  app.post('/api/export/pdf', async (req: Request, res: Response) => {
    try {
      const { pngDataUrl, widthCm, heightCm, title, includeWatermark } = req.body ?? {};
      if (typeof pngDataUrl !== 'string' || !pngDataUrl.startsWith('data:image/png;base64,')) {
        res.status(400).json({ error: 'Image PNG haute résolution requise.' });
        return;
      }
      const CM_TO_PT = 28.3464567;
      const MM_TO_PT = 2.83464567;
      const trimW = Math.max(5, Math.min(40, Number(widthCm) || 14.8)) * CM_TO_PT;
      const trimH = Math.max(4, Math.min(50, Number(heightCm) || 21.0)) * CM_TO_PT;
      const bleedPt = 3 * MM_TO_PT; // 3 mm fond perdu
      const markMarginPt = 12; // extra margin for crop marks outside bleed

      const mediaW = trimW + bleedPt * 2 + markMarginPt * 2;
      const mediaH = trimH + bleedPt * 2 + markMarginPt * 2;

      const pdfDoc = await PDFDocument.create();
      pdfDoc.setTitle(typeof title === 'string' ? title : 'Karta Print Export 300 DPI');
      pdfDoc.setCreator('Karta Print Engine (300 DPI · Fond perdu 3mm)');

      const page = pdfDoc.addPage([mediaW, mediaH]);
      page.setBleedBox(
        markMarginPt,
        markMarginPt,
        trimW + bleedPt * 2,
        trimH + bleedPt * 2
      );
      page.setTrimBox(
        markMarginPt + bleedPt,
        markMarginPt + bleedPt,
        trimW,
        trimH
      );

      const base64Data = pngDataUrl.replace(/^data:image\/png;base64,/, '');
      const pngBytes = Buffer.from(base64Data, 'base64');
      const pngImage = await pdfDoc.embedPng(pngBytes);

      // Draw artwork extending into the 3mm bleed area on all 4 sides
      page.drawImage(pngImage, {
        x: markMarginPt,
        y: markMarginPt,
        width: trimW + bleedPt * 2,
        height: trimH + bleedPt * 2,
      });

      // Draw precise vector crop marks (traits de coupe) at trim corners
      const x0 = markMarginPt + bleedPt;
      const x1 = x0 + trimW;
      const y0 = markMarginPt + bleedPt;
      const y1 = y0 + trimH;
      const markLen = 10;
      const markColor = rgb(0.1, 0.1, 0.1);

      const lines: Array<[number, number, number, number]> = [
        // Bottom-left
        [x0 - bleedPt - markLen, y0, x0 - bleedPt - 2, y0],
        [x0, y0 - bleedPt - markLen, x0, y0 - bleedPt - 2],
        // Bottom-right
        [x1 + bleedPt + 2, y0, x1 + bleedPt + markLen, y0],
        [x1, y0 - bleedPt - markLen, x1, y0 - bleedPt - 2],
        // Top-left
        [x0 - bleedPt - markLen, y1, x0 - bleedPt - 2, y1],
        [x0, y1 + bleedPt + 2, x0, y1 + bleedPt + markLen],
        // Top-right
        [x1 + bleedPt + 2, y1, x1 + bleedPt + markLen, y1],
        [x1, y1 + bleedPt + 2, x1, y1 + bleedPt + markLen],
      ];

      for (const [sx, sy, ex, ey] of lines) {
        page.drawLine({
          start: { x: sx, y: sy },
          end: { x: ex, y: ey },
          thickness: 0.5,
          color: markColor,
        });
      }

      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      page.drawText('KARTA SERVICE · 300 DPI · FOND PERDU 3MM', {
        x: x0,
        y: 3,
        size: 6,
        font,
        color: rgb(0.4, 0.4, 0.4),
      });

      if (includeWatermark) {
        page.drawText('CRÉÉ AVEC KARTA SERVICE · APERÇU GRATUIT', {
          x: x0 + trimW * 0.14,
          y: y0 + trimH * 0.5,
          size: 16,
          font,
          color: rgb(0.4, 0.4, 0.4),
          opacity: 0.25,
        });
      }

      const pdfBytes = await pdfDoc.save();
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="karta-service-impression-300dpi.pdf"`
      );
      res.send(Buffer.from(pdfBytes));
    } catch (err) {
      console.error('PDF export error:', err);
      res.status(500).json({ error: 'Erreur lors de la génération du PDF.' });
    }
  });

  // Events & Secured QR Tickets (Mega Pro / Organisateur)
  app.get('/api/events', requireAuth, (req: AuthedRequest, res: Response) => {
    const events = db.events.filter(
      (e) =>
        e.ownerId === req.auth!.uid ||
        e.ownerId === 'public_demo' ||
        req.auth!.role === 'admin'
    );
    res.json({ events });
  });

  app.post('/api/events', requireAuth, (req: AuthedRequest, res: Response) => {
    const { title, description, date, time, venue, mapsUrl, maxCapacity, categories } =
      req.body ?? {};
    if (typeof title !== 'string' || title.trim().length < 2 || !Array.isArray(categories)) {
      res.status(400).json({ error: 'Informations de l’événement incomplètes.' });
      return;
    }
    const controllerCode = `SCAN-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const event: EventRecord = {
      id: `evt_${crypto.randomBytes(6).toString('hex')}`,
      ownerId: req.auth!.uid,
      title: title.trim().slice(0, 120),
      description: String(description ?? '').slice(0, 500),
      date: String(date ?? '2026-12-31'),
      time: String(time ?? '20:00'),
      venue: String(venue ?? 'Lieu à préciser').slice(0, 150),
      mapsUrl: String(mapsUrl ?? ''),
      maxCapacity: Math.max(10, Math.min(50000, Number(maxCapacity) || 200)),
      categories: categories.slice(0, 10).map((c: Record<string, unknown>, idx: number) => ({
        id: `cat_${idx}_${crypto.randomBytes(3).toString('hex')}`,
        name: String(c.name ?? 'Simple').slice(0, 40),
        priceXof: Math.max(0, Number(c.priceXof) || 0),
        quota: Math.max(1, Number(c.quota) || 50),
        sold: 0,
      })),
      controllerCode,
      publicSalesEnabled: true,
      commissionRatePct: db.pricing.ticketCommissionPct,
      createdAt: new Date().toISOString(),
    };
    db.events.unshift(event);
    saveDb(db);
    res.status(201).json({ event });
  });

  app.get('/api/events/:id/dashboard', requireAuth, (req: AuthedRequest, res: Response) => {
    const event = db.events.find((e) => e.id === req.params.id);
    if (!event) {
      res.status(404).json({ error: 'Événement introuvable.' });
      return;
    }
    if (
      event.ownerId !== req.auth!.uid &&
      event.ownerId !== 'public_demo' &&
      req.auth!.role !== 'admin'
    ) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    const tickets = db.tickets.filter((t) => t.eventId === event.id);
    const scanLogs = db.scanLogs.filter((s) => s.eventId === event.id);
    res.json({ event, tickets, scanLogs });
  });

  app.post('/api/events/:id/tickets/batch', requireAuth, async (req: AuthedRequest, res: Response) => {
    const event = db.events.find((e) => e.id === req.params.id);
    if (!event) {
      res.status(404).json({ error: 'Événement introuvable.' });
      return;
    }
    if (
      event.ownerId !== req.auth!.uid &&
      event.ownerId !== 'public_demo' &&
      req.auth!.role !== 'admin'
    ) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    const { categoryName, count, guestNames } = req.body ?? {};
    const qty = Math.max(1, Math.min(100, Number(count) || 1));
    const cat = event.categories.find((c) => c.name === categoryName) ?? event.categories[0];
    const currentCount = db.tickets.filter((t) => t.eventId === event.id).length;
    if (currentCount + qty > event.maxCapacity) {
      res.status(400).json({ error: 'La capacité maximale de l’événement est atteinte.' });
      return;
    }
    const created: SecureTicket[] = [];
    const now = new Date().toISOString();
    const namesArr: string[] = Array.isArray(guestNames) ? guestNames : [];
    for (let i = 0; i < qty; i++) {
      const ticketId = `tkt_${crypto.randomBytes(6).toString('hex')}`;
      const nonce = crypto.randomBytes(6).toString('hex');
      const { qrPayload, payloadHash } = signTicketPayload(ticketId, event.id, nonce);
      const serialNum = String(currentCount + i + 1).padStart(4, '0');
      const ticket: SecureTicket = {
        id: ticketId,
        eventId: event.id,
        serial: `KRT-${new Date().getFullYear()}-${serialNum}`,
        categoryName: cat ? cat.name : 'Simple',
        priceXof: cat ? cat.priceXof : 0,
        guestName:
          typeof namesArr[i] === 'string' && namesArr[i].trim()
            ? namesArr[i].trim().slice(0, 80)
            : `Invité #${serialNum}`,
        qrPayload,
        payloadHash,
        status: 'valid',
        channel: 'batch',
        createdAt: now,
      };
      db.tickets.unshift(ticket);
      created.push(ticket);
    }
    saveDb(db);
    res.status(201).json({ tickets: created });
  });

  // Cancel & reissue a lost ticket (invalidates old QR immediately)
  app.post('/api/tickets/:id/reissue', requireAuth, (req: AuthedRequest, res: Response) => {
    const oldTicket = db.tickets.find((t) => t.id === req.params.id);
    if (!oldTicket) {
      res.status(404).json({ error: 'Ticket introuvable.' });
      return;
    }
    const event = db.events.find((e) => e.id === oldTicket.eventId);
    if (
      !event ||
      (event.ownerId !== req.auth!.uid &&
        event.ownerId !== 'public_demo' &&
        req.auth!.role !== 'admin')
    ) {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    oldTicket.status = 'cancelled';
    const newId = `tkt_${crypto.randomBytes(6).toString('hex')}`;
    const nonce = crypto.randomBytes(6).toString('hex');
    const { qrPayload, payloadHash } = signTicketPayload(newId, event.id, nonce);
    const reissued: SecureTicket = {
      id: newId,
      eventId: event.id,
      serial: `${oldTicket.serial}-R`,
      categoryName: oldTicket.categoryName,
      priceXof: oldTicket.priceXof,
      guestName: oldTicket.guestName,
      guestPhone: oldTicket.guestPhone,
      qrPayload,
      payloadHash,
      status: 'valid',
      channel: 'reissued',
      createdAt: new Date().toISOString(),
    };
    db.tickets.unshift(reissued);
    addAudit(req.auth!.name, 'Réémission ticket', `Ancien ${oldTicket.serial} annulé -> ${reissued.serial}`);
    saveDb(db);
    res.json({ cancelled: oldTicket, reissued });
  });

  // Generate QR PNG Data URL for any ticket or link
  app.post('/api/qr/generate', async (req: Request, res: Response) => {
    const { data } = req.body ?? {};
    if (typeof data !== 'string' || data.length < 1 || data.length > 500) {
      res.status(400).json({ error: 'Données QR invalides.' });
      return;
    }
    try {
      const dataUrl = await QRCode.toDataURL(data, {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 360,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
      res.json({ dataUrl });
    } catch {
      res.status(500).json({ error: 'Erreur génération QR.' });
    }
  });

  // Public online ticket checkout (Section 4.4)
  app.get('/api/public/events/:id', (req: Request, res: Response) => {
    const event = db.events.find((e) => e.id === req.params.id);
    if (!event) {
      res.status(404).json({ error: 'Événement introuvable.' });
      return;
    }
    res.json({ event });
  });

  app.post('/api/public/events/:id/buy', (req: Request, res: Response) => {
    const event = db.events.find((e) => e.id === req.params.id);
    if (!event || !event.publicSalesEnabled) {
      res.status(404).json({ error: 'Billetterie fermée ou introuvable.' });
      return;
    }
    const { categoryId, guestName, guestPhone, provider, phoneOrLast4 } = req.body ?? {};
    const category = event.categories.find((c) => c.id === categoryId);
    if (!category) {
      res.status(400).json({ error: 'Catégorie de place invalide.' });
      return;
    }
    if (typeof guestName !== 'string' || guestName.trim().length < 2) {
      res.status(400).json({ error: 'Nom complet requis.' });
      return;
    }
    const totalSold = event.categories.reduce((acc, c) => acc + c.sold, 0);
    if (category.sold >= category.quota || totalSold >= event.maxCapacity) {
      res.status(409).json({ error: 'Stock épuisé pour cette catégorie.' });
      return;
    }
    const now = new Date().toISOString();
    category.sold += 1;

    const ticketId = `tkt_${crypto.randomBytes(6).toString('hex')}`;
    const nonce = crypto.randomBytes(6).toString('hex');
    const { qrPayload, payloadHash } = signTicketPayload(ticketId, event.id, nonce);
    const seq = String(db.tickets.filter((t) => t.eventId === event.id).length + 1).padStart(4, '0');
    const ticket: SecureTicket = {
      id: ticketId,
      eventId: event.id,
      serial: `KRT-${new Date().getFullYear()}-${seq}`,
      categoryName: category.name,
      priceXof: category.priceXof,
      guestName: guestName.trim().slice(0, 80),
      guestPhone: typeof guestPhone === 'string' ? guestPhone.trim().slice(0, 30) : '',
      qrPayload,
      payloadHash,
      status: 'valid',
      channel: 'online',
      createdAt: now,
    };
    db.tickets.unshift(ticket);

    const payment: PaymentRecord = {
      id: `pay_${crypto.randomBytes(5).toString('hex')}`,
      invoiceNumber: `FAC-2026-${String(db.payments.length + 1).padStart(4, '0')}`,
      userId: 'public_buyer',
      userName: guestName.trim().slice(0, 80),
      kind: 'ticket_sale',
      label: `Billet ${category.name} · ${event.title}`,
      amountXof: category.priceXof,
      provider: (provider as PaymentProvider) || 'orange_money',
      phoneOrLast4: String(phoneOrLast4 ?? guestPhone ?? 'Mobile').slice(0, 24),
      status: 'confirmed',
      createdAt: now,
    };
    db.payments.unshift(payment);
    saveDb(db);

    const commissionXof = Math.round((category.priceXof * event.commissionRatePct) / 100);
    res.status(201).json({
      ticket,
      payment,
      organizerNetXof: category.priceXof - commissionXof,
      platformCommissionXof: commissionXof,
    });
  });

  // Controller offline bundle & real-time QR verification
  app.post('/api/controller/connect', (req: Request, res: Response) => {
    const { accessCode } = req.body ?? {};
    if (typeof accessCode !== 'string' || accessCode.trim().length < 4) {
      res.status(400).json({ error: 'Code d’accès contrôleur invalide.' });
      return;
    }
    const event = db.events.find(
      (e) => e.controllerCode.toUpperCase() === accessCode.trim().toUpperCase()
    );
    if (!event) {
      res.status(404).json({ error: 'Aucun événement associé à ce code contrôleur.' });
      return;
    }
    const eventTickets = db.tickets
      .filter((t) => t.eventId === event.id)
      .map((t) => ({
        id: t.id,
        serial: t.serial,
        categoryName: t.categoryName,
        guestName: t.guestName,
        payloadHash: t.payloadHash,
        status: t.status,
        scannedAt: t.scannedAt,
        scannedBy: t.scannedBy,
      }));
    res.json({
      event: {
        id: event.id,
        title: event.title,
        date: event.date,
        time: event.time,
        venue: event.venue,
        maxCapacity: event.maxCapacity,
      },
      offlineBundle: eventTickets,
    });
  });

  app.post('/api/tickets/verify', (req: Request, res: Response) => {
    const { qrOrSerial, eventId, controllerName, deviceLabel } = req.body ?? {};
    const ctrlName =
      typeof controllerName === 'string' && controllerName.trim()
        ? controllerName.trim().slice(0, 60)
        : 'Contrôleur Mobile';
    const devLabel =
      typeof deviceLabel === 'string' && deviceLabel.trim()
        ? deviceLabel.trim().slice(0, 60)
        : 'Téléphone Entrée';
    const rateKey = `${req.ip ?? 'local'}:${eventId ?? 'any'}`;

    if (checkInvalidScanRateLimit(rateKey)) {
      res.status(429).json({
        result: 'RATE_LIMITED',
        message: 'Trop de tentatives invalides. Patientez 60 secondes.',
      });
      return;
    }

    const input = typeof qrOrSerial === 'string' ? qrOrSerial.trim() : '';
    const now = new Date().toISOString();

    let ticket: SecureTicket | undefined;
    if (input.startsWith('KRT1.')) {
      const check = verifyTicketSignature(input);
      if (!check.validFormat) {
        recordInvalidScanAttempt(rateKey);
        const log: ScanLog = {
          id: `scn_${crypto.randomBytes(5).toString('hex')}`,
          eventId: String(eventId ?? 'unknown'),
          result: 'INVALID',
          controllerName: ctrlName,
          deviceLabel: devLabel,
          scannedAt: now,
        };
        db.scanLogs.unshift(log);
        saveDb(db);
        res.status(400).json({
          result: 'INVALID',
          message: 'Signature cryptographique invalide : ticket falsifié ou corrompu.',
        });
        return;
      }
      ticket = db.tickets.find((t) => t.id === check.ticketId && t.qrPayload === input);
    } else {
      ticket = db.tickets.find(
        (t) =>
          t.serial.toUpperCase() === input.toUpperCase() &&
          (!eventId || t.eventId === eventId)
      );
    }

    if (!ticket || (eventId && ticket.eventId !== eventId)) {
      recordInvalidScanAttempt(rateKey);
      const log: ScanLog = {
        id: `scn_${crypto.randomBytes(5).toString('hex')}`,
        eventId: String(eventId ?? 'unknown'),
        serial: input.slice(0, 30),
        result: 'INVALID',
        controllerName: ctrlName,
        deviceLabel: devLabel,
        scannedAt: now,
      };
      db.scanLogs.unshift(log);
      saveDb(db);
      res.status(404).json({
        result: 'INVALID',
        message: 'Ticket inconnu pour cet événement.',
      });
      return;
    }

    if (ticket.status === 'cancelled') {
      const log: ScanLog = {
        id: `scn_${crypto.randomBytes(5).toString('hex')}`,
        eventId: ticket.eventId,
        ticketId: ticket.id,
        serial: ticket.serial,
        result: 'INVALID',
        controllerName: ctrlName,
        deviceLabel: devLabel,
        scannedAt: now,
      };
      db.scanLogs.unshift(log);
      saveDb(db);
      res.status(409).json({
        result: 'INVALID',
        message: `Ticket annulé (réémis ou révoqué) · ${ticket.serial}`,
        ticket,
      });
      return;
    }

    if (ticket.status === 'used') {
      const log: ScanLog = {
        id: `scn_${crypto.randomBytes(5).toString('hex')}`,
        eventId: ticket.eventId,
        ticketId: ticket.id,
        serial: ticket.serial,
        result: 'ALREADY_USED',
        controllerName: ctrlName,
        deviceLabel: devLabel,
        scannedAt: now,
      };
      db.scanLogs.unshift(log);
      saveDb(db);
      res.status(409).json({
        result: 'ALREADY_USED',
        message: `Alerte double entrée ! Déjà validé à ${new Date(ticket.scannedAt ?? now).toLocaleTimeString('fr-FR')} par ${ticket.scannedBy ?? 'un contrôleur'}.`,
        ticket,
      });
      return;
    }

    // Valid single-use transition
    ticket.status = 'used';
    ticket.scannedAt = now;
    ticket.scannedBy = ctrlName;
    ticket.deviceLabel = devLabel;

    const log: ScanLog = {
      id: `scn_${crypto.randomBytes(5).toString('hex')}`,
      eventId: ticket.eventId,
      ticketId: ticket.id,
      serial: ticket.serial,
      result: 'VALID',
      controllerName: ctrlName,
      deviceLabel: devLabel,
      scannedAt: now,
    };
    db.scanLogs.unshift(log);
    saveDb(db);

    res.json({
      result: 'VALID',
      message: 'Entrée autorisée · Billet authentique',
      ticket,
    });
  });

  app.post('/api/events/:id/sync-scans', (req: Request, res: Response) => {
    const event = db.events.find((e) => e.id === req.params.id);
    if (!event) {
      res.status(404).json({ error: 'Événement introuvable.' });
      return;
    }
    const scans = Array.isArray(req.body?.scans) ? req.body.scans : [];
    const conflicts: string[] = [];
    let syncedCount = 0;

    for (const s of scans) {
      const ticket = db.tickets.find(
        (t) => t.eventId === event.id && (t.id === s.ticketId || t.serial === s.serial)
      );
      if (!ticket) continue;
      if (ticket.status === 'used') {
        conflicts.push(`${ticket.serial} (déjà validé par ${ticket.scannedBy ?? 'autre appareil'})`);
        db.scanLogs.unshift({
          id: `scn_${crypto.randomBytes(5).toString('hex')}`,
          eventId: event.id,
          ticketId: ticket.id,
          serial: ticket.serial,
          result: 'ALREADY_USED',
          controllerName: String(s.controllerName ?? 'Sync Hors-Ligne'),
          deviceLabel: String(s.deviceLabel ?? 'Mobile'),
          scannedAt: String(s.scannedAt ?? new Date().toISOString()),
          offlineSynced: true,
        });
      } else if (ticket.status === 'valid') {
        ticket.status = 'used';
        ticket.scannedAt = String(s.scannedAt ?? new Date().toISOString());
        ticket.scannedBy = String(s.controllerName ?? 'Sync Hors-Ligne');
        ticket.deviceLabel = String(s.deviceLabel ?? 'Mobile');
        syncedCount += 1;
        db.scanLogs.unshift({
          id: `scn_${crypto.randomBytes(5).toString('hex')}`,
          eventId: event.id,
          ticketId: ticket.id,
          serial: ticket.serial,
          result: 'VALID',
          controllerName: ticket.scannedBy,
          deviceLabel: ticket.deviceLabel,
          scannedAt: ticket.scannedAt,
          offlineSynced: true,
        });
      }
    }
    saveDb(db);
    res.json({ syncedCount, conflicts });
  });

  // FedaPay Payment Gateway Integration
  app.get('/api/payments/gateway-status', (_req: Request, res: Response) => {
    const fp = getFedaPayConfig();
    res.json({
      fedapayConfigured: fp.configured,
      env: fp.env,
    });
  });

  app.post('/api/fedapay/create-transaction', async (req: AuthedRequest, res: Response) => {
    const fp = getFedaPayConfig();
    if (!fp.configured) {
      res.status(503).json({
        code: 'FEDAPAY_NOT_CONFIGURED',
        error:
          'Paiement FedaPay non activé : ajoutez la variable FEDAPAY_SECRET_KEY dans les secrets serveur.',
      });
      return;
    }

    const { kind } = req.body ?? {};
    let amountXof = 0;
    let description = 'Paiement Karta Service';
    let customerName = 'Client Karta Service';
    let customerEmail = 'client@karta.app';
    let customerPhone = '';
    let intentPayload: Record<string, unknown> = {};
    let userId: string | undefined;
    let userName: string | undefined;

    if (kind === 'plan_upgrade') {
      if (!req.auth) {
        res.status(401).json({ error: 'Authentification requise.' });
        return;
      }
      const { planTarget, cadence, promoCode, phoneOrLast4 } = req.body ?? {};
      if (planTarget !== 'pro' && planTarget !== 'mega_pro') {
        res.status(400).json({ error: 'Offre invalide.' });
        return;
      }
      amountXof =
        planTarget === 'pro'
          ? cadence === 'monthly'
            ? db.pricing.proMonthlyXof
            : db.pricing.proEventXof
          : cadence === 'monthly'
            ? db.pricing.megaProMonthlyXof
            : db.pricing.megaProEventXof;

      let appliedCode: string | undefined;
      if (typeof promoCode === 'string' && promoCode.trim()) {
        const promo = db.promoCodes.find(
          (p) => p.active && p.code.toUpperCase() === promoCode.trim().toUpperCase()
        );
        if (promo) {
          amountXof = Math.round(amountXof * (1 - promo.discountPct / 100));
          appliedCode = promo.code;
        }
      }
      const user = db.users.find((u) => u.id === req.auth!.uid);
      userId = req.auth.uid;
      userName = req.auth.name;
      customerName = req.auth.name;
      if (user?.contact.includes('@')) customerEmail = user.contact;
      else customerPhone = String(phoneOrLast4 ?? user?.contact ?? '');
      description = `Karta Service · Offre ${planTarget === 'mega_pro' ? 'Mega Pro' : 'Pro'} (${cadence === 'monthly' ? 'Mensuel' : 'Événement'})`;
      intentPayload = {
        planTarget,
        cadence: cadence === 'monthly' ? 'monthly' : 'event',
        promoCode: appliedCode,
      };
    } else if (kind === 'ticket_purchase') {
      const { eventId, categoryId, guestName, guestPhone } = req.body ?? {};
      const event = db.events.find((e) => e.id === eventId);
      if (!event || !event.publicSalesEnabled) {
        res.status(404).json({ error: 'Billetterie fermée ou introuvable.' });
        return;
      }
      const category = event.categories.find((c) => c.id === categoryId);
      if (!category) {
        res.status(400).json({ error: 'Catégorie de place invalide.' });
        return;
      }
      const totalSold = event.categories.reduce((acc, c) => acc + c.sold, 0);
      if (category.sold >= category.quota || totalSold >= event.maxCapacity) {
        res.status(409).json({ error: 'Stock épuisé pour cette catégorie.' });
        return;
      }
      if (typeof guestName !== 'string' || guestName.trim().length < 2) {
        res.status(400).json({ error: 'Nom complet requis.' });
        return;
      }
      amountXof = category.priceXof;
      customerName = guestName.trim().slice(0, 80);
      customerPhone = typeof guestPhone === 'string' ? guestPhone.trim().slice(0, 30) : '';
      description = `Billet ${category.name} · ${event.title}`;
      intentPayload = {
        eventId: event.id,
        categoryId: category.id,
        guestName: customerName,
        guestPhone: customerPhone,
      };
    } else if (kind === 'print_order') {
      if (!req.auth) {
        res.status(401).json({ error: 'Authentification requise.' });
        return;
      }
      const {
        projectId,
        projectTitle,
        formatLabel,
        paper,
        finish,
        quantity,
        isTestPrint,
        deliveryMode,
        deliveryAddress,
        printShopId,
      } = req.body ?? {};
      const safePaper: PaperType =
        paper === 'couche_brillant' || paper === 'texture' || paper === 'carton_epais'
          ? paper
          : 'couche_mat';
      const safeFinish: FinishType =
        finish === 'pelliculage' || finish === 'dorure' || finish === 'coins_arrondis'
          ? finish
          : 'standard';
      const safeDelivery = deliveryMode === 'livraison' ? 'livraison' : 'retrait';
      const safeTest = Boolean(isTestPrint);
      const safeQty = safeTest ? 5 : Math.max(10, Math.min(10000, Number(quantity) || 100));
      amountXof = calculatePrintOrderTotalXof(safeQty, safeTest, safePaper, safeFinish, safeDelivery);

      const user = db.users.find((u) => u.id === req.auth!.uid);
      userId = req.auth.uid;
      userName = req.auth.name;
      customerName = req.auth.name;
      if (user?.contact.includes('@')) customerEmail = user.contact;
      else customerPhone = user?.contact ?? '';
      description = `Impression Karta Service · ${safeQty}× ${String(formatLabel ?? 'A5').slice(0, 40)}`;
      intentPayload = {
        projectId: String(projectId ?? 'custom'),
        projectTitle: String(projectTitle ?? 'Création Karta').slice(0, 120),
        formatLabel: String(formatLabel ?? 'A5').slice(0, 60),
        paper: safePaper,
        finish: safeFinish,
        quantity: safeQty,
        isTestPrint: safeTest,
        deliveryMode: safeDelivery,
        deliveryAddress:
          typeof deliveryAddress === 'string' ? deliveryAddress.slice(0, 200) : undefined,
        printShopId: String(printShopId ?? db.printShops[0]?.id ?? ''),
      };
    } else {
      res.status(400).json({ error: 'Type de paiement FedaPay invalide.' });
      return;
    }

    if (amountXof < 100) {
      res.status(400).json({ error: 'Montant minimum requis pour FedaPay : 100 FCFA.' });
      return;
    }

    const nameParts = customerName.trim().split(/\s+/);
    const firstname = nameParts[0] || 'Client';
    const lastname = nameParts.slice(1).join(' ') || 'Karta';
    const cleanPhone = customerPhone.replace(/[^0-9+]/g, '');
    const callbackBase = resolvePublicBaseUrl(req);
    const callbackUrl = `${callbackBase}/?fedapay_return=1`;

    try {
      const createResp = await fetch(`${fp.baseUrl}/transactions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${fp.secretKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: description.slice(0, 200),
          amount: Math.round(amountXof),
          currency: { iso: 'XOF' },
          callback_url: callbackUrl,
          customer: {
            firstname,
            lastname,
            email: customerEmail,
            ...(cleanPhone.length >= 6
              ? { phone_number: { number: cleanPhone, country: 'ne' } }
              : {}),
          },
        }),
      });
      const createData = await createResp.json().catch(() => ({}));
      const txObj = extractFedaPayTx(createData);
      const txId = txObj?.id ? String(txObj.id) : '';
      if (!createResp.ok || !txId) {
        res.status(502).json({
          error:
            (createData as { message?: string })?.message ??
            'Impossible d’initialiser la transaction FedaPay.',
        });
        return;
      }

      const tokenResp = await fetch(`${fp.baseUrl}/transactions/${encodeURIComponent(txId)}/token`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${fp.secretKey}`,
          'Content-Type': 'application/json',
        },
      });
      const tokenData = (await tokenResp.json().catch(() => ({}))) as {
        url?: string;
        token?: string;
        message?: string;
      };
      if (!tokenResp.ok || !tokenData.url) {
        res.status(502).json({
          error: tokenData.message ?? 'Impossible de générer le lien de paiement FedaPay.',
        });
        return;
      }

      db.pendingFedaPay[txId] = {
        transactionId: txId,
        reference: String(txObj?.reference ?? `FP-${txId}`),
        kind,
        amountXof: Math.round(amountXof),
        userId,
        userName,
        status: 'pending',
        payload: intentPayload,
        createdAt: new Date().toISOString(),
      };
      saveDb(db);

      res.status(201).json({
        transactionId: txId,
        checkoutUrl: tokenData.url,
        amountXof: Math.round(amountXof),
        env: fp.env,
      });
    } catch {
      res.status(502).json({ error: 'Erreur réseau lors de la connexion à FedaPay.' });
    }
  });

  app.post('/api/fedapay/verify', async (req: Request, res: Response) => {
    const rawId = String(req.body?.transactionId ?? '').trim();
    if (!/^[0-9]{1,20}$/.test(rawId)) {
      res.status(400).json({ error: 'Identifiant de transaction FedaPay invalide.' });
      return;
    }
    const intent = db.pendingFedaPay[rawId];
    if (!intent) {
      res.status(404).json({ error: 'Transaction FedaPay introuvable.' });
      return;
    }

    if (intent.fulfilledAt) {
      const fulfilled = fulfillFedaPayIntent(intent);
      res.json({
        status: 'approved',
        alreadyFulfilled: true,
        kind: intent.kind,
        ...fulfilled,
      });
      return;
    }

    const fp = getFedaPayConfig();
    if (!fp.configured) {
      res.status(503).json({ error: 'FEDAPAY_SECRET_KEY non configurée.' });
      return;
    }

    try {
      const txResp = await fetch(`${fp.baseUrl}/transactions/${encodeURIComponent(rawId)}`, {
        headers: {
          Authorization: `Bearer ${fp.secretKey}`,
        },
      });
      const txData = await txResp.json().catch(() => ({}));
      const txObj = extractFedaPayTx(txData);
      if (!txResp.ok || !txObj) {
        res.status(502).json({ error: 'Impossible de vérifier la transaction auprès de FedaPay.' });
        return;
      }

      const remoteStatus = String(txObj.status ?? 'pending').toLowerCase();
      const remoteAmount = Number(txObj.amount ?? 0);

      if (remoteStatus === 'approved' && remoteAmount >= intent.amountXof) {
        const fulfilled = fulfillFedaPayIntent(intent);
        res.json({
          status: 'approved',
          kind: intent.kind,
          ...fulfilled,
        });
        return;
      }

      if (remoteStatus === 'canceled' || remoteStatus === 'declined') {
        intent.status = remoteStatus;
        saveDb(db);
      }

      res.json({
        status: remoteStatus,
        kind: intent.kind,
      });
    } catch {
      res.status(502).json({ error: 'Erreur de vérification auprès de FedaPay.' });
    }
  });

  app.post('/api/fedapay/webhook', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const entity = (body.entity ?? body.data ?? body.transaction ?? body) as Record<string, unknown>;
    const rawId = entity?.id ? String(entity.id).trim() : '';
    if (!/^[0-9]{1,20}$/.test(rawId) || !db.pendingFedaPay[rawId]) {
      res.status(200).json({ received: true });
      return;
    }
    const intent = db.pendingFedaPay[rawId];
    if (intent.fulfilledAt) {
      res.status(200).json({ received: true, alreadyFulfilled: true });
      return;
    }
    const fp = getFedaPayConfig();
    if (!fp.configured) {
      res.status(200).json({ received: true });
      return;
    }
    try {
      const txResp = await fetch(`${fp.baseUrl}/transactions/${encodeURIComponent(rawId)}`, {
        headers: { Authorization: `Bearer ${fp.secretKey}` },
      });
      const txData = await txResp.json().catch(() => ({}));
      const txObj = extractFedaPayTx(txData);
      if (
        txResp.ok &&
        txObj &&
        String(txObj.status ?? '').toLowerCase() === 'approved' &&
        Number(txObj.amount ?? 0) >= intent.amountXof
      ) {
        fulfillFedaPayIntent(intent);
      }
    } catch {
      // ignore transient errors; client verification or retry handles it
    }
    res.status(200).json({ received: true });
  });

  // Checkout & Plan Upgrade (Mobile Money / Card / Free Test Mode)
  app.post('/api/payments/checkout', requireAuth, (req: AuthedRequest, res: Response) => {
    const { planTarget, cadence, provider, phoneOrLast4, promoCode, freeTest } = req.body ?? {};
    if (planTarget !== 'pro' && planTarget !== 'mega_pro') {
      res.status(400).json({ error: 'Offre invalide.' });
      return;
    }
    let baseAmount = freeTest
      ? 0
      : planTarget === 'pro'
        ? cadence === 'monthly'
          ? db.pricing.proMonthlyXof
          : db.pricing.proEventXof
        : cadence === 'monthly'
          ? db.pricing.megaProMonthlyXof
          : db.pricing.megaProEventXof;

    let appliedPromo: PromoCode | undefined;
    if (!freeTest && typeof promoCode === 'string' && promoCode.trim()) {
      appliedPromo = db.promoCodes.find(
        (p) => p.active && p.code.toUpperCase() === promoCode.trim().toUpperCase()
      );
      if (appliedPromo) {
        baseAmount = Math.round(baseAmount * (1 - appliedPromo.discountPct / 100));
        appliedPromo.uses += 1;
      }
    }

    const user = db.users.find((u) => u.id === req.auth!.uid);
    if (user) {
      user.plan = planTarget as PlanTier;
      if (user.role === 'gratuit' || user.role === 'pro' || user.role === 'mega_pro') {
        user.role = planTarget;
      }
    }

    const payment: PaymentRecord = {
      id: `pay_${crypto.randomBytes(5).toString('hex')}`,
      invoiceNumber: `FAC-2026-${String(db.payments.length + 1).padStart(4, '0')}`,
      userId: req.auth!.uid,
      userName: req.auth!.name,
      kind:
        planTarget === 'mega_pro'
          ? 'plan_mega_pro'
          : cadence === 'monthly'
            ? 'plan_pro_sub'
            : 'plan_pro_event',
      label: freeTest
        ? `Activation ${planTarget === 'mega_pro' ? 'Mega Pro' : 'Pro'} (Test gratuit 0 FCFA)`
        : `Activation ${planTarget === 'mega_pro' ? 'Mega Pro' : 'Pro'} (${cadence === 'monthly' ? 'Abonnement mensuel' : 'Paiement unique'})`,
      amountXof: baseAmount,
      provider: (provider as PaymentProvider) || 'orange_money',
      phoneOrLast4: String(phoneOrLast4 ?? 'Accès Test').slice(0, 24),
      status: 'confirmed',
      promoCode: appliedPromo?.code,
      createdAt: new Date().toISOString(),
    };
    db.payments.unshift(payment);
    saveDb(db);
    res.status(201).json({
      payment,
      user: user ? sanitizeUser(user) : null,
    });
  });

  app.get('/api/payments/my', requireAuth, (req: AuthedRequest, res: Response) => {
    const payments = db.payments.filter(
      (p) => p.userId === req.auth!.uid || req.auth!.role === 'admin'
    );
    res.json({ payments });
  });

  // Print Orders & Partner Print Shop Portal
  app.get('/api/orders', requireAuth, (req: AuthedRequest, res: Response) => {
    const orders =
      req.auth!.role === 'admin' || req.auth!.role === 'imprimerie'
        ? db.printOrders
        : db.printOrders.filter((o) => o.userId === req.auth!.uid);
    res.json({ orders });
  });

  app.post('/api/orders', requireAuth, (req: AuthedRequest, res: Response) => {
    const {
      projectId,
      projectTitle,
      formatLabel,
      paper,
      finish,
      quantity,
      isTestPrint,
      deliveryMode,
      deliveryAddress,
      paymentMethod,
      printShopId,
    } = req.body ?? {};

    if (paymentMethod === 'fedapay') {
      res.status(400).json({ error: 'Utilisez /api/fedapay/create-transaction pour payer par FedaPay.' });
      return;
    }

    const safePaper: PaperType =
      paper === 'couche_brillant' || paper === 'texture' || paper === 'carton_epais'
        ? paper
        : 'couche_mat';
    const safeFinish: FinishType =
      finish === 'pelliculage' || finish === 'dorure' || finish === 'coins_arrondis'
        ? finish
        : 'standard';
    const safeDelivery = deliveryMode === 'livraison' ? 'livraison' : 'retrait';
    const safeTest = Boolean(isTestPrint);
    const safeQty = safeTest ? 5 : Math.max(10, Math.min(10000, Number(quantity) || 100));

    const shop = db.printShops.find((s) => s.id === printShopId) ?? db.printShops[0];
    const amount = calculatePrintOrderTotalXof(safeQty, safeTest, safePaper, safeFinish, safeDelivery);
    const commission = Math.round((amount * shop.commissionPct) / 100);
    const now = new Date().toISOString();

    const order: PrintOrder = {
      id: `ord_${crypto.randomBytes(5).toString('hex')}`,
      userId: req.auth!.uid,
      projectId: String(projectId ?? 'custom'),
      projectTitle: String(projectTitle ?? 'Création Karta').slice(0, 120),
      formatLabel: String(formatLabel ?? 'A5'),
      paper: safePaper,
      finish: safeFinish,
      quantity: safeQty,
      isTestPrint: safeTest,
      deliveryMode: safeDelivery,
      deliveryAddress:
        typeof deliveryAddress === 'string' ? deliveryAddress.slice(0, 200) : undefined,
      paymentMethod: paymentMethod ?? 'orange_money',
      paymentStatus: paymentMethod === 'livraison' ? 'pending_cod' : 'paid',
      totalXof: amount,
      platformCommissionXof: commission,
      printShopId: shop.id,
      printShopName: shop.name,
      status: 'recue',
      createdAt: now,
      updatedAt: now,
    };
    db.printOrders.unshift(order);

    if (order.paymentStatus === 'paid') {
      db.payments.unshift({
        id: `pay_${crypto.randomBytes(5).toString('hex')}`,
        invoiceNumber: `FAC-2026-${String(db.payments.length + 1).padStart(4, '0')}`,
        userId: req.auth!.uid,
        userName: req.auth!.name,
        kind: 'print_order',
        label: `Impression ${order.quantity}× ${order.formatLabel} (${shop.name})`,
        amountXof: amount,
        provider: (paymentMethod as PaymentProvider) || 'orange_money',
        phoneOrLast4: 'Mobile Money',
        status: 'confirmed',
        createdAt: now,
      });
    }
    saveDb(db);
    res.status(201).json({ order });
  });

  app.patch('/api/orders/:id/status', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.auth!.role !== 'imprimerie' && req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Réservé aux imprimeries partenaires ou administrateurs.' });
      return;
    }
    const order = db.printOrders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    const allowed: PrintOrderStatus[] = [
      'recue',
      'en_impression',
      'prete',
      'livree',
      'a_retirer',
    ];
    if (!allowed.includes(req.body?.status)) {
      res.status(400).json({ error: 'Statut invalide.' });
      return;
    }
    order.status = req.body.status;
    order.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ order });
  });

  app.post('/api/orders/:id/rate', requireAuth, (req: AuthedRequest, res: Response) => {
    const order = db.printOrders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    if (order.userId !== req.auth!.uid && req.auth!.role !== 'admin') {
      res.status(403).json({ error: 'Accès refusé.' });
      return;
    }
    const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 5)));
    order.rating = rating;
    order.ratingComment =
      typeof req.body?.comment === 'string' ? req.body.comment.slice(0, 240) : undefined;
    const shop = db.printShops.find((s) => s.id === order.printShopId);
    if (shop) {
      const totalScore = shop.ratingAvg * shop.ratingCount + rating;
      shop.ratingCount += 1;
      shop.ratingAvg = Number((totalScore / shop.ratingCount).toFixed(1));
    }
    saveDb(db);
    res.json({ order, shop });
  });

  // Public Support / Contact submission
  app.post('/api/support', (req: Request, res: Response) => {
    const { name, contact, subject, message } = req.body ?? {};
    if (typeof name !== 'string' || typeof message !== 'string' || message.trim().length < 5) {
      res.status(400).json({ error: 'Nom et message détaillé requis.' });
      return;
    }
    const item: SupportMessage = {
      id: `sup_${crypto.randomBytes(5).toString('hex')}`,
      name: name.trim().slice(0, 80),
      contact: String(contact ?? '').trim().slice(0, 80),
      subject: String(subject ?? 'Demande d’assistance').trim().slice(0, 100),
      message: message.trim().slice(0, 1000),
      status: 'nouveau',
      createdAt: new Date().toISOString(),
    };
    db.supportMessages.unshift(item);
    saveDb(db);
    res.status(201).json({ supportMessage: item });
  });

  // Back-Office Administration (Protected)
  app.get('/api/admin/overview', requireAdmin, (_req: AuthedRequest, res: Response) => {
    res.json({
      stats: {
        usersCount: db.users.length,
        projectsCount: db.projects.length,
        eventsCount: db.events.length,
        ticketsCount: db.tickets.length,
        ordersCount: db.printOrders.length,
        revenueXof: db.payments
          .filter((p) => p.status === 'confirmed')
          .reduce((acc, p) => acc + p.amountXof, 0),
        conversionsPaidCount: db.users.filter((u) => u.plan !== 'gratuit').length,
      },
      users: db.users.map(sanitizeUser),
      templates: db.templates,
      pricing: db.pricing,
      promoCodes: db.promoCodes,
      payments: db.payments,
      printOrders: db.printOrders,
      printShops: db.printShops,
      events: db.events,
      tickets: db.tickets.slice(0, 100),
      scanLogs: db.scanLogs.slice(0, 100),
      auditLogs: db.auditLogs.slice(0, 100),
      supportMessages: db.supportMessages,
    });
  });

  app.patch('/api/admin/pricing', requireAdmin, (req: AuthedRequest, res: Response) => {
    const p = req.body ?? {};
    db.pricing = {
      proEventXof: Math.max(500, Number(p.proEventXof) || db.pricing.proEventXof),
      proMonthlyXof: Math.max(1000, Number(p.proMonthlyXof) || db.pricing.proMonthlyXof),
      megaProEventXof: Math.max(1000, Number(p.megaProEventXof) || db.pricing.megaProEventXof),
      megaProMonthlyXof: Math.max(2000, Number(p.megaProMonthlyXof) || db.pricing.megaProMonthlyXof),
      ticketCommissionPct: Math.max(0, Math.min(30, Number(p.ticketCommissionPct) ?? db.pricing.ticketCommissionPct)),
      printCommissionPct: Math.max(0, Math.min(35, Number(p.printCommissionPct) ?? db.pricing.printCommissionPct)),
    };
    addAudit(req.auth!.name, 'Modification tarifs', `Pro ${db.pricing.proEventXof} · Mega Pro ${db.pricing.megaProEventXof}`);
    saveDb(db);
    res.json({ pricing: db.pricing });
  });

  app.post('/api/admin/promos', requireAdmin, (req: AuthedRequest, res: Response) => {
    const { code, discountPct } = req.body ?? {};
    if (typeof code !== 'string' || code.trim().length < 3) {
      res.status(400).json({ error: 'Code promo invalide.' });
      return;
    }
    const cleanCode = code.trim().toUpperCase().slice(0, 20);
    const promo: PromoCode = {
      code: cleanCode,
      discountPct: Math.max(5, Math.min(80, Number(discountPct) || 10)),
      active: true,
      uses: 0,
    };
    db.promoCodes = [promo, ...db.promoCodes.filter((x) => x.code !== cleanCode)];
    addAudit(req.auth!.name, 'Création code promo', `${cleanCode} (-${promo.discountPct}%)`);
    saveDb(db);
    res.status(201).json({ promoCodes: db.promoCodes });
  });

  app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'Utilisateur introuvable.' });
      return;
    }
    if (typeof req.body?.blocked === 'boolean') user.blocked = req.body.blocked;
    if (req.body?.plan === 'gratuit' || req.body?.plan === 'pro' || req.body?.plan === 'mega_pro') {
      user.plan = req.body.plan;
      if (user.role !== 'imprimerie') user.role = req.body.plan;
    }
    addAudit(req.auth!.name, 'Mise à jour utilisateur', `${user.name}: offre=${user.plan}, bloqué=${user.blocked}`);
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  app.patch('/api/admin/templates/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const tpl = db.templates.find((t) => t.id === req.params.id);
    if (!tpl) {
      res.status(404).json({ error: 'Modèle introuvable.' });
      return;
    }
    if (typeof req.body?.published === 'boolean') tpl.published = req.body.published;
    if (req.body?.tier === 'gratuit' || req.body?.tier === 'premium') tpl.tier = req.body.tier;
    addAudit(req.auth!.name, 'Modification modèle', `${tpl.title}: publié=${tpl.published}, offre=${tpl.tier}`);
    saveDb(db);
    res.json({ template: tpl });
  });

  app.post('/api/admin/payments/:id/refund', requireAdmin, (req: AuthedRequest, res: Response) => {
    const payment = db.payments.find((p) => p.id === req.params.id);
    if (!payment) {
      res.status(404).json({ error: 'Transaction introuvable.' });
      return;
    }
    payment.status = 'refunded';
    addAudit(req.auth!.name, 'Remboursement', `Facture ${payment.invoiceNumber} (${payment.amountXof} FCFA)`);
    saveDb(db);
    res.json({ payment });
  });

  app.post('/api/admin/tickets/:id/cancel', requireAdmin, (req: AuthedRequest, res: Response) => {
    const ticket = db.tickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket introuvable.' });
      return;
    }
    ticket.status = 'cancelled';
    addAudit(req.auth!.name, 'Annulation ticket frauduleux', `Ticket ${ticket.serial}`);
    saveDb(db);
    res.json({ ticket });
  });

  app.post('/api/admin/print-shops', requireAdmin, (req: AuthedRequest, res: Response) => {
    const { name, city, phone, turnaroundHours, commissionPct } = req.body ?? {};
    if (typeof name !== 'string' || typeof city !== 'string') {
      res.status(400).json({ error: 'Nom et ville requis.' });
      return;
    }
    const shop: PrintShop = {
      id: `shop_${crypto.randomBytes(4).toString('hex')}`,
      name: name.trim().slice(0, 80),
      city: city.trim().slice(0, 80),
      phone: String(phone ?? '').slice(0, 30),
      turnaroundHours: Math.max(6, Number(turnaroundHours) || 24),
      commissionPct: Math.max(0, Math.min(35, Number(commissionPct) || 12)),
      ratingAvg: 5.0,
      ratingCount: 1,
      active: true,
    };
    db.printShops.push(shop);
    addAudit(req.auth!.name, 'Ajout imprimerie partenaire', `${shop.name} (${shop.city})`);
    saveDb(db);
    res.status(201).json({ shop });
  });

  app.patch('/api/admin/support/:id', requireAdmin, (req: AuthedRequest, res: Response) => {
    const msg = db.supportMessages.find((m) => m.id === req.params.id);
    if (!msg) {
      res.status(404).json({ error: 'Message introuvable.' });
      return;
    }
    msg.status = 'traite';
    msg.reply = typeof req.body?.reply === 'string' ? req.body.reply.slice(0, 500) : 'Traité par le support.';
    saveDb(db);
    res.json({ supportMessage: msg });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  // Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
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
    console.log(`Karta Service server listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
