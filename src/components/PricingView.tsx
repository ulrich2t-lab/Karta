import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, CreditCard, Lock, Smartphone, Sparkles, X } from 'lucide-react';
import type {
  CurrencyCode,
  PaymentReceipt,
  PricingConfig,
  UiLanguage,
  UserProfile,
} from '../types/karta.ts';
import { OFFER_COMPARISON, convertFromEur, formatMoney } from '../data/offers.ts';
import { ADMIN_EMAIL } from '../utils/firebase.ts';

interface PaymentStatus {
  fedapayConfigured: boolean;
  fedapayEnv: 'sandbox' | 'live';
}

interface PricingViewProps {
  lang: UiLanguage;
  currency: CurrencyCode;
  pricing: PricingConfig;
  user: UserProfile | null;
  notice?: string | null;
  onRequireAuth: (reason: string) => boolean;
  onPaymentCompleted: (receipt: PaymentReceipt, updatedUser: UserProfile) => void;
}

export const PricingView: React.FC<PricingViewProps> = ({
  lang,
  currency,
  pricing,
  user,
  notice,
  onRequireAuth,
}) => {
  const comp = OFFER_COMPARISON[lang];
  const [selectedPlan, setSelectedPlan] = useState<
    'pro_evenement' | 'pro_mensuel' | 'pro_annuel' | null
  >(null);
  const [configState, setConfigState] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paymentReady = configState === 'ready';
  const isAdminUser = Boolean(
    user?.email && user.email.trim().toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );

  const checkPaymentConfig = React.useCallback(async () => {
    try {
      const r = await fetch('/api/payments/config', { cache: 'no-store' });
      const text = await r.text();
      if (!r.ok) {
        setUnavailableReason(`Réponse serveur HTTP ${r.status} sur /api/payments/config.`);
        setConfigState('unavailable');
        return;
      }
      let data: PaymentStatus;
      try {
        data = JSON.parse(text) as PaymentStatus;
      } catch {
        setUnavailableReason('Réponse non-JSON sur /api/payments/config (vérifiez le routage Vercel).');
        setConfigState('unavailable');
        return;
      }
      if (!data.fedapayConfigured) {
        setUnavailableReason(
          'Clé FEDAPAY_SECRET_KEY absente ou trop courte sur ce domaine (ajoutez-la puis redéployez).'
        );
        setConfigState('unavailable');
        return;
      }
      setUnavailableReason(null);
      setConfigState('ready');
    } catch {
      setUnavailableReason('Serveur injoignable (/api/payments/config). Vérifiez votre connexion.');
      setConfigState('unavailable');
    }
  }, []);

  useEffect(() => {
    void checkPaymentConfig();
  }, [checkPaymentConfig]);

  useEffect(() => {
    if (selectedPlan && configState !== 'ready') {
      setConfigState('loading');
      void checkPaymentConfig();
    }
  }, [selectedPlan]); // eslint-disable-line react-hooks/exhaustive-deps

  const eventPrice = convertFromEur(pricing.proEventEur, currency);
  const monthlyPrice = convertFromEur(pricing.proMonthlyEur, currency);
  const annualPrice = convertFromEur(pricing.proAnnualEur, currency);
  const eventXof = convertFromEur(pricing.proEventEur, 'XOF');
  const monthlyXof = convertFromEur(pricing.proMonthlyEur, 'XOF');
  const annualXof = convertFromEur(pricing.proAnnualEur, 'XOF');

  const planMeta = {
    pro_evenement: {
      label: 'Pass Karta Studio · 1 Événement',
      amount: eventPrice,
      amountXof: eventXof,
    },
    pro_mensuel: {
      label: 'Abonnement Karta Studio · Mensuel',
      amount: monthlyPrice,
      amountXof: monthlyXof,
    },
    pro_annuel: {
      label: 'Abonnement Karta Studio · Annuel',
      amount: annualPrice,
      amountXof: annualXof,
    },
  };

  const openCheckout = (kind: 'pro_evenement' | 'pro_mensuel' | 'pro_annuel') => {
    if (!onRequireAuth('Créez votre compte pour procéder au paiement et activer Karta Studio Pro.'))
      return;
    setError(null);
    setSelectedPlan(kind);
  };

  const handleCheckout = async () => {
    if (!selectedPlan || !user) return;
    setError(null);
    setProcessing(true);
    try {
      const res = await fetch('/api/payments/fedapay/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planKind: selectedPlan,
          uid: user.uid,
          email: user.email,
          firstName: user.firstName,
        }),
      });
      const rawText = await res.text();
      let data: { url?: string; error?: string } = {};
      try {
        data = JSON.parse(rawText) as { url?: string; error?: string };
      } catch {
        throw new Error('Le service de paiement ne répond pas correctement pour le moment.');
      }
      if (!res.ok || !data.url || !data.url.startsWith('https://')) {
        throw new Error(data.error || 'Impossible d’ouvrir la page de paiement pour le moment.');
      }
      window.location.assign(data.url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erreur lors de la connexion au paiement sécurisé.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {notice && (
        <div className="mx-auto flex max-w-3xl items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-950">
          <Lock className="h-4 w-4 shrink-0 text-amber-700" />
          <span>{notice}</span>
        </div>
      )}
      <div className="text-center space-y-2">
        <div className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
          Tarification transparente · {currency}
        </div>
        <h1 className="font-serif text-3xl font-bold text-[#0F0E12] sm:text-4xl">
          Commencez gratuitement, passez à Karta Studio quand vous êtes prêt
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-stone-600">
          Paiement en ligne sécurisé par <strong>Mobile Money</strong> (MTN, Moov, Orange, Wave selon pays) ou <strong>cartes bancaires</strong> (Visa, Mastercard).
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Standard Free */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Standard
            </div>
            <div className="font-serif text-4xl font-bold text-[#0F0E12] tabular-nums">
              {formatMoney(0, currency, lang)}
            </div>
            <ul className="space-y-2.5 text-sm text-stone-700">
              {comp.standardFeatures.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-stone-100 pt-3 text-xs text-stone-500 space-y-1">
              {comp.standardLimits.map((l) => (
                <div key={l}>• {l}</div>
              ))}
            </div>
          </div>
        </div>

        {/* Pro Black & Gold */}
        <div className="flex flex-col justify-between rounded-2xl bg-[#0F0E12] bg-studio-stage p-6 text-[#FAF6EE] sm:p-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E6BE68]">
              <Sparkles className="h-3.5 w-3.5" />
              Karta Studio · Pro
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => openCheckout('pro_evenement')}
                className="rounded-xl border border-white/15 bg-white/5 p-3 text-left transition hover:border-[#D9A441]"
              >
                <div className="text-[11px] text-stone-400">1 Événement</div>
                <div className="mt-1 text-base font-bold text-[#F2CE7A] tabular-nums">
                  {formatMoney(eventPrice, currency, lang)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => openCheckout('pro_mensuel')}
                className="rounded-xl border border-[#D9A441] bg-[#D9A441]/15 p-3 text-left transition hover:bg-[#D9A441]/25"
              >
                <div className="text-[11px] text-[#F2CE7A]">Mensuel</div>
                <div className="mt-1 text-base font-bold text-white tabular-nums">
                  {formatMoney(monthlyPrice, currency, lang)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => openCheckout('pro_annuel')}
                className="rounded-xl border border-white/15 bg-white/5 p-3 text-left transition hover:border-[#D9A441]"
              >
                <div className="text-[11px] text-stone-400">Annuel</div>
                <div className="mt-1 text-base font-bold text-[#F2CE7A] tabular-nums">
                  {formatMoney(annualPrice, currency, lang)}
                </div>
              </button>
            </div>

            <ul className="space-y-2 text-sm text-stone-200">
              {comp.proFeatures.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E6BE68]" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={() => openCheckout('pro_mensuel')}
              className="min-h-[48px] w-full rounded-lg bg-[#D9A441] px-4 text-sm font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
            >
              {user?.plan === 'pro' ? 'Pro actif — Prolonger mon accès' : 'Passer à Pro — Payer'}
            </button>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-stone-400">
              <span className="inline-flex items-center gap-1">
                <Smartphone className="h-3.5 w-3.5 text-[#E6BE68]" />
                Mobile Money
              </span>
              <span className="inline-flex items-center gap-1">
                <CreditCard className="h-3.5 w-3.5 text-[#E6BE68]" />
                Visa · Mastercard
              </span>
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3 text-[#E6BE68]" />
                Sécurisé
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Secure Checkout Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#0F0E12]">
                  Paiement sécurisé
                </h3>
                <p className="text-xs text-stone-500">{planMeta[selectedPlan].label}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded p-1.5 hover:bg-stone-100"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl bg-stone-50 px-4 py-4 text-center">
                <div className="text-xs text-stone-500">Montant à régler (XOF)</div>
                <div className="mt-1 font-serif text-3xl font-bold text-[#0F0E12] tabular-nums">
                  {formatMoney(planMeta[selectedPlan].amountXof, 'XOF', lang)}
                </div>
                {currency !== 'XOF' && (
                  <div className="mt-0.5 text-xs text-stone-500 tabular-nums">
                    Soit environ {formatMoney(planMeta[selectedPlan].amount, currency, lang)}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-stone-700">
                  Moyens de paiement disponibles
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs">
                    <Smartphone className="h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <div className="font-bold text-[#0F0E12]">Mobile Money</div>
                      <div className="text-[10px] text-stone-500">MTN · Moov · Orange · Wave</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs">
                    <CreditCard className="h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <div className="font-bold text-[#0F0E12]">Cartes bancaires</div>
                      <div className="text-[10px] text-stone-500">Visa · Mastercard</div>
                    </div>
                  </div>
                </div>
              </div>

              {paymentReady && (
                <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Transaction chiffrée · activation automatique après paiement
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={processing || !paymentReady}
                onClick={() => void handleCheckout()}
                className="min-h-[48px] w-full rounded-lg bg-[#D9A441] text-sm font-bold text-[#0F0E12] transition hover:bg-[#E7B75A] disabled:opacity-50"
              >
                {processing
                  ? 'Ouverture du paiement...'
                  : configState === 'loading'
                    ? 'Vérification du paiement...'
                    : paymentReady
                      ? 'Payer maintenant'
                      : 'Paiement momentanément indisponible'}
              </button>
              {isAdminUser && configState === 'unavailable' && unavailableReason && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-950">
                  Diagnostic admin : {unavailableReason}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

