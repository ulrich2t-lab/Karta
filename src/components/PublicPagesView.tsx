import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, MapPin, MessageCircle, QrCode, RefreshCw, Ticket } from 'lucide-react';
import type { DesignProject, EventRecord, PaymentProvider, SecureTicket } from '../types/karta.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface PublicInvitationViewProps {
  projectId: string;
  guestToken?: string;
  onBack: () => void;
}

export const PublicInvitationView: React.FC<PublicInvitationViewProps> = ({
  projectId,
  guestToken,
  onBack,
}) => {
  const [project, setProject] = useState<DesignProject | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [rsvpState, setRsvpState] = useState<'pending' | 'confirmed' | 'declined'>('pending');
  const [tableName, setTableName] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    const qs = guestToken ? `?guest=${encodeURIComponent(guestToken)}` : '';
    fetch(`/api/public/invitation/${encodeURIComponent(projectId)}${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.project) setProject(data.project);
        if (data?.guest) {
          setGuestName(data.guest.name);
          setTableName(data.guest.tableName);
          setRsvpState(data.guest.rsvpStatus);
        }
      })
      .finally(() => setLoading(false));
  }, [projectId, guestToken]);

  const submitRsvp = async (status: 'confirmed' | 'declined') => {
    const resp = await fetch(`/api/public/rsvp/${encodeURIComponent(projectId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: guestName,
        phone: guestPhone,
        status,
        personalToken: guestToken,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setFeedback(data.error ?? 'Veuillez saisir votre nom.');
      return;
    }
    setRsvpState(status);
    setFeedback(
      status === 'confirmed'
        ? 'Votre présence est confirmée. Merci !'
        : 'Votre réponse a bien été enregistrée.'
    );
  };

  if (loading) {
    return <div className="p-10 text-center text-sm text-stone-600">Chargement de l’invitation...</div>;
  }

  if (!project) {
    return (
      <div className="p-10 text-center space-y-3">
        <p className="text-sm text-stone-700">Invitation introuvable.</p>
        <button type="button" onClick={onBack} className="rounded-lg bg-[#141126] px-4 py-2 text-xs text-white">
          Retour à Karta Service
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour à la plateforme
      </button>

      {guestName && (
        <div className="rounded-2xl border border-[#1F1863]/20 bg-[#F3EFE6] px-5 py-4 text-center">
          <div className="text-xs font-semibold text-[#1F1863]">Invitation personnalisée</div>
          <div className="text-lg font-bold text-[#141126] mt-0.5">
            Bienvenue {guestName}
            {tableName ? ` · ${tableName}` : ''}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-stone-200/90 bg-atelier-stage p-4 sm:p-6">
        <DesignPreviewCard
          widthCm={project.widthCm}
          heightCm={project.heightCm}
          language={project.language}
          palette={project.palette}
          elements={project.elements}
          personalizedGuestName={guestToken ? guestName : undefined}
          realisticMockup="table"
        />
      </div>

      <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-stone-900">{project.title}</h2>
            <p className="text-xs text-stone-600 mt-0.5">
              {project.eventDate ?? ''} {project.eventVenue ? `· ${project.eventVenue}` : ''}
            </p>
          </div>
          {project.mapsUrl && (
            <a
              href={project.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 min-h-[40px]"
            >
              <MapPin className="w-4 h-4 text-[#1F1863]" />
              Ouvrir Google Maps
            </a>
          )}
        </div>

        <div className="border-t border-stone-100 pt-4 space-y-3">
          <div className="text-sm font-semibold text-stone-900">
            Confirmer votre présence (RSVP en 1 clic)
          </div>
          {!guestToken && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Votre nom complet"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2.5 text-xs"
              />
              <input
                type="tel"
                placeholder="Téléphone WhatsApp"
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2.5 text-xs"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => submitRsvp('confirmed')}
              className={`rounded-xl py-3 text-xs font-semibold transition-colors min-h-[44px] ${
                rsvpState === 'confirmed'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-[#1F1863] text-white hover:bg-[#16104B]'
              }`}
            >
              Je serai présent(e)
            </button>
            <button
              type="button"
              onClick={() => submitRsvp('declined')}
              className={`rounded-xl py-3 text-xs font-semibold border transition-colors min-h-[44px] ${
                rsvpState === 'declined'
                  ? 'border-rose-700 bg-rose-50 text-rose-800'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              Ne pourra pas venir
            </button>
          </div>

          {feedback && (
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-lg p-3">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {feedback}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface PublicEventCheckoutViewProps {
  eventId: string;
  fedapayConfigured?: boolean;
  onBack: () => void;
}

export const PublicEventCheckoutView: React.FC<PublicEventCheckoutViewProps> = ({
  eventId,
  fedapayConfigured = false,
  onBack,
}) => {
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [provider, setProvider] = useState<PaymentProvider>(
    fedapayConfigured ? 'fedapay' : 'orange_money'
  );
  const [issuedTicket, setIssuedTicket] = useState<SecureTicket | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingFedaPay, setPendingFedaPay] = useState<{
    transactionId: string;
    checkoutUrl: string;
    amountXof: number;
  } | null>(null);

  useEffect(() => {
    fetch(`/api/public/events/${encodeURIComponent(eventId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.event) {
          setEvent(data.event);
          if (data.event.categories[0]) setCategoryId(data.event.categories[0].id);
        }
      });
  }, [eventId]);

  const loadTicketQr = async (ticket: SecureTicket, invoice: string) => {
    setIssuedTicket(ticket);
    setInvoiceNumber(invoice);
    const qrResp = await fetch('/api/qr/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: ticket.qrPayload }),
    });
    if (qrResp.ok) {
      const q = await qrResp.json();
      setQrDataUrl(q.dataUrl);
    }
  };

  const handleBuy = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (provider === 'fedapay') {
        const resp = await fetch('/api/fedapay/create-transaction', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'ticket_purchase',
            eventId,
            categoryId,
            guestName,
            guestPhone,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          setError(data.error ?? 'Impossible d’initialiser le paiement FedaPay.');
          return;
        }
        setPendingFedaPay({
          transactionId: data.transactionId,
          checkoutUrl: data.checkoutUrl,
          amountXof: data.amountXof,
        });
        return;
      }

      const resp = await fetch(`/api/public/events/${encodeURIComponent(eventId)}/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId,
          guestName,
          guestPhone,
          provider,
          phoneOrLast4: guestPhone || 'Mobile Money',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error ?? 'Paiement refusé.');
        return;
      }
      await loadTicketQr(data.ticket, data.payment.invoiceNumber);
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
        setError(data.error ?? 'Impossible de vérifier le paiement FedaPay.');
        return;
      }
      if (data.status === 'approved' && data.ticket && data.payment) {
        setPendingFedaPay(null);
        await loadTicketQr(data.ticket, data.payment.invoiceNumber);
      } else {
        setError(`Statut FedaPay actuel : ${data.status}. Finalisez le paiement puis vérifiez.`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!event) {
    return (
      <div className="p-10 text-center space-y-3">
        <p className="text-sm text-stone-600">Chargement de la billetterie...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour aux événements
      </button>

      <div className="rounded-2xl border border-stone-200/90 bg-white p-6 space-y-4">
        <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#B47914]">
          Billetterie officielle
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">{event.title}</h1>
        <p className="text-sm text-stone-600">{event.description}</p>
        <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600 pt-1">
          <span>
            {event.date} · {event.time}
          </span>
          <span>·</span>
          <span>{event.venue}</span>
          {event.mapsUrl && (
            <a
              href={event.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#1F1863] font-semibold hover:underline"
            >
              <MapPin className="w-3.5 h-3.5" />
              Voir sur Google Maps
            </a>
          )}
        </div>
      </div>

      {issuedTicket ? (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 space-y-4">
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-base">
            <CheckCircle2 className="w-5 h-5" />
            Billet confirmé · Reçu {invoiceNumber}
          </div>
          <div className="rounded-xl bg-[#141126] text-white p-5 flex flex-col sm:flex-row items-center justify-between gap-4 border border-stone-800">
            <div className="space-y-1 text-xs">
              <div className="font-mono text-[#E8B24A] font-bold">{issuedTicket.serial}</div>
              <div className="text-base font-bold">{event.title}</div>
              <div>
                {issuedTicket.guestName} · {issuedTicket.categoryName}
              </div>
              <div className="font-mono text-stone-300 tabular-nums">
                {issuedTicket.priceXof.toLocaleString('fr-FR')} FCFA
              </div>
            </div>
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR Code Billet"
                className="w-32 h-32 rounded-lg bg-white p-1.5"
              />
            ) : (
              <QrCode className="w-24 h-24 text-white" />
            )}
          </div>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `Mon billet Karta Service pour ${event.title} · N° ${issuedTicket.serial}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white"
          >
            <MessageCircle className="w-4 h-4" />
            Envoyer mon reçu sur WhatsApp
          </a>
        </div>
      ) : (
        <form
          onSubmit={handleBuy}
          className="rounded-2xl border border-stone-200/90 bg-white p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-stone-900">Acheter un billet sécurisé</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {event.categories.map((cat) => {
              const remaining = Math.max(0, cat.quota - cat.sold);
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={remaining === 0}
                  onClick={() => setCategoryId(cat.id)}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    categoryId === cat.id
                      ? 'border-[#1F1863] bg-[#F3EFE6]'
                      : 'border-stone-200 hover:bg-stone-50'
                  } disabled:opacity-40`}
                >
                  <div className="text-xs font-semibold text-stone-900">{cat.name}</div>
                  <div className="font-mono text-sm font-bold text-[#1F1863] tabular-nums mt-1">
                    {cat.priceXof.toLocaleString('fr-FR')} FCFA
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5 tabular-nums">{remaining} restant(s)</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              type="text"
              placeholder="Nom complet sur le billet"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-xs min-h-[44px]"
            />
            <input
              required
              type="tel"
              placeholder="Numéro Mobile Money / WhatsApp"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              className="rounded-xl border border-stone-300 px-3.5 py-2.5 text-xs min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 mb-2">
              Mode de paiement
            </label>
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
          </div>

          <p className="text-[11px] text-stone-500">
            Politique de remboursement : remboursement intégral possible jusqu’à 48h avant
            l’événement en cas d’annulation. Aucune donnée bancaire conservée par Karta Service.
          </p>

          {error && <div className="text-xs font-semibold text-rose-700">{error}</div>}

          {pendingFedaPay ? (
            <div className="rounded-xl border border-[#1F1863]/20 bg-[#F3EFE6] p-4 space-y-3">
              <div className="text-xs font-semibold text-[#141126]">
                Transaction FedaPay #{pendingFedaPay.transactionId} ·{' '}
                {pendingFedaPay.amountXof.toLocaleString('fr-FR')} FCFA
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <a
                  href={pendingFedaPay.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] px-4 py-3 text-xs font-semibold text-white hover:bg-[#16104B] min-h-[44px]"
                >
                  <ExternalLink className="w-4 h-4" />
                  Payer via FedaPay
                </a>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleVerifyFedaPay}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs font-semibold text-white hover:bg-emerald-800 min-h-[44px]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Obtenir mon billet QR
                </button>
              </div>
            </div>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] py-3.5 text-sm font-semibold text-white hover:bg-[#16104B] min-h-[48px] disabled:opacity-60 transition-colors"
            >
              <Ticket className="w-4 h-4" />
              {provider === 'fedapay'
                ? 'Payer via FedaPay et recevoir mon billet'
                : 'Payer et recevoir mon billet QR'}
            </button>
          )}
        </form>
      )}
    </div>
  );
};
