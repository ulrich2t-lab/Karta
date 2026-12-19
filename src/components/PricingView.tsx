import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Smartphone, Sparkles, X } from 'lucide-react';
import type {
  CurrencyCode,
  PaymentReceipt,
  PricingConfig,
  UiLanguage,
  UserProfile,
} from '../types/karta.ts';
import { OFFER_COMPARISON, convertFromEur, formatMoney } from '../data/offers.ts';

interface FedaPayStatus {
  fedapayConfigured: boolean;
  fedapayEnv: 'sandbox' | 'live';
}

interface PricingViewProps {
  lang: UiLanguage;
  currency: CurrencyCode;
  pricing: PricingConfig;
  user: UserProfile | null;
  onRequireAuth: (reason: string) => boolean;
  onPaymentCompleted: (receipt: PaymentReceipt, updatedUser: UserProfile) => void;
}

export const PricingView: React.FC<PricingViewProps> = ({
  lang,
  currency,
  pricing,
  user,
  onRequireAuth,
}) => {
  const comp = OFFER_COMPARISON[lang];
  const [selectedPlan, setSelectedPlan] = useState<
    'pro_evenement' | 'pro_mensuel' | 'pro_annuel' | null
  >(null);
  const [fedapay, setFedapay] = useState<FedaPayStatus>({
    fedapayConfigured: false,
    fedapayEnv: 'sandbox',
  });
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/payments/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: FedaPayStatus | null) => {
        if (!active || !data) return;
        setFedapay(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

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
    if (!onRequireAuth('Créez votre compte pour payer avec FedaPay et activer Karta Studio Pro.'))
      return;
    setError(null);
    setSelectedPlan(kind);
  };

  const handlePayWithFedaPay = async () => {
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
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url || !data.url.startsWith('https://')) {
        throw new Error(data.error || 'Impossible d’ouvrir le paiement FedaPay.');
      }
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de communication avec FedaPay.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="text-center space-y-2">
        <div className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
          Tarification transparente · {currency}
        </div>
        <h1 className="font-serif text-3xl font-bold text-[#0F0E12] sm:text-4xl">
          Commencez gratuitement, passez à Karta Studio quand vous êtes prêt
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-stone-600">
          Paiement en ligne sécurisé uniquement via <strong>FedaPay</strong> (Mobile Money & cartes Visa/Mastercard). Connexion internet requise.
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

          <button
            type="button"
            onClick={() => openCheckout('pro_mensuel')}
            className="mt-6 min-h-[48px] w-full rounded-lg bg-[#D9A441] px-4 text-sm font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
          >
            {user?.plan === 'pro'
              ? 'Pro déjà actif — Prolonger avec FedaPay'
              : 'Payer avec FedaPay'}
          </button>
        </div>
      </div>

      {/* FedaPay Checkout Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#0F0E12]">
                  Paiement sécurisé FedaPay
                </h3>
                <p className="text-xs text-stone-500">{planMeta[selectedPlan].label}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded p-1.5 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl bg-stone-50 px-4 py-4 text-center">
                <div className="text-xs text-stone-500">Montant facturé via FedaPay (XOF)</div>
                <div className="mt-1 font-serif text-3xl font-bold text-[#0F0E12] tabular-nums">
                  {formatMoney(planMeta[selectedPlan].amountXof, 'XOF', lang)}
                </div>
                {currency !== 'XOF' && (
                  <div className="mt-0.5 text-xs text-stone-500 tabular-nums">
                    Soit environ {formatMoney(planMeta[selectedPlan].amount, currency, lang)}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-[#0F0E12] bg-[#0F0E12] px-4 py-3 text-[#F2CE7A]">
                <Smartphone className="h-5 w-5 shrink-0" />
                <div className="text-xs">
                  <div className="font-bold">FedaPay · Mobile Money & Cartes bancaires</div>
                  <div className="text-[11px] text-stone-300">
                    {fedapay.fedapayConfigured
                      ? `Passerelle active (${fedapay.fedapayEnv})`
                      : 'En attente de votre clé FEDAPAY_SECRET_KEY'}
                  </div>
                </div>
                {fedapay.fedapayConfigured && (
                  <CheckCircle2 className="ml-auto h-4 w-4 shrink-0 text-emerald-400" />
                )}
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <button
                type="button"
                disabled={processing || !fedapay.fedapayConfigured}
                onClick={() => void handlePayWithFedaPay()}
                className="min-h-[48px] w-full rounded-lg bg-[#D9A441] text-sm font-bold text-[#0F0E12] transition hover:bg-[#E7B75A] disabled:opacity-50"
              >
                {processing
                  ? 'Redirection vers FedaPay...'
                  : fedapay.fedapayConfigured
                    ? 'Payer maintenant avec FedaPay'
                    : 'Ajoutez FEDAPAY_SECRET_KEY dans Secrets'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
