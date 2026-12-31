interface VercelReq {
  method?: string;
  body?: Record<string, unknown> | string;
  headers?: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: Record<string, unknown>) => void };
}

const PLAN_PRICES_EUR: Record<string, { label: string; eur: number }> = {
  pro_evenement: { label: 'Pass Karta Studio · 1 Événement', eur: 4.9 },
  pro_mensuel: { label: 'Abonnement Karta Studio · Mensuel', eur: 9.9 },
  pro_annuel: { label: 'Abonnement Karta Studio · Annuel', eur: 79 },
};

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{3,128}$/;

function eurToXof(eurAmount: number): number {
  const raw = eurAmount * 655.96;
  return Math.round(raw / 50) * 50 || Math.round(raw);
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

function getHeader(req: VercelReq, name: string): string {
  const raw = req.headers?.[name.toLowerCase()];
  if (Array.isArray(raw)) return raw[0] ?? '';
  return raw ?? '';
}

function resolveSafeBaseUrl(req: VercelReq): string {
  const envUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (envUrl.startsWith('https://') || envUrl.startsWith('http://')) {
    return envUrl;
  }
  const proto = getHeader(req, 'x-forwarded-proto') || 'https';
  const host = getHeader(req, 'x-forwarded-host') || getHeader(req, 'host') || 'localhost:3000';
  return `${proto}://${host}`;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Méthode non autorisée.' });
    return;
  }

  const { key: fedapayKey, apiBase, env } = resolveFedapayConfig();
  if (!fedapayKey) {
    res.status(503).json({
      error: 'Le paiement sécurisé n’est pas encore disponible.',
    });
    return;
  }

  let body: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      body = {};
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body;
  }

  const { planKind, uid, email, firstName } = body;
  if (typeof planKind !== 'string' || !(planKind in PLAN_PRICES_EUR)) {
    res.status(400).json({ error: 'Offre invalide.' });
    return;
  }
  if (typeof uid !== 'string' || !SAFE_ID_RE.test(uid)) {
    res.status(401).json({ error: 'Utilisateur non authentifié.' });
    return;
  }

  const meta = PLAN_PRICES_EUR[planKind];
  const amountXof = eurToXof(meta.eur);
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
          firstname:
            typeof firstName === 'string' && firstName.trim()
              ? firstName.trim().slice(0, 60)
              : 'Client',
          email:
            typeof email === 'string' && email.includes('@')
              ? email.trim().slice(0, 160)
              : 'client@karta.app',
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

    res.status(200).json({ transactionId: String(txId), url: tokenData.url });
  } catch (err) {
    console.error(`FedaPay checkout exception (${env}):`, err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'Erreur de communication avec le service de paiement.' });
  }
}
