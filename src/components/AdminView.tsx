import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { PricingConfig, TemplateItem, UserProfile } from '../types/karta.ts';
import { dataRepository, isVerifiedAdmin } from '../utils/dataRepository.ts';

interface AdminViewProps {
  user: UserProfile | null;
  pricing: PricingConfig;
  templates: TemplateItem[];
  onPricingUpdated: (next: PricingConfig) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  user,
  pricing,
  templates,
  onPricingUpdated,
}) => {
  const allowed = isVerifiedAdmin(user);
  const [draft, setDraft] = useState<PricingConfig>(pricing);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [payStatus, setPayStatus] = useState<{
    fedapayConfigured: boolean;
    fedapayEnv: string;
  } | null>(null);

  useEffect(() => {
    if (!allowed) return;
    void dataRepository.adminListUsers().then(setUsers);
    void fetch('/api/payments/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setPayStatus(data);
      })
      .catch(() => undefined);
  }, [allowed]);

  if (!allowed) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-stone-400" />
        <h1 className="mt-3 font-serif text-xl font-bold">Accès administrateur réservé</h1>
        <p className="mt-1 text-xs text-stone-500">
          Connectez-vous avec le compte administrateur vérifié pour gérer les tarifs et les utilisateurs.
        </p>
      </div>
    );
  }

  const handleSave = async () => {
    await dataRepository.savePricingConfig(draft);
    onPricingUpdated(draft);
    setSavedMsg('Grille tarifaire enregistrée.');
    setTimeout(() => setSavedMsg(null), 2500);
  };

  const handleToggleUserPlan = async (target: UserProfile, nextPlan: 'standard' | 'pro', days?: number) => {
    setBusyUid(target.uid);
    try {
      await dataRepository.adminSetUserPlan(target.uid, nextPlan, days);
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.uid ? { ...u, plan: nextPlan } : u))
      );
      setSavedMsg(
        nextPlan === 'pro'
          ? `${target.firstName || target.email} est maintenant Pro.`
          : `${target.firstName || target.email} est repassé en Standard.`
      );
      setTimeout(() => setSavedMsg(null), 3000);
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="border-b border-stone-200 pb-4">
        <h1 className="font-serif text-3xl font-bold text-[#0F0E12]">Administration Karta Services</h1>
        <p className="text-sm text-stone-600">
          Gestion de la grille tarifaire (EUR converti automatiquement), des paiements, des modèles ({templates.length}) et des comptes.
        </p>
      </div>

      {/* FedaPay Readiness */}
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-[#0F0E12]">
              Paiement FedaPay (Mobile Money & Cartes)
            </div>
            <div
              className={`mt-0.5 text-xs font-semibold ${
                payStatus?.fedapayConfigured ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {payStatus?.fedapayConfigured
                ? `Actif — environnement ${payStatus.fedapayEnv}`
                : 'En attente : ajoutez FEDAPAY_SECRET_KEY dans vos Secrets'}
            </div>
          </div>
          <span className="rounded-full bg-stone-100 px-3 py-1 text-[11px] font-semibold text-stone-600">
            XOF · FCFA
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="font-serif text-xl font-bold">Tarifs & Limites</h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="font-semibold">
              Limite créations Standard
              <input
                type="number"
                value={draft.standardMaxSavedProjects}
                onChange={(e) =>
                  setDraft({ ...draft, standardMaxSavedProjects: Number(e.target.value) })
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-300 px-3"
              />
            </label>
            <label className="font-semibold">
              Pass Événement (EUR)
              <input
                type="number"
                step="0.1"
                value={draft.proEventEur}
                onChange={(e) => setDraft({ ...draft, proEventEur: Number(e.target.value) })}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-300 px-3"
              />
            </label>
            <label className="font-semibold">
              Mensuel Pro (EUR)
              <input
                type="number"
                step="0.1"
                value={draft.proMonthlyEur}
                onChange={(e) => setDraft({ ...draft, proMonthlyEur: Number(e.target.value) })}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-300 px-3"
              />
            </label>
            <label className="font-semibold">
              Annuel Pro (EUR)
              <input
                type="number"
                step="1"
                value={draft.proAnnualEur}
                onChange={(e) => setDraft({ ...draft, proAnnualEur: Number(e.target.value) })}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-stone-300 px-3"
              />
            </label>
          </div>
          {savedMsg && <div className="text-xs font-semibold text-emerald-700">{savedMsg}</div>}
          <button
            type="button"
            onClick={() => void handleSave()}
            className="min-h-[42px] rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800"
          >
            Enregistrer la grille
          </button>
        </div>

        <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
          <h2 className="font-serif text-xl font-bold">Utilisateurs ({users.length})</h2>
          <div className="max-h-[300px] overflow-y-auto divide-y divide-stone-100 text-xs">
            {users.map((u) => (
              <div key={u.uid} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{u.firstName || 'Client'}</div>
                  <div className="truncate text-stone-500">{u.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={
                      u.plan === 'pro'
                        ? 'font-bold text-amber-700'
                        : 'font-medium text-stone-500'
                    }
                  >
                    {u.plan.toUpperCase()}
                  </span>
                  {u.plan === 'pro' ? (
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => void handleToggleUserPlan(u, 'standard')}
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                    >
                      Repasser Standard
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => void handleToggleUserPlan(u, 'pro', 30)}
                      className="rounded-lg bg-[#0F0E12] px-2.5 py-1 text-[11px] font-bold text-[#F2CE7A] hover:bg-stone-800 disabled:opacity-50"
                    >
                      Activer Pro (30j)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
