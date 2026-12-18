import React, { useEffect, useState } from 'react';
import { Check, MailOpen, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { DesignProject } from '../types/fetecarte.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface PublicInvitationViewProps {
  invitationId: string;
  onExitPublic: () => void;
}

interface PublicInvitationPayload {
  id: string;
  project: DesignProject;
  musicEnabled: boolean;
}

function playGentleChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.07, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
  } catch {
    // Ignore restricted autoplay
  }
}

export const PublicInvitationView: React.FC<PublicInvitationViewProps> = ({
  invitationId,
  onExitPublic,
}) => {
  const [data, setData] = useState<PublicInvitationPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [soundOn, setSoundOn] = useState(true);

  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [attending, setAttending] = useState(true);
  const [rsvpSent, setRsvpSent] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/public/invitation/${encodeURIComponent(invitationId)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Invitation introuvable.');
        return json.invitation as PublicInvitationPayload;
      })
      .then((inv) => {
        if (active) {
          setData(inv);
          setSoundOn(inv.musicEnabled);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Invitation introuvable.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invitationId]);

  const handleRsvp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) return;
    await fetch(`/api/public/invitation/${encodeURIComponent(invitationId)}/rsvp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: guestName.trim(),
        phone: guestPhone.trim(),
        attending,
      }),
    });
    setRsvpSent(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#171449] text-white flex items-center justify-center p-6">
        <p className="text-sm font-semibold">Chargement de votre invitation…</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-lg font-display font-bold text-stone-900">
          {errorMsg || 'Invitation indisponible'}
        </p>
        <button
          type="button"
          onClick={onExitPublic}
          className="rounded-xl bg-[#1F1863] px-5 py-2.5 text-xs font-bold text-white"
        >
          Retourner sur FêteCarte
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#171449] via-[#221A63] to-[#2B1B12] text-white py-8 px-4 flex flex-col items-center justify-center space-y-6">
      <div className="w-full max-w-md flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={onExitPublic}
          className="text-indigo-200 hover:text-white font-semibold"
        >
          ← FêteCarte
        </button>
        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 font-semibold"
        >
          {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          Son {soundOn ? 'ON' : 'OFF'}
        </button>
      </div>

      {!opened ? (
        <button
          type="button"
          onClick={() => {
            setOpened(true);
            if (soundOn) playGentleChime();
          }}
          className="w-full max-w-sm rounded-3xl border border-amber-400/50 bg-white/10 backdrop-blur-md p-8 text-center space-y-5 shadow-2xl hover:scale-[1.02] transition-transform"
        >
          <div className="mx-auto w-16 h-16 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shadow-lg">
            <MailOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
              Vous avez reçu une invitation
            </p>
            <h1 className="font-display text-2xl font-bold">
              {data.project.eventNames || data.project.title}
            </h1>
          </div>
          <p className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-3 text-xs font-bold text-stone-950">
            <Sparkles className="w-4 h-4" />
            Ouvrir l’enveloppe
          </p>
        </button>
      ) : (
        <div className="w-full max-w-md space-y-6">
          <DesignPreviewCard
            title={data.project.title}
            type={data.project.type}
            formatKey={data.project.formatKey}
            widthCm={data.project.widthCm}
            heightCm={data.project.heightCm}
            palette={data.project.palette}
            elements={data.project.elements}
            language={data.project.language}
            goldFoil={data.project.goldFoil}
            maxWidthPx={340}
          />

          <div className="rounded-2xl bg-white text-stone-900 p-5 shadow-xl space-y-3">
            {rsvpSent ? (
              <div className="text-center space-y-2 py-2">
                <Check className="w-7 h-7 text-emerald-600 mx-auto" />
                <p className="font-display text-lg font-bold">
                  Merci ! Votre réponse a été enregistrée.
                </p>
              </div>
            ) : (
              <form onSubmit={handleRsvp} className="space-y-3">
                <p className="font-display text-base font-bold text-stone-900">
                  Confirmer votre présence (RSVP)
                </p>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Votre nom complet *"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <input
                  type="tel"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  placeholder="Votre téléphone (optionnel)"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAttending(true)}
                    className={`rounded-xl border py-2 text-xs font-bold ${
                      attending
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-stone-200 text-stone-600'
                    }`}
                  >
                    Je serai présent(e)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttending(false)}
                    className={`rounded-xl border py-2 text-xs font-bold ${
                      !attending
                        ? 'border-stone-700 bg-stone-100 text-stone-900'
                        : 'border-stone-200 text-stone-600'
                    }`}
                  >
                    Empêché(e)
                  </button>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#1F1863] py-2.5 text-xs font-bold text-white hover:bg-[#17124A] min-h-[44px]"
                >
                  Envoyer ma réponse
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
