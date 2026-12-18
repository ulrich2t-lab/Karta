import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  MessageCircle,
  Printer,
  RefreshCw,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import type {
  DesignProject,
  FinishType,
  PaperType,
  PaymentProvider,
  PaymentRecord,
  PricingConfig,
  PrintOrder,
  PrintShop,
  UserAccount,
} from '../types/karta.ts';
import { runPreflightChecks } from '../utils/canvasRenderer.ts';

interface PricingViewProps {
  pricing: PricingConfig;
  user: UserAccount | null;
  authToken: string | null;
  fedapayConfigured: boolean;
  onOpenAuth: () => void;
  onPlanActivated: (user: UserAccount | null, payment: PaymentRecord) => void;
  onOpenTemplate?: (templateId: string) => void;
  onOpenEvents?: () => void;
}

const ENTERTAINMENT_OFFER_PACKS = [
  {
    id: 'pack_concert',
    templateId: 'tpl_ticket_souche_concert',
    kicker: 'Concert & Gala',
    title: 'Pack Concert & Scène Live',
    desc: 'Tickets à souche VIP, carré Or & contrôle QR rapide aux portes.',
    recommended: 'Mega Pro · Offert (0 FCFA)',
    image: '/src/assets/images/concert_stage_showcase_1797582838086.jpg',
    alt: 'Scène de concert live et soirée gala éclairée',
  },
  {
    id: 'pack_festival',
    templateId: 'tpl_festival_afrobeats_vip',
    kicker: 'Festival & Show',
    title: 'Pack Festival & Plein Air',
    desc: 'Vente de billets Mobile Money, quotas par catégorie & scan multi-contrôleurs.',
    recommended: 'Mega Pro · Offert (0 FCFA)',
    image: '/src/assets/images/festival_night_vip_1797582838548.jpg',
    alt: 'Festival de musique en plein air au coucher du soleil',
  },
  {
    id: 'pack_gaming',
    templateId: 'tpl_gaming_esport_cup',
    kicker: 'E-Sport & Gaming',
    title: 'Pack Tournoi & Arena Cup',
    desc: 'Affiches carrées pour réseaux sociaux, pass joueurs & spectateurs.',
    recommended: 'Gratuit · 0 FCFA',
    image: '/src/assets/images/gaming_esport_arena_1797582840990.jpg',
    alt: 'Tournoi gaming et scène e-sport',
  },
  {
    id: 'pack_cinema',
    templateId: 'tpl_cinema_standup_night',
    kicker: 'Cinéma, Humour & Club',
    title: 'Pack Stand-Up, Ciné & Club',
    desc: 'Cartons avant-première dorés, soirées DJ rooftop & réservations VIP.',
    recommended: 'Pro · Offert (0 FCFA)',
    image: '/src/assets/images/cinema_comedy_premiere_1797582839083.jpg',
    alt: 'Salle de cinéma et spectacle stand-up au velours chaleureux',
  },
] as const;

