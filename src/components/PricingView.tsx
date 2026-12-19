import React, { useState } from 'react';
import { Check, CheckCircle2, CreditCard, Sparkles, X } from 'lucide-react';
import type {
  CurrencyCode,
  PaymentProvider,
  PaymentReceipt,
  PricingConfig,
  UiLanguage,
  UserProfile,
} from '../types/karta.ts';
import {
  OFFER_COMPARISON,
  PAYMENT_PROVIDERS,
  convertFromEur,
  formatMoney,
} from '../data/offers.ts';
import { processSimulatedPayment } from '../utils/paymentService.ts';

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
  onPaymentCompleted,
}) => {
  const comp = OFFER_COMPARISON[lang];
  const [selectedPlan, setSelectedPlan] = useState<'pro_evenement' | 'pro_mensuel' | 'pro_annuel' | null>(null);
  const [provider, setProvider] = useState<PaymentProvider>('card');
  const [accountRef, setAccountRef] = useState('');
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
  const [error, setError] = useState<string | null>(null);

  const eventPrice = convertFromEur(pricing.proEventEur, currency);
  const monthlyPrice = convertFromEur(pricing.proMonthlyEur, currency);
  const annualPrice = convertFromEur(pricing.proAnnualEur, currency);

  const planMeta = {
    pro_evenement: {
      label: 'Pass Karta Studio · 1 Événement',
      amount: eventPrice,
    },
    pro_mensuel: {
      label: 'Abonnement Karta Studio · Mensuel',
      amount: monthlyPrice,
    },
    pro_annuel: {
      label: 'Abonnement Karta Studio · Annuel',
      amount: annualPrice,
    },
  };

  const openCheckout = (kind: 'pro_evenement' | 'pro_mensuel' | 'pro_annuel') => {
    if (!onRequireAuth('Créez votre compte pour activer Karta Studio et sauvegarder vos reçus.')) return;
    setError(null);
    setReceipt(null);
    setSelectedPlan(kind);
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan || !user) return;
    setError(null);
    setProcessing(true);
    try {
      const meta = planMeta[selectedPlan];
      const res = await processSimulatedPayment({
        user,
        provider,
        accountRef: accountRef || 'TEST-OK',
        kind: selectedPlan,
        label: meta.label,
        amount: meta.amount,
        currency,
      });
      setReceipt(res.receipt);
      onPaymentCompleted(res.receipt, res.updatedUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de paiement.');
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
        <h1 className="font-serif text-3xl font-bold text-[#16204A] sm:text-4xl">
          Commencez gratuitement, passez à Karta Studio quand vous êtes prêt
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-stone-600">
          Aucune commande d’impression ni frais cachés : vous téléchargez vos fichiers HD et imprimez chez vous ou où vous voulez.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Standard Free */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Standard
            </div>
            <div className="font-serif text-4xl font-bold text-[#16204A] tabular-nums">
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
        <div className="flex flex-col justify-between rounded-2xl bg-[#16204A] bg-studio-stage p-6 text-[#FAF6EE] sm:p-8">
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
            className="mt-6 min-h-[48px] w-full rounded-lg bg-[#D9A441] px-4 text-sm font-bold text-[#16204A] hover:bg-[#E7B75A]"
          >
            {user?.plan === 'pro' ? 'Pro déjà actif — Prolonger' : 'Passer à Karta Studio Pro'}
          </button>
        </div>
      </div>

      {/* Simulated Global Payment Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B122C]/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#16204A]">
                  Paiement simulé sécurisé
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

            {receipt ? (
              <div className="mt-5 space-y-4 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <div className="font-serif text-xl font-bold">Karta Studio Pro activé !</div>
                <div className="rounded-lg bg-stone-50 p-3 text-left text-xs space-y-1 tabular-nums">
                  <div>Reçu : <span className="font-mono font-bold">{receipt.receiptNumber}</span></div>
                  <div>Montant : {formatMoney(receipt.amount, receipt.currency, lang)}</div>
                  <div>Moyen : {receipt.provider}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlan(null)}
                  className="min-h-[44px] w-full rounded-lg bg-[#16204A] text-sm font-bold text-[#F2CE7A]"
                >
                  Commencer à créer
                </button>
              </div>
            ) : (
              <form onSubmit={handlePay} className="mt-5 space-y-4">
                <div className="rounded-lg bg-stone-50 px-4 py-3 text-center">
                  <div className="text-xs text-stone-500">Total à régler (simulation)</div>
                  <div className="font-serif text-2xl font-bold text-[#16204A] tabular-nums">
                    {formatMoney(planMeta[selectedPlan].amount, currency, lang)}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_PROVIDERS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setProvider(p.id)}
                      className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-semibold ${
                        provider === p.id
                          ? 'border-[#16204A] bg-[#16204A] text-[#F2CE7A]'
                          : 'border-stone-200 bg-white text-stone-700'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {p.label[lang]}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  required
                  value={accountRef}
                  onChange={(e) => setAccountRef(e.target.value)}
                  placeholder={
                    PAYMENT_PROVIDERS.find((p) => p.id === provider)?.placeholder[lang] ||
                    'Référence'
                  }
                  className="min-h-[44px] w-full rounded-lg border border-stone-300 px-3 text-sm"
                />

                {error && <div className="text-xs text-rose-700">{error}</div>}

                <button
                  type="submit"
                  disabled={processing}
                  className="min-h-[46px] w-full rounded-lg bg-[#D9A441] text-sm font-bold text-[#16204A] hover:bg-[#E7B75A] disabled:opacity-60"
                >
                  {processing ? 'Validation...' : 'Confirmer le paiement (démo)'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
