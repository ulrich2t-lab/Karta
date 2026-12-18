import React, { useState } from 'react';
import {
  Check,
  Crown,
  Lock,
  Receipt,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  LocalUserAccount,
  PaymentProvider,
  PaymentReceipt,
  PricingGridConfig,
} from '../types/fetecarte.ts';
import { OFFER_COMPARISON, PAYMENT_PROVIDERS } from '../data/offers.ts';
import { processSimulatedPayment } from '../utils/paymentService.ts';

interface PricingViewProps {
  user: LocalUserAccount | null;
  pricingGrid: PricingGridConfig;
  onUserUpdated: (user: LocalUserAccount) => void;
  onReceiptCreated: (receipt: PaymentReceipt) => void;
  onStartStandard: () => void;
  onStartStudio: () => void;
}

export const PricingView: React.FC<PricingViewProps> = ({
  user,
  pricingGrid,
  onUserUpdated,
  onReceiptCreated,
  onStartStandard,
  onStartStudio,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'pro_evenement' | 'pro_mensuel' | null>(null);
  const [provider, setProvider] = useState<PaymentProvider>('orange_money');
  const [accountRef, setAccountRef] = useState(user?.phone ?? '');
  const [isPaying, setIsPaying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [latestReceipt, setLatestReceipt] = useState<PaymentReceipt | null>(null);

  const selectedAmount =
    selectedPlan === 'pro_mensuel' ? pricingGrid.proMonthlyXof : pricingGrid.proEventXof;
  const selectedLabel =
    selectedPlan === 'pro_mensuel'
      ? 'FêteCarte Studio Pro · Pass Mensuel Illimité'
      : 'FêteCarte Studio Pro · Pack Événement';

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setErrorMsg('');
    setIsPaying(true);
    try {
      const result = await processSimulatedPayment({
        user,
        provider,
        accountRef,
        kind: selectedPlan,
        label: selectedLabel,
        amountXof: selectedAmount,
        activatePro: true,
      });
      if (result.updatedUser) {
        onUserUpdated(result.updatedUser);
      }
      onReceiptCreated(result.receipt);
      setLatestReceipt(result.receipt);
      setSelectedPlan(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Impossible de finaliser le paiement.'
      );
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <div className="space-y-10 pb-12">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#B45309]">
          Tarifs transparents en Francs CFA
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-stone-900">
          Commencez gratuitement, passez au Studio quand vous voulez briller
        </h1>
        <p className="text-sm sm:text-base text-stone-600">
          Paiement rapide par Orange Money, Airtel Money, Moov Money, Nita ou Carte bancaire avec reçu immédiat.
        </p>
      </div>

      {user?.plan === 'pro' && (
        <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Crown className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <p className="text-sm font-bold text-emerald-950">
                Offre FêteCarte Studio Pro active sur cet appareil
              </p>
              <p className="text-xs text-emerald-800">
                Tous les exports HD 300 DPI sans filigrane, packs ZIP, invitations animées et séries 200+ invités sont débloqués.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onStartStudio}
            className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 min-h-[40px]"
          >
            Ouvrir le Studio
          </button>
        </div>
      )}

      {latestReceipt && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-amber-300 bg-amber-50 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
              <Receipt className="w-4 h-4" />
              Reçu de paiement n° {latestReceipt.receiptNumber}
            </div>
            <span className="text-xs font-bold uppercase text-emerald-700">Payé</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-stone-700">
            <div>
              <p className="text-stone-500">Offre</p>
              <p className="font-semibold text-stone-900">{latestReceipt.label}</p>
            </div>
            <div>
              <p className="text-stone-500">Montant</p>
              <p className="font-mono font-bold text-stone-900 tabular-nums">
                {latestReceipt.amountXof.toLocaleString('fr-FR')} FCFA
              </p>
            </div>
            <div>
              <p className="text-stone-500">Moyen</p>
              <p className="font-semibold text-stone-900">
                {PAYMENT_PROVIDERS.find((p) => p.id === latestReceipt.provider)?.label}
              </p>
            </div>
            <div>
              <p className="text-stone-500">Référence</p>
              <p className="font-mono text-stone-900">{latestReceipt.accountRef}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-5xl mx-auto items-stretch">
        {/* STANDARD */}
        <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {OFFER_COMPARISON.standard.name}
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold text-stone-900 tabular-nums">
                0 FCFA
              </span>
              <span className="text-sm text-stone-500">/ pour toujours</span>
            </div>
            <p className="mt-2 text-sm text-stone-600">{OFFER_COMPARISON.standard.tagline}</p>

            <ul className="mt-6 space-y-3 text-sm text-stone-700">
              {OFFER_COMPARISON.standard.features.map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
              {OFFER_COMPARISON.standard.limits.map((l) => (
                <li key={l} className="flex items-start gap-2.5 text-stone-400">
                  <X className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{l}</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={onStartStandard}
            className="mt-8 w-full rounded-xl border border-[#1F1863] py-3.5 text-sm font-bold text-[#1F1863] hover:bg-indigo-50 transition-colors min-h-[48px]"
          >
            Utiliser l’offre Standard gratuite
          </button>
        </div>

        {/* STUDIO PRO */}
        <div className="rounded-3xl bg-[#1F1863] text-white p-6 sm:p-8 flex flex-col justify-between shadow-xl relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-amber-400/20 blur-3xl"
          />
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <Crown className="w-4 h-4" /> {OFFER_COMPARISON.pro.name}
              </p>
              <span className="text-xs font-bold text-amber-200 uppercase">Recommandé</span>
            </div>

            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <span className="font-display text-4xl font-bold tabular-nums">
                {pricingGrid.proEventXof.toLocaleString('fr-FR')} FCFA
              </span>
              <span className="text-sm text-indigo-200">
                / événement · ou {pricingGrid.proMonthlyXof.toLocaleString('fr-FR')} FCFA / mois
              </span>
            </div>
            <p className="mt-2 text-sm text-indigo-100">{OFFER_COMPARISON.pro.tagline}</p>

            <ul className="mt-6 space-y-3 text-sm text-indigo-50">
              {OFFER_COMPARISON.pro.features.map((f) => (
                <li key={f} className="flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative z-10 mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setSelectedPlan('pro_evenement')}
              className="rounded-xl bg-amber-500 px-4 py-3.5 text-sm font-bold text-stone-950 hover:bg-amber-400 transition-colors min-h-[48px]"
            >
              Activer 1 Événement ({pricingGrid.proEventXof.toLocaleString('fr-FR')} F)
            </button>
            <button
              type="button"
              onClick={() => setSelectedPlan('pro_mensuel')}
              className="rounded-xl border border-amber-300/60 bg-white/10 px-4 py-3.5 text-sm font-bold text-white hover:bg-white/20 transition-colors min-h-[48px]"
            >
              Pass Mensuel ({pricingGrid.proMonthlyXof.toLocaleString('fr-FR')} F)
            </button>
          </div>
        </div>
      </div>

      {/* SERVICE SUR MESURE + IMPRESSION INFO */}
      <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
            Option Accompagnement
          </p>
          <h3 className="font-display text-xl font-bold text-stone-900 mt-1">
            Service Sur Mesure par nos graphistes —{' '}
            <span className="tabular-nums">
              {pricingGrid.customServiceXof.toLocaleString('fr-FR')} FCFA
            </span>
          </h3>
          <p className="text-sm text-stone-600 mt-2">
            Envoyez votre brief et vos images d’inspiration depuis le Studio Pro : vous validez la maquette directement depuis votre espace « Mes créations ».
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[#1F1863]">
            Impression Physique au Niger
          </p>
          <h3 className="font-display text-xl font-bold text-stone-900 mt-1">
            À partir de{' '}
            <span className="tabular-nums">
              {pricingGrid.printBasePerUnitXof.ticket_compact.toLocaleString('fr-FR')} FCFA
            </span>{' '}
            l’unité
          </h3>
          <p className="text-sm text-stone-600 mt-2">
            Papier mat, brillant, texturé ou carton épais, finition dorure ou pelliculage, retrait atelier ou livraison à Niamey ({pricingGrid.deliveryFeeXof.toLocaleString('fr-FR')} FCFA).
          </p>
        </div>
      </div>

      {/* MODALE PAIEMENT SIMULÉ */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4">
          <form
            onSubmit={handleConfirmPayment}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-stone-200 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                  Activation FêteCarte Studio Pro
                </p>
                <h3 className="font-display text-xl font-bold text-stone-900 mt-1">
                  {selectedLabel}
                </h3>
                <p className="font-mono text-lg font-bold text-[#1F1863] mt-1 tabular-nums">
                  {selectedAmount.toLocaleString('fr-FR')} FCFA
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600">
                Choisissez votre moyen de paiement
              </label>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_PROVIDERS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProvider(p.id)}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors min-h-[44px] ${
                      provider === p.id
                        ? 'border-[#1F1863] bg-indigo-50 text-[#1F1863]'
                        : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600">
                Numéro ou référence ({PAYMENT_PROVIDERS.find((p) => p.id === provider)?.label})
              </label>
              <input
                type="text"
                required
                value={accountRef}
                onChange={(e) => setAccountRef(e.target.value)}
                placeholder={PAYMENT_PROVIDERS.find((p) => p.id === provider)?.placeholder}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900"
              />
              <p className="text-[11px] text-stone-500 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" /> Mode test simulé : active Pro instantanément avec reçu.
              </p>
            </div>

            {errorMsg && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 rounded-lg p-2.5">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isPaying}
              className="w-full rounded-xl bg-[#1F1863] py-3 text-sm font-bold text-white hover:bg-[#17124A] disabled:opacity-60 min-h-[48px]"
            >
              {isPaying
                ? 'Validation en cours...'
                : `Confirmer (${selectedAmount.toLocaleString('fr-FR')} FCFA)`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
