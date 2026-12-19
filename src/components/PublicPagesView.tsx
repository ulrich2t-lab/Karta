import React, { useEffect, useState } from 'react';
import { CheckCircle2, MailOpen } from 'lucide-react';
import type { DesignProject } from '../types/karta.ts';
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
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [attending, setAttending] = useState(true);
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const fromFs = await dataRepository.getPublicInvitation(invitationId);
      if (active && fromFs) {
        setProject(fromFs.project);
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(`/api/public/invitation/${invitationId}`);
        if (res.ok) {
          const data = (await res.json()) as { invitation?: { project: DesignProject } };
          if (active && data.invitation?.project) {
            setProject(data.invitation.project);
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
    try {
      await dataRepository.submitRsvp(invitationId, { name, phone, attending, message });
      setSubmitted(true);
    } catch {
      try {
        await fetch(`/api/public/invitation/${invitationId}/rsvp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone, attending, message }),
        });
        setSubmitted(true);
      } catch {
        // ignore
      }
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-stone-500">
        Chargement de l’invitation...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <h1 className="font-serif text-xl font-bold">Invitation introuvable</h1>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 min-h-[42px] rounded-lg bg-[#3F434A] px-4 text-xs font-bold text-[#EFE1BD] hover:bg-[#2F3339]"
        >
          Retour à Karta Services
        </button>
      </div>
    );
  }

  return (
    <div
      className="mx-auto max-w-xl space-y-6 rounded-2xl border border-[#DDD6C8] p-6 text-center"
      style={{ background: '#EFEAE0' }}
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
            className="mt-6 min-h-[46px] rounded-lg px-6 text-sm font-bold text-[#2B2E34]"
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
                <h2 className="font-serif text-lg font-bold text-[#2B2E34]">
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
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-lg bg-[#3F434A] text-xs font-bold text-[#EFE1BD] hover:bg-[#2F3339]"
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
        className="text-xs font-semibold text-[#5C616A] underline hover:text-[#2B2E34]"
      >
        Créer la vôtre sur Karta Services
      </button>
    </div>
  );
};
