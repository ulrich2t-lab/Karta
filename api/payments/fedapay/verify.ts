interface VercelReq {
  method?: string;
  body?: Record<string, unknown> | string;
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

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Méthode non autorisée.' });
    return;
  }

  const { key: fedapayKey, apiBase } = resolveFedapayConfig();
  if (!fedapayKey) {
    res.status(503).json({ error: 'Le paiement sécurisé n’est pas disponible.' });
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

  const { transactionId, planKind } = body;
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

    const resolvedKind =
      tx.custom_metadata?.planKind || (typeof planKind === 'string' ? planKind : 'pro_mensuel');
    const meta = PLAN_PRICES_EUR[resolvedKind];
    res.status(200).json({
      verified: true,
      provider: 'mobile_money',
      reference: `FP-${idStr}`,
      uid: tx.custom_metadata?.uid || '',
      planKind: resolvedKind,
      label: meta?.label || 'Karta Studio Pro',
      currency: 'XOF',
      amount: Number(tx.amount || eurToXof(meta?.eur || 9.9)),
    });
  } catch {
    res.status(502).json({ error: 'Vérification du paiement impossible.' });
  }
}
