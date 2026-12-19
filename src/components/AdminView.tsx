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

  useEffect(() => {
    if (!allowed) return;
    void dataRepository.adminListUsers().then(setUsers);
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

  return (
    <div className="space-y-6 pb-16">
      <div className="border-b border-stone-200 pb-4">
        <h1 className="font-serif text-3xl font-bold text-[#0F0E12]">Administration Karta Services</h1>
        <p className="text-sm text-stone-600">
          Gestion de la grille tarifaire (EUR converti automatiquement), des modèles ({templates.length}) et des comptes.
        </p>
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
          <div className="max-h-[260px] overflow-y-auto divide-y divide-stone-100 text-xs">
            {users.map((u) => (
              <div key={u.uid} className="flex items-center justify-between py-2">
                <div>
                  <div className="font-semibold">{u.firstName}</div>
                  <div className="text-stone-500">{u.email}</div>
                </div>
                <span className={u.plan === 'pro' ? 'font-bold text-amber-700' : 'text-stone-500'}>
                  {u.plan.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
