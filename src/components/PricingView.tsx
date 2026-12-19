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
        <div className="text-xs font-bold uppercase tracking-[0.18em] text-[#8C6F38]">
          Tarification transparente · {currency}
        </div>
        <h1 className="font-serif text-3xl font-bold text-[#2B2E34] sm:text-4xl">
          Commencez gratuitement, passez à Karta Studio quand vous êtes prêt
        </h1>
        <p className="mx-auto max-w-2xl text-sm text-[#5C616A]">
          Aucune commande d’impression ni frais cachés : vous téléchargez vos fichiers HD et imprimez chez vous ou où vous voulez.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Standard Free */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#DDD6C8] bg-white p-6 sm:p-8">
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#6B7078]">
              Standard
            </div>
            <div className="font-serif text-4xl font-bold text-[#2B2E34] tabular-nums">
              {formatMoney(0, currency, lang)}
            </div>
            <ul className="space-y-2.5 text-sm text-[#4A4E57]">
              {comp.standardFeatures.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-[#EAE4D9] pt-3 text-xs text-[#6B7078] space-y-1">
              {comp.standardLimits.map((l) => (
                <div key={l}>• {l}</div>
              ))}
            </div>
          </div>
        </div>

        {/* Pro Ivory, Champagne Gold & Grey */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#D8C7A4] bg-[#EFEAE0] bg-studio-stage p-6 text-[#2B2E34] sm:p-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8C6F38]">
              <Sparkles className="h-3.5 w-3.5" />
              Karta Studio · Pro
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => openCheckout('pro_evenement')}
                className="rounded-xl border border-[#D8D1C5] bg-white/80 p-3 text-left transition hover:border-[#C9A96A]"
              >
                <div className="text-[11px] text-[#6B7078]">1 Événement</div>
                <div className="mt-1 text-base font-bold text-[#8C6F38] tabular-nums">
                  {formatMoney(eventPrice, currency, lang)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => openCheckout('pro_mensuel')}
                className="rounded-xl border-2 border-[#C9A96A] bg-[#C9A96A]/15 p-3 text-left transition hover:bg-[#C9A96A]/25"
              >
                <div className="text-[11px] font-semibold text-[#8C6F38]">Mensuel</div>
                <div className="mt-1 text-base font-bold text-[#2B2E34] tabular-nums">
                  {formatMoney(monthlyPrice, currency, lang)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => openCheckout('pro_annuel')}
                className="rounded-xl border border-[#D8D1C5] bg-white/80 p-3 text-left transition hover:border-[#C9A96A]"
              >
                <div className="text-[11px] text-[#6B7078]">Annuel</div>
                <div className="mt-1 text-base font-bold text-[#8C6F38] tabular-nums">
                  {formatMoney(annualPrice, currency, lang)}
                </div>
              </button>
            </div>

            <ul className="space-y-2 text-sm text-[#4A4E57]">
              {comp.proFeatures.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#8C6F38]" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => openCheckout('pro_mensuel')}
            className="mt-6 min-h-[48px] w-full rounded-lg bg-[#3F434A] px-4 text-sm font-bold text-[#EFE1BD] transition hover:bg-[#2F3339]"
          >
            {user?.plan === 'pro' ? 'Pro déjà actif — Prolonger' : 'Passer à Karta Studio Pro'}
          </button>
        </div>
      </div>

      {/* Simulated Global Payment Modal */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2E34]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#DDD6C8] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold text-[#2B2E34]">
                  Paiement simulé sécurisé
                </h3>
                <p className="text-xs text-[#6B7078]">{planMeta[selectedPlan].label}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded p-1.5 hover:bg-[#F5F2EC]"
              >
                <X className="h-5 w-5 text-[#4A4E57]" />
              </button>
            </div>

            {receipt ? (
              <div className="mt-5 space-y-4 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <div className="font-serif text-xl font-bold text-[#2B2E34]">Karta Studio Pro activé !</div>
                <div className="rounded-lg bg-[#FAF8F4] p-3 text-left text-xs space-y-1 tabular-nums">
                  <div>Reçu : <span className="font-mono font-bold">{receipt.receiptNumber}</span></div>
                  <div>Montant : {formatMoney(receipt.amount, receipt.currency, lang)}</div>
                  <div>Moyen : {receipt.provider}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlan(null)}
                  className="min-h-[44px] w-full rounded-lg bg-[#3F434A] text-sm font-bold text-[#EFE1BD] hover:bg-[#2F3339]"
                >
                  Commencer à créer
                </button>
              </div>
            ) : (
              <form onSubmit={handlePay} className="mt-5 space-y-4">
                <div className="rounded-lg bg-[#FAF8F4] px-4 py-3 text-center">
                  <div className="text-xs text-[#6B7078]">Total à régler (simulation)</div>
                  <div className="font-serif text-2xl font-bold text-[#2B2E34] tabular-nums">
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
                          ? 'border-[#3F434A] bg-[#3F434A] text-[#EFE1BD]'
                          : 'border-[#DDD6C8] bg-white text-[#4A4E57]'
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
                  className="min-h-[44px] w-full rounded-lg border border-[#D4CEC2] px-3 text-sm"
                />

                {error && <div className="text-xs text-rose-700">{error}</div>}

                <button
                  type="submit"
                  disabled={processing}
                  className="min-h-[46px] w-full rounded-lg bg-[#C9A96A] text-sm font-bold text-[#2B2E34] transition hover:bg-[#B89552] disabled:opacity-60"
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
