interface VercelRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => { json: (body: Record<string, unknown>) => void };
}

function resolveFedapayConfig(): { key: string; env: 'live' | 'sandbox' } {
  const key = (process.env.FEDAPAY_SECRET_KEY ?? '').trim();
  const rawEnv = (process.env.FEDAPAY_ENV ?? '').trim().toLowerCase();
  const env: 'live' | 'sandbox' = key.startsWith('sk_live_')
    ? 'live'
    : key.startsWith('sk_sandbox_')
      ? 'sandbox'
      : rawEnv === 'live'
        ? 'live'
        : 'sandbox';
  return { key, env };
}

export default function handler(_req: unknown, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const fp = resolveFedapayConfig();
  res.status(200).json({
    fedapayConfigured: fp.key.length > 10,
    fedapayEnv: fp.env,
  });
}
