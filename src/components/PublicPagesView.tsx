import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Mail,
  MailOpen,
  MessageCircle,
  Phone,
  Ticket,
} from 'lucide-react';
import type { DesignProject } from '../types/karta.ts';
import { formatMoney } from '../data/offers.ts';
import { buildWhatsAppTextUrl } from '../utils/shareUtils.ts';
import { dataRepository } from '../utils/dataRepository.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface PublicPagesViewProps {
  invitationId: string;
  onExit: () => void;
}

export const PublicPagesView: React.FC<PublicPagesViewProps> = ({ invitationId, onExit }) => {
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<DesignProject | null>(null);
  const [opened, setOpened] = useState(false);
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [attending, setAttending] = useState(true);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [rsvpError, setRsvpError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const fromFs = await dataRepository.getPublicInvitation(invitationId);
      if (active && fromFs) {
        setProject(fromFs.project);
        const firstTier = fromFs.project.ticketPromo?.tiers?.[0]?.id;
        if (firstTier) setSelectedTierId(firstTier);
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`/api/public/invitation/${invitationId}`);
        if (res.ok) {
          const data = (await res.json()) as { invitation?: { project: DesignProject } };
          if (active && data.invitation?.project) {
            setProject(data.invitation.project);
            const firstTier = data.invitation.project.ticketPromo?.tiers?.[0]?.id;
            if (firstTier) setSelectedTierId(firstTier);
          }
        }
      } catch {
        // ignore
      }
      if (active) setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [invitationId]);

  const handleRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const promo = project?.ticketPromo;
    const chosenTier = promo?.tiers.find((tr) => tr.id === selectedTierId);
    const composedMessage =
      promo?.enabled && chosenTier
        ? `[${chosenTier.label} - ${formatMoney(chosenTier.price, promo.currency, 'fr')}] ${message}`.trim()
        : message;
    setRsvpError(null);
    try {
      await dataRepository.submitRsvp(invitationId, {
        name,
        phone,
        attending,
        message: composedMessage,
      });
      setSubmitted(true);
    } catch {
      try {
        const res = await fetch(`/api/public/invitation/${invitationId}/rsvp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone, attending, message: composedMessage }),
        });
        if (!res.ok) throw new Error('RSVP failed');
        setSubmitted(true);
      } catch {
        setRsvpError('Impossible d’envoyer votre réponse pour le moment. Vérifiez votre connexion.');
      }
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-stone-500">
        Chargement...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <h1 className="font-serif text-xl font-bold">Page introuvable</h1>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 min-h-[42px] rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A]"
        >
          Retour à Karta Services
        </button>
      </div>
    );
  }

  // Dedicated Direct-to-Creator Ticket Marketing & Reservation Page
  if (project.type === 'ticket' && project.ticketPromo?.enabled) {
    const promo = project.ticketPromo;
    const chosenTier = promo.tiers.find((tr) => tr.id === selectedTierId) ?? promo.tiers[0];
    const buyMessage = [
      `Bonjour, je souhaite réserver un ticket pour : ${project.title}`,
      chosenTier
        ? `Catégorie choisie : ${chosenTier.label} (${formatMoney(chosenTier.price, promo.currency, 'fr')})`
        : '',
      name.trim() ? `Nom : ${name.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return (
      <div
        className="mx-auto max-w-2xl space-y-6 rounded-2xl p-5 sm:p-8 text-[#FAF6EE]"
        style={{ background: '#0F0E12' }}
      >
        <div className="space-y-2 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#E6BE68]">
            <Ticket className="h-3.5 w-3.5" />
            Vente directe auprès de l’organisateur
          </div>
          <h1 className="font-serif text-2xl font-bold sm:text-3xl">
            {promo.headline || project.title}
          </h1>
          {(project.eventDate || project.eventVenue) && (
            <p className="text-xs text-stone-300">
              {[project.eventDate, project.eventTime, project.eventVenue]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>

        <div className="mx-auto w-full max-w-[520px]">
          <DesignPreviewCard
            title={project.title}
            palette={project.palette}
            elements={project.elements}
            widthCm={project.widthCm}
            heightCm={project.heightCm}
            type={project.type}
            language={project.language}
            metallicFoil={project.metallicFoil}
          />
        </div>

        {promo.description && (
          <p className="mx-auto max-w-lg text-center text-sm leading-relaxed text-stone-300">
            {promo.description}
          </p>
        )}

        {promo.tiers.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {promo.tiers.map((tier) => {
              const selected = chosenTier?.id === tier.id;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTierId(tier.id)}
                  className={`rounded-xl border p-4 text-left transition ${
                    selected
                      ? 'border-[#D9A441] bg-[#D9A441]/15'
                      : 'border-white/15 bg-white/5 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-[#F6DA91]">{tier.label}</span>
                    <span className="font-serif text-lg font-bold text-white tabular-nums">
                      {formatMoney(tier.price, promo.currency, 'fr')}
                    </span>
                  </div>
                  {tier.seatsInfo && (
                    <div className="mt-1 text-xs text-stone-300">{tier.seatsInfo}</div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Direct contact buttons to buy directly from the creator */}
        <div className="flex flex-wrap justify-center gap-2.5">
          <a
            href={buildWhatsAppTextUrl(buyMessage, promo.creatorWhatsapp || promo.creatorPhone)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[46px] flex-1 min-w-[200px] items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-5 text-sm font-bold text-[#0F0E12] transition hover:bg-[#E7B75A]"
          >
            <MessageCircle className="h-4 w-4" />
            Réserver sur WhatsApp
          </a>
          {promo.creatorPhone && (
            <a
              href={`tel:${promo.creatorPhone.replace(/\s+/g, '')}`}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/5 px-4 text-xs font-bold text-white hover:bg-white/10"
            >
              <Phone className="h-4 w-4" />
              Appeler
            </a>
          )}
          {promo.creatorEmail && (
            <a
              href={`mailto:${promo.creatorEmail}?subject=${encodeURIComponent(
                `Réservation : ${project.title}`
              )}&body=${encodeURIComponent(buyMessage)}`}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/5 px-4 text-xs font-bold text-white hover:bg-white/10"
            >
              <Mail className="h-4 w-4" />
              E-mail
            </a>
          )}
        </div>

        {/* Optional direct booking request form */}
        <div className="rounded-xl bg-white p-5 text-left text-[#0F0E12]">
          {submitted ? (
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
              Votre demande a bien été transmise au créateur.
            </div>
          ) : (
            <form onSubmit={handleRsvp} className="space-y-3">
              <h2 className="font-serif text-lg font-bold text-[#0F0E12]">
                Laisser une demande de réservation
              </h2>
              <input
                type="text"
                required
                placeholder="Votre nom complet"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-stone-300 px-3 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Votre téléphone ou WhatsApp"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-stone-300 px-3 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Nombre de places souhaitées ou précision (optionnel)"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-lg border border-stone-300 p-2.5 text-sm"
              />
              {rsvpError && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {rsvpError}
                </p>
              )}
              <button
                type="submit"
                className="min-h-[44px] w-full rounded-lg bg-[#0F0E12] text-xs font-bold text-[#F2CE7A]"
              >
                Envoyer ma demande au créateur
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-[11px] text-stone-400">
          Vente et paiement directement auprès de l’organisateur — billet avec QR code scannable.
        </p>

        <div className="text-center">
          <button
            type="button"
            onClick={onExit}
            className="text-xs font-semibold text-stone-400 underline"
          >
            Créer la vôtre sur Karta Services
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="mx-auto max-w-xl space-y-6 rounded-2xl p-6 text-center"
      style={{ background: '#0F0E12' }}
    >
      {!opened ? (
        <div
          className="flex flex-col items-center justify-center rounded-xl border-2 px-6 py-16 text-white"
          style={{
            borderColor: project.palette.accent,
            background: project.palette.background,
          }}
        >
          <MailOpen className="h-12 w-12" style={{ color: project.palette.accent }} />
          <h1
            className="mt-4 font-serif text-2xl font-bold"
            style={{ color: project.palette.textPrimary }}
          >
            {project.eventNames || project.title}
          </h1>
          <button
            type="button"
            onClick={() => setOpened(true)}
            className="mt-6 min-h-[46px] rounded-lg px-6 text-sm font-bold text-[#0F0E12]"
            style={{ backgroundColor: project.palette.accent }}
          >
            Ouvrir l’invitation
          </button>
        </div>
      ) : (
        <>
          <div className="mx-auto max-w-[340px]">
            <DesignPreviewCard
              title={project.title}
              palette={project.palette}
              elements={project.elements}
              widthCm={project.widthCm}
              heightCm={project.heightCm}
              type={project.type}
              language={project.language}
              metallicFoil={project.metallicFoil}
            />
          </div>

          <div className="rounded-xl bg-white p-5 text-left">
            {submitted ? (
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
                Merci ! Votre réponse a été transmise.
              </div>
            ) : (
              <form onSubmit={handleRsvp} className="space-y-3">
                <h2 className="font-serif text-lg font-bold text-[#0F0E12]">
                  Confirmer votre présence (RSVP)
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Votre nom"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-stone-300 px-3 text-sm"
                />
                <input
                  type="text"
                  placeholder="Téléphone (optionnel)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-stone-300 px-3 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAttending(true)}
                    className={`min-h-[38px] flex-1 rounded-lg border text-xs font-bold ${
                      attending
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                        : 'border-stone-200'
                    }`}
                  >
                    Présent(e)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttending(false)}
                    className={`min-h-[38px] flex-1 rounded-lg border text-xs font-bold ${
                      !attending
                        ? 'border-rose-700 bg-rose-50 text-rose-800'
                        : 'border-stone-200'
                    }`}
                  >
                    Absent(e)
                  </button>
                </div>
                <textarea
                  rows={2}
                  placeholder="Un petit mot (optionnel)"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 p-2.5 text-sm"
                />
                {rsvpError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {rsvpError}
                  </p>
                )}
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-[#0F0E12] text-xs font-bold text-[#F2CE7A]"
                >
                  Envoyer ma réponse
                </button>
              </form>
            )}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={onExit}
        className="text-xs font-semibold text-stone-400 underline"
      >
        Créer la vôtre sur Karta Services
      </button>
    </div>
  );
};