export const PricingView: React.FC<PricingViewProps> = ({
  pricing,
  user,
  authToken,
  fedapayConfigured,
  onOpenAuth,
  onPlanActivated,
  onOpenTemplate,
  onOpenEvents,
}) => {
  const [cadence, setCadence] = useState<'event' | 'monthly'>('event');
  const [checkoutTarget, setCheckoutTarget] = useState<'pro' | 'mega_pro' | null>(null);
  const [provider, setProvider] = useState<PaymentProvider>(
    fedapayConfigured ? 'fedapay' : 'orange_money'
  );
  const [phoneOrLast4, setPhoneOrLast4] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingFedaPay, setPendingFedaPay] = useState<{
    transactionId: string;
    checkoutUrl: string;
    amountXof: number;
  } | null>(null);

  const proPrice = cadence === 'event' ? pricing.proEventXof : pricing.proMonthlyXof;
  const megaPrice = cadence === 'event' ? pricing.megaProEventXof : pricing.megaProMonthlyXof;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    if (!checkoutTarget) return;
    setError(null);
    setSubmitting(true);

    try {
      if (provider === 'fedapay') {
        const resp = await fetch('/api/fedapay/create-transaction', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            kind: 'plan_upgrade',
            planTarget: checkoutTarget,
            cadence,
            phoneOrLast4,
            promoCode,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setError(data.error ?? 'Impossible d’initialiser FedaPay.');
          return;
        }
        setPendingFedaPay({
          transactionId: data.transactionId,
          checkoutUrl: data.checkoutUrl,
          amountXof: data.amountXof,
        });
        return;
      }

      const resp = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          planTarget: checkoutTarget,
          cadence,
          provider,
          phoneOrLast4: phoneOrLast4 || 'Mobile Money',
          promoCode,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error ?? 'Échec du paiement.');
        return;
      }
      setReceipt(data.payment);
      setCheckoutTarget(null);
      onPlanActivated(data.user, data.payment);
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyFedaPay = async () => {
    if (!pendingFedaPay) return;
    setError(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/fedapay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: pendingFedaPay.transactionId }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error ?? 'Erreur lors de la vérification FedaPay.');
        return;
      }
      if (data.status === 'approved' && data.payment) {
        setReceipt(data.payment);
        setPendingFedaPay(null);
        setCheckoutTarget(null);
        onPlanActivated(data.user ?? null, data.payment);
      } else {
        setError(
          `Statut FedaPay actuel : ${data.status}. Finalisez le paiement sur la page FedaPay puis réessayez.`
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateFreeTest = async (target: 'pro' | 'mega_pro') => {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const resp = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          planTarget: target,
          cadence,
          provider: 'carte',
          phoneOrLast4: 'Accès Test',
          freeTest: true,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error ?? 'Impossible d’activer l’accès test.');
        return;
      }
      setReceipt(data.payment);
      setCheckoutTarget(null);
      onPlanActivated(data.user, data.payment);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-10 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200/80 pb-6">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B47914] mb-1.5">
            Offres Divertissement &amp; Billetterie
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
            Offres Spectacles, Soirées &amp; Studio
          </h2>
          <p className="text-sm text-stone-600 mt-1.5 max-w-2xl">
            Pensées pour les concerts, festivals, soirées DJ, tournois gaming, ciné-clubs et
            cérémonies. Créez gratuitement, débloquez l’export 300 DPI ou la billetterie QR à la
            demande.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-200/75 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setCadence('event')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
              cadence === 'event' ? 'bg-white text-[#1F1863] shadow-sm' : 'text-stone-700 hover:text-stone-900'
            }`}
          >
            Par événement
          </button>
          <button
            type="button"
            onClick={() => setCadence('monthly')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
              cadence === 'monthly' ? 'bg-white text-[#1F1863] shadow-sm' : 'text-stone-700 hover:text-stone-900'
            }`}
          >
            Abonnement mensuel
          </button>
        </div>
      </div>

      {/* Free Test Phase Banner */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-bold text-emerald-950">
            Phase de test ouverte · Options Pro et Mega Pro non payantes (0 FCFA)
          </div>
          <p className="text-xs text-emerald-900">
            Profitez gratuitement de tous les modèles premium, des exports HD 300 DPI sans filigrane
            et de la billetterie QR pour tester Karta Service librement pour le moment.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenTemplate && (
            <button
              type="button"
              onClick={() => onOpenTemplate('tpl_festival_afrobeats_vip')}
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors min-h-[40px] whitespace-nowrap shrink-0"
            >
              Tester un modèle Pro
            </button>
          )}
          {onOpenEvents && (
            <button
              type="button"
              onClick={onOpenEvents}
              className="rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100/60 transition-colors min-h-[40px] whitespace-nowrap shrink-0"
            >
              Tester la billetterie QR
            </button>
          )}
        </div>
      </div>

      {receipt && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950 space-y-1">
              <div className="font-bold text-sm">
                {receipt.amountXof === 0
                  ? `Accès Test activé · Réf. ${receipt.invoiceNumber}`
                  : `Paiement confirmé · Facture ${receipt.invoiceNumber}`}
              </div>
              <div>
                {receipt.label} · {receipt.amountXof.toLocaleString('fr-FR')} FCFA
              </div>
            </div>
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Reçu Karta Service ${receipt.invoiceNumber} : ${receipt.label} (${receipt.amountXof} FCFA)`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shrink-0"
          >
            <MessageCircle className="w-4 h-4" />
            Reçu WhatsApp
          </a>
        </div>
      )}

      {/* 3 Plan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-stone-500">
              Showcase, Gaming &amp; Découverte
            </div>
            <h3 className="text-xl font-bold text-stone-900">Pass Scène Ouverte</h3>
            <div className="font-mono text-2xl font-bold text-stone-900 tabular-nums">0 FCFA</div>
            <ul className="space-y-2 text-xs text-stone-600 pt-2">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                Modèles soirées DJ, gaming &amp; spectacles personnalisables
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                Partage WhatsApp &amp; lien événement basique
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                Export PNG/JPG standard avec filigrane Karta Service
              </li>
            </ul>
          </div>
          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="text-xs font-semibold text-stone-500">
              {user?.plan === 'gratuit' || !user ? 'Offre active par défaut' : 'Inclus'}
            </span>
            {onOpenTemplate && (
              <button
                type="button"
                onClick={() => onOpenTemplate('tpl_soiree_rooftop_dj')}
                className="text-xs font-semibold text-[#1F1863] hover:underline whitespace-nowrap shrink-0"
              >
                Créer gratuitement
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl border-2 border-[#1F1863] bg-white p-6 flex flex-col justify-between space-y-6 shadow-[0_14px_34px_-18px_rgba(31,24,99,0.22)]">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[#1F1863]">
              Soirées DJ, Cinéma, Stand-Up &amp; Galas
            </div>
            <h3 className="text-xl font-bold text-stone-900">Pass Spectacle &amp; Club Pro</h3>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                0 FCFA
              </span>
              <span className="font-mono text-sm text-stone-400 line-through tabular-nums">
                {proPrice.toLocaleString('fr-FR')} FCFA
              </span>
              <span className="text-xs font-semibold text-emerald-700">
                · Offert pour tester
              </span>
            </div>
            <ul className="space-y-2 text-xs text-stone-600 pt-2">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                Tous les visuels premium, logo club &amp; typographies
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                Affiches &amp; cartons PDF 300 DPI sans filigrane (3 mm)
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                Pass VIP nominatifs, suivi RSVP &amp; itinéraire Maps
              </li>
            </ul>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleActivateFreeTest('pro')}
            className="w-full rounded-xl bg-[#1F1863] py-3 text-xs font-semibold text-white hover:bg-[#16104B] transition-colors min-h-[44px] disabled:opacity-60"
          >
            {user?.plan === 'pro' || user?.plan === 'mega_pro'
              ? 'Pass Pro actif (0 FCFA)'
              : authToken
                ? 'Activer gratuitement (0 FCFA)'
                : 'Se connecter & activer gratuitement'}
          </button>
        </div>

        <div className="rounded-2xl border border-stone-800 bg-[#141126] text-white p-6 flex flex-col justify-between space-y-6 shadow-[0_20px_44px_-22px_rgba(20,17,38,0.6)]">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[#E8B24A]">
              Concerts, Festivals, Tournois E-Sport &amp; Salles
            </div>
            <h3 className="text-xl font-bold tracking-[0.01em]">
              Pass Festival &amp; Billetterie Mega Pro
            </h3>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-mono text-2xl font-bold text-[#E8B24A] tabular-nums">
                0 FCFA
              </span>
              <span className="font-mono text-sm text-stone-400 line-through tabular-nums">
                {megaPrice.toLocaleString('fr-FR')} FCFA
              </span>
              <span className="text-xs font-semibold text-[#E8B24A]">
                · Offert pour tester
              </span>
            </div>
            <ul className="space-y-2 text-xs text-stone-300 pt-2">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#E8B24A] shrink-0" />
                Tout le Pass Pro + gestion illimitée des listes VIP
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#E8B24A] shrink-0" />
                Tickets QR anti-fraude, souche &amp; scan hors connexion
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#E8B24A] shrink-0" />
                Billetterie FedaPay / Mobile Money &amp; stats d’entrées live
              </li>
            </ul>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleActivateFreeTest('mega_pro')}
            className="w-full rounded-xl bg-[#D99B26] py-3 text-xs font-semibold text-stone-950 hover:bg-[#E8B24A] transition-colors min-h-[44px] disabled:opacity-60"
          >
            {user?.plan === 'mega_pro'
              ? 'Mega Pro actif (0 FCFA)'
              : authToken
                ? 'Activer Mega Pro gratuitement (0 FCFA)'
                : 'Se connecter & activer gratuitement'}
          </button>
        </div>
      </div>

      {/* Checkout Drawer / Panel */}
      {checkoutTarget && (
        <form
          onSubmit={handleCheckout}
          className="rounded-2xl border border-[#1F1863]/25 bg-white p-6 space-y-4 max-w-xl shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-stone-900">
              Paiement sécurisé · Offre {checkoutTarget === 'mega_pro' ? 'Mega Pro' : 'Pro'}
            </h3>
            <button
              type="button"
              onClick={() => setCheckoutTarget(null)}
              className="text-xs text-stone-500 hover:text-stone-900"
            >
              Annuler
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {(
              [
                { id: 'fedapay', label: 'FedaPay' },
                { id: 'orange_money', label: 'Orange Money' },
                { id: 'airtel_money', label: 'Airtel Money' },
                { id: 'moov_money', label: 'Moov Money' },
                { id: 'nita', label: 'Nita' },
                { id: 'carte', label: 'Carte' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setProvider(p.id);
                  setPendingFedaPay(null);
                  setError(null);
                }}
                className={`rounded-lg border py-2 px-2 text-xs font-semibold transition-colors ${
                  provider === p.id
                    ? 'border-[#1F1863] bg-[#F3EFE6] text-[#1F1863]'
                    : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required={provider !== 'fedapay'}
              type="text"
              placeholder={
                provider === 'fedapay'
                  ? 'Téléphone Mobile Money (optionnel)'
                  : provider === 'carte'
                    ? '4 derniers chiffres ou titulaire'
                    : 'Numéro Mobile Money (+227...)'
              }
              value={phoneOrLast4}
              onChange={(e) => setPhoneOrLast4(e.target.value)}
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-xs min-h-[44px]"
            />
            <input
              type="text"
              placeholder="Code promo (ex: BIENVENUE20)"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value)}
              className="rounded-xl border border-stone-300 px-3 py-2.5 text-xs font-mono uppercase min-h-[44px]"
            />
          </div>

          <div className="rounded-xl bg-[#F6F3EC] p-3 text-[11px] text-stone-600 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              Déblocage immédiat dès confirmation. Remboursement garanti sous 48h en cas de défaut
              technique. Aucune donnée de carte conservée par Karta Service.
            </span>
          </div>

          {error && <div className="text-xs font-semibold text-rose-700">{error}</div>}

          {pendingFedaPay ? (
            <div className="rounded-xl border border-[#1F1863]/20 bg-[#F3EFE6] p-4 space-y-3">
              <div className="text-xs font-semibold text-[#141126]">
                Transaction FedaPay #{pendingFedaPay.transactionId} créée (
                {pendingFedaPay.amountXof.toLocaleString('fr-FR')} FCFA)
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={pendingFedaPay.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] px-4 py-3 text-xs font-semibold text-white hover:bg-[#16104B] min-h-[44px]"
                >
                  <ExternalLink className="w-4 h-4" />
                  Ouvrir le paiement FedaPay
                </a>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleVerifyFedaPay}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-700 px-4 py-3 text-xs font-semibold text-white hover:bg-emerald-800 min-h-[44px]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Vérifier la confirmation
                </button>
              </div>
            </div>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#1F1863] py-3 text-sm font-semibold text-white hover:bg-[#16104B] min-h-[48px] disabled:opacity-60 transition-colors"
            >
              {provider === 'fedapay'
                ? `Continuer vers FedaPay (${(checkoutTarget === 'mega_pro' ? megaPrice : proPrice).toLocaleString('fr-FR')} FCFA)`
                : `Confirmer le paiement (${(checkoutTarget === 'mega_pro' ? megaPrice : proPrice).toLocaleString('fr-FR')} FCFA)`}
            </button>
          )}
        </form>
      )}

      {/* Formules Divertissement prêtes à lancer */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B47914] mb-1">
              Domaines de divertissement
            </div>
            <h3 className="text-xl font-bold text-stone-900">
              Formules Divertissement prêtes à lancer
            </h3>
          </div>
          {onOpenEvents && (
            <button
              type="button"
              onClick={onOpenEvents}
              className="text-xs font-semibold text-[#1F1863] hover:underline whitespace-nowrap shrink-0"
            >
              Ouvrir la billetterie &amp; les événements
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ENTERTAINMENT_OFFER_PACKS.map((pack) => (
            <div
              key={pack.id}
              className="group rounded-2xl border border-stone-200/90 bg-white overflow-hidden flex flex-col justify-between shadow-sm hover:border-stone-300 transition-colors"
            >
              <div>
                <div className="relative aspect-[4/3] bg-[#141126] overflow-hidden">
                  <img
                    src={pack.image}
                    alt={pack.alt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 ease-atelier group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141126]/85 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 text-[11px] font-semibold text-[#E8B24A]">
                    {pack.kicker}
                  </div>
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="text-sm font-bold text-stone-950">{pack.title}</div>
                  <p className="text-xs text-stone-600 leading-relaxed">{pack.desc}</p>
                </div>
              </div>
              <div className="px-4 pb-4 pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-stone-700 tabular-nums">
                  {pack.recommended}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenTemplate) onOpenTemplate(pack.templateId);
                    else if (!authToken) onOpenAuth();
                    else setCheckoutTarget('mega_pro');
                  }}
                  className="rounded-lg bg-[#1F1863] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#16104B] transition-colors whitespace-nowrap shrink-0"
                >
                  Lancer
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Detailed Comparison Matrix */}
      <div className="rounded-2xl border border-stone-200/90 bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F6F3EC] border-b border-stone-200 text-stone-700">
            <tr>
              <th className="p-3.5 font-semibold">Fonction</th>
              <th className="p-3.5 font-semibold">Scène Ouverte (Gratuit)</th>
              <th className="p-3.5 font-semibold">Spectacle &amp; Club Pro</th>
              <th className="p-3.5 font-semibold">Festival &amp; Billetterie Mega Pro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 text-stone-700">
            {[
              ['Modèles & affiches', 'Sélection de base', 'Tous les modèles & galas', 'Tous les modèles & festivals'],
              ['Personnalisation', 'Textes, couleurs, photos', 'Oui + logo club & polices', 'Oui + logo & charte scène'],
              ['Export', 'Standard avec filigrane', 'HD + PDF 300 DPI imprimable', 'HD + PDF 300 DPI imprimable'],
              ['Partage WhatsApp & lien', 'Oui', 'Oui', 'Oui'],
              ['Page événement / invitation', 'Basique', 'Personnalisée par invité', 'Personnalisée + billetterie'],
              ['RSVP & liste VIP', 'Non', 'Limité', 'Complet + import Excel'],
              ['Tickets QR sécurisés & scan', 'Non', 'Non', 'Oui (hors connexion inclus)'],
              ['Vente de billets & stats live', 'Non', 'Non', 'Oui (FedaPay & Mobile Money)'],
              ['Assistance', 'Aide en ligne', 'Standard', 'Prioritaire par WhatsApp'],
            ].map(([fn, g, p, m]) => (
              <tr key={fn}>
                <td className="p-3.5 font-medium text-stone-900">{fn}</td>
                <td className="p-3.5">{g}</td>
                <td className="p-3.5">{p}</td>
                <td className="p-3.5 font-medium text-[#1F1863]">{m}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface PrintOrderViewProps {
  project: DesignProject;
  printShops: PrintShop[];
  orders: PrintOrder[];
  authToken: string | null;
  fedapayConfigured: boolean;
  onOpenAuth: () => void;
  onOrderCreated: (order: PrintOrder) => void;
  onOrderUpdated: (order: PrintOrder) => void;
}

export const PrintOrderView: React.FC<PrintOrderViewProps> = ({
  project,
  printShops,
  orders,
  authToken,
  fedapayConfigured,
  onOpenAuth,
  onOrderCreated,
  onOrderUpdated,
}) => {
  const [paper, setPaper] = useState<PaperType>('couche_mat');
  const [finish, setFinish] = useState<FinishType>('standard');
  const [quantity, setQuantity] = useState<number>(100);
  const [isTestPrint, setIsTestPrint] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState<'retrait' | 'livraison'>('retrait');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PrintOrder['paymentMethod']>(
    fedapayConfigured ? 'fedapay' : 'orange_money'
  );
  const [shopId, setShopId] = useState(printShops[0]?.id ?? '');
  const [ratingTargetId, setRatingTargetId] = useState<string | null>(null);
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingOrderFedaPay, setPendingOrderFedaPay] = useState<{
    transactionId: string;
    checkoutUrl: string;
    amountXof: number;
  } | null>(null);

  const preflight = useMemo(() => runPreflightChecks(project), [project]);

  const estimatedTotal = useMemo(() => {
    if (isTestPrint) return 2500;
    const unitBase = quantity >= 250 ? 150 : quantity >= 100 ? 200 : 280;
    const paperExtra =
      paper === 'carton_epais' ? 80 : paper === 'texture' ? 60 : paper === 'couche_brillant' ? 20 : 0;
    const finishExtra =
      finish === 'dorure' ? 90 : finish === 'pelliculage' ? 40 : finish === 'coins_arrondis' ? 30 : 0;
    const deliveryFee = deliveryMode === 'livraison' ? 2000 : 0;
    return quantity * (unitBase + paperExtra + finishExtra) + deliveryFee;
  }, [quantity, isTestPrint, paper, finish, deliveryMode]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setStatusMsg(null);
    if (paymentMethod === 'fedapay') {
      const resp = await fetch('/api/fedapay/create-transaction', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          kind: 'print_order',
          projectId: project.id,
          projectTitle: project.title,
          formatLabel: `${project.widthCm} × ${project.heightCm} cm`,
          paper,
          finish,
          quantity: isTestPrint ? 5 : quantity,
          isTestPrint,
          deliveryMode,
          deliveryAddress,
          printShopId: shopId,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStatusMsg(data.error ?? 'Impossible d’initialiser le paiement FedaPay.');
        return;
      }
      setPendingOrderFedaPay({
        transactionId: data.transactionId,
        checkoutUrl: data.checkoutUrl,
        amountXof: data.amountXof,
      });
      return;
    }

    const resp = await fetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        projectId: project.id,
        projectTitle: project.title,
        formatLabel: `${project.widthCm} × ${project.heightCm} cm`,
        paper,
        finish,
        quantity: isTestPrint ? 5 : quantity,
        isTestPrint,
        deliveryMode,
        deliveryAddress,
        paymentMethod,
        printShopId: shopId,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setStatusMsg(data.error ?? 'Impossible de créer la commande.');
      return;
    }
    onOrderCreated(data.order);
    setStatusMsg(`Commande ${data.order.id} transmise à ${data.order.printShopName}.`);
  };

  const handleVerifyOrderFedaPay = async () => {
    if (!pendingOrderFedaPay) return;
    const resp = await fetch('/api/fedapay/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionId: pendingOrderFedaPay.transactionId }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setStatusMsg(data.error ?? 'Erreur de vérification FedaPay.');
      return;
    }
    if (data.status === 'approved' && data.order) {
      setPendingOrderFedaPay(null);
      onOrderCreated(data.order);
      setStatusMsg(
        `Paiement FedaPay confirmé · Commande ${data.order.id} transmise à ${data.order.printShopName}.`
      );
    } else {
      setStatusMsg(
        `Statut FedaPay : ${data.status}. Complétez le paiement puis cliquez sur Vérifier.`
      );
    }
  };

  const handleSubmitRating = async (orderId: string) => {
    if (!authToken) return;
    const resp = await fetch(`/api/orders/${encodeURIComponent(orderId)}/rate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ rating: ratingScore, comment: ratingComment }),
    });
    if (resp.ok) {
      const data = await resp.json();
      onOrderUpdated(data.order);
      setRatingTargetId(null);
      setRatingComment('');
      setStatusMsg('Merci pour votre évaluation du partenaire.');
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="border-b border-stone-200/80 pb-5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B47914] mb-1">
          Atelier Print 300 DPI
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
          Commander l’impression
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          Du fichier contrôlé à 300 DPI jusqu’au retrait ou à la livraison sans quitter Karta Service.
        </p>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handlePlaceOrder}
          className="lg:col-span-7 rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="rounded-xl bg-atelier-stage border border-stone-200/90 p-3.5 flex items-center justify-between text-xs">
            <div>
              <div className="font-semibold text-stone-900">{project.title}</div>
              <div className="text-stone-600 tabular-nums">
                Format {project.widthCm} × {project.heightCm} cm · Fond perdu 3 mm inclus
              </div>
            </div>
            <span
              className={`font-semibold ${
                preflight.safeZoneOk && preflight.imageResOk ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {preflight.safeZoneOk && preflight.imageResOk
                ? 'Fichier conforme'
                : 'Vérifier repères'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">Papier</label>
              <select
                value={paper}
                onChange={(e) => setPaper(e.target.value as PaperType)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs min-h-[44px]"
              >
                <option value="couche_mat">Couché mat (300 g)</option>
                <option value="couche_brillant">Couché brillant</option>
                <option value="texture">Papier texturé création</option>
                <option value="carton_epais">Carton épais (400 g)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Finitions haut de gamme
              </label>
              <select
                value={finish}
                onChange={(e) => setFinish(e.target.value as FinishType)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs min-h-[44px]"
              >
                <option value="standard">Coupe droite standard</option>
                <option value="pelliculage">Pelliculage mat / doux</option>
                <option value="dorure">Dorure à chaud</option>
                <option value="coins_arrondis">Coins arrondis</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-700">
                Quantité (paliers dégressifs)
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-stone-700">
                <input
                  type="checkbox"
                  checked={isTestPrint}
                  onChange={(e) => setIsTestPrint(e.target.checked)}
                />
                Tirage test (5 exemplaires)
              </label>
            </div>
            {!isTestPrint && (
              <div className="grid grid-cols-4 gap-2">
                {[50, 100, 250, 500].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuantity(q)}
                    className={`rounded-xl border py-2.5 text-xs font-mono font-semibold tabular-nums min-h-[44px] transition-colors ${
                      quantity === q
                        ? 'border-[#1F1863] bg-[#F3EFE6] text-[#1F1863]'
                        : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {q} ex.
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Imprimerie partenaire
            </label>
            <div className="grid grid-cols-1 gap-2">
              {printShops.map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => setShopId(shop.id)}
                  className={`flex items-center justify-between rounded-xl border p-3 text-left text-xs transition-colors ${
                    shopId === shop.id
                      ? 'border-[#1F1863] bg-[#F3EFE6]/80'
                      : 'border-stone-200 hover:bg-stone-50'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-stone-900">{shop.name}</div>
                    <div className="text-stone-500">
                      {shop.city} · Délai ~{shop.turnaroundHours}h
                    </div>
                  </div>
                  <div className="flex items-center gap-1 font-mono font-semibold tabular-nums text-[#B47914]">
                    <Star className="w-3.5 h-3.5 fill-[#C5891E] text-[#C5891E]" />
                    {shop.ratingAvg} ({shop.ratingCount})
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setDeliveryMode('retrait')}
              className={`rounded-xl border p-3 text-left text-xs transition-colors ${
                deliveryMode === 'retrait'
                  ? 'border-[#1F1863] bg-[#F3EFE6]'
                  : 'border-stone-200 hover:bg-stone-50'
              }`}
            >
              <div className="font-semibold text-stone-900">Retrait chez l’imprimeur</div>
              <div className="text-stone-500">Gratuit</div>
            </button>
            <button
              type="button"
              onClick={() => setDeliveryMode('livraison')}
              className={`rounded-xl border p-3 text-left text-xs transition-colors ${
                deliveryMode === 'livraison'
                  ? 'border-[#1F1863] bg-[#F3EFE6]'
                  : 'border-stone-200 hover:bg-stone-50'
              }`}
            >
              <div className="font-semibold text-stone-900">Livraison locale</div>
              <div className="text-stone-500 tabular-nums">+ 2 000 FCFA</div>
            </button>
          </div>

          {deliveryMode === 'livraison' && (
            <input
              required
              type="text"
              placeholder="Quartier, rue et repère de livraison"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-xs min-h-[44px]"
            />
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Paiement
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value as PrintOrder['paymentMethod']);
                setPendingOrderFedaPay(null);
              }}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs min-h-[44px]"
            >
              <option value="fedapay">FedaPay (Mobile Money & Carte bancaire)</option>
              <option value="orange_money">Orange Money</option>
              <option value="airtel_money">Airtel Money</option>
              <option value="moov_money">Moov Money</option>
              <option value="nita">Nita</option>
              <option value="carte">Carte bancaire</option>
              <option value="livraison">Paiement à la livraison / au retrait</option>
            </select>
          </div>

          {pendingOrderFedaPay && (
            <div className="rounded-xl border border-[#1F1863]/25 bg-[#F3EFE6] p-4 space-y-3">
              <div className="text-xs font-semibold text-[#141126]">
                Paiement FedaPay #{pendingOrderFedaPay.transactionId} ·{' '}
                {pendingOrderFedaPay.amountXof.toLocaleString('fr-FR')} FCFA
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={pendingOrderFedaPay.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#16104B] min-h-[44px]"
                >
                  <ExternalLink className="w-4 h-4" />
                  Payer sur FedaPay
                </a>
                <button
                  type="button"
                  onClick={handleVerifyOrderFedaPay}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 min-h-[44px]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Vérifier et envoyer
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-stone-200/80 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-stone-500">Total estimé TTC</div>
              <div className="font-mono text-2xl font-bold text-stone-900 tabular-nums">
                {estimatedTotal.toLocaleString('fr-FR')} FCFA
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#16104B] min-h-[48px] transition-colors"
            >
              <Printer className="w-4 h-4" />
              {paymentMethod === 'fedapay' ? 'Payer avec FedaPay' : 'Valider la commande'}
            </button>
          </div>
        </form>

        {/* Orders Tracking */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
              <Truck className="w-4 h-4 text-[#1F1863]" />
              Suivi de vos commandes ({orders.length})
            </div>

            {orders.length === 0 ? (
              <p className="text-xs text-stone-500">
                Aucune commande d’impression enregistrée pour l’instant.
              </p>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-stone-200/90 p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-900">{ord.projectTitle}</span>
                      <span className="font-mono font-bold tabular-nums text-[#1F1863]">
                        {ord.totalXof.toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                    <div className="text-stone-600 tabular-nums">
                      {ord.quantity} ex. · {ord.printShopName}
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-semibold text-emerald-700">
                        État : {ord.status.replace('_', ' ')}
                      </span>
                      {!ord.rating && authToken && (
                        <button
                          type="button"
                          onClick={() => setRatingTargetId(ord.id)}
                          className="text-[#1F1863] font-semibold hover:underline"
                        >
                          Évaluer
                        </button>
                      )}
                      {ord.rating && (
                        <span className="text-[#B47914] font-semibold tabular-nums">
                          Note : {ord.rating}/5
                        </span>
                      )}
                    </div>

                    {ratingTargetId === ord.id && (
                      <div className="pt-2 border-t border-stone-100 space-y-2">
                        <div className="flex items-center gap-2">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setRatingScore(n)}
                              className={`px-2 py-1 rounded border ${
                                ratingScore >= n
                                  ? 'bg-amber-100 border-amber-400 text-amber-900'
                                  : 'border-stone-200'
                              }`}
                            >
                              {n}★
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          placeholder="Commentaire sur la qualité d'impression"
                          value={ratingComment}
                          onChange={(e) => setRatingComment(e.target.value)}
                          className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleSubmitRating(ord.id)}
                          className="rounded-lg bg-[#141126] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Envoyer l’avis
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const HelpAndContactView: React.FC = () => {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [subject, setSubject] = useState('Question sur un export ou une commande');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resp = await fetch('/api/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, contact, subject, message }),
    });
    if (resp.ok) {
      setSent(true);
      setMessage('');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-16">
      <div className="border-b border-stone-200/80 pb-5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B47914] mb-1">
          Guides & Support
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
          Aide, Tutoriels &amp; Contact
        </h2>
        <p className="text-sm text-stone-600 mt-1">
          Guides rapides pour réussir votre création dès la première visite et assistance directe.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            step: '01. Créer en 5 minutes',
            desc: 'Choisissez un modèle, touchez un texte pour le modifier, sélectionnez votre langue (FR, EN, Haoussa, Zarma, Arabe RTL) et sauvegardez.',
          },
          {
            step: '02. Exporter pour imprimerie',
            desc: 'Vérifiez la zone de sécurité verte et l’aperçu CMJN, puis téléchargez votre PDF 300 DPI avec fond perdu 3 mm et traits de coupe.',
          },
          {
            step: '03. Contrôler vos tickets',
            desc: 'Générez des QR codes signés, téléchargez la liste hors connexion avant l’événement et scannez à l’entrée sur téléphone.',
          },
        ].map((t) => (
          <div key={t.step} className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-2">
            <div className="text-sm font-bold text-[#1F1863]">{t.step}</div>
            <p className="text-xs text-stone-600 leading-relaxed">{t.desc}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-stone-200/90 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-base font-bold text-stone-900">
            <HelpCircle className="w-4 h-4 text-[#1F1863]" />
            Écrire au support Karta Service
          </div>

          {sent ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs font-semibold text-emerald-900">
              Votre message a été transmis à notre équipe. Nous vous répondons rapidement.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="text"
                  placeholder="Votre nom"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="rounded-xl border border-stone-300 px-3 py-2.5 text-xs min-h-[44px]"
                />
                <input
                  required
                  type="text"
                  placeholder="Téléphone WhatsApp ou e-mail"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  className="rounded-xl border border-stone-300 px-3 py-2.5 text-xs min-h-[44px]"
                />
              </div>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-xs min-h-[44px]"
              />
              <textarea
                required
                rows={4}
                placeholder="Décrivez votre besoin..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-stone-300 p-3 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#1F1863] px-5 py-3 text-xs font-semibold text-white hover:bg-[#16104B] min-h-[44px] transition-colors"
              >
                Envoyer le message
              </button>
            </>
          )}
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border border-stone-200/90 bg-[#F3EFE6] p-6 space-y-3">
            <div className="text-sm font-bold text-stone-900">Assistance WhatsApp directe</div>
            <p className="text-xs text-stone-600">
              Besoin d’un design sur mesure ou d’une aide urgente le jour d’un événement ?
            </p>
            <a
              href="https://wa.me/?text=Bonjour%20l'%C3%A9quipe%20Karta%20Service%2C%20j'ai%20besoin%20d'assistance."
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-xs font-semibold text-white hover:bg-emerald-800 min-h-[44px] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Ouvrir WhatsApp Support
            </a>
          </div>

          <div className="rounded-2xl border border-stone-200/90 bg-white p-5 text-[11px] text-stone-600 space-y-2">
            <div className="font-semibold text-stone-900">
              Confidentialité &amp; conditions d’utilisation
            </div>
            <p>
              Les listes d’invités et données personnelles restent strictement isolées par compte
              utilisateur. Les paiements par Mobile Money et carte sont traités sans conservation
              des numéros de carte bancaire sur Karta Service.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
