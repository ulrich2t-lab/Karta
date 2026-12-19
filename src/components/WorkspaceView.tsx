import React, { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  LogOut,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  CurrencyCode,
  DesignProject,
  MeasureUnit,
  PaymentReceipt,
  SavedGuestList,
  UiLanguage,
  UserProfile,
} from '../types/karta.ts';
import { OCCASION_META } from '../data/formats.ts';
import { CURRENCY_SPECS, formatMoney } from '../data/offers.ts';
import { getPaletteById } from '../data/palettes.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';
import { dataRepository } from '../utils/dataRepository.ts';
import { downloadBlob } from '../utils/shareUtils.ts';

interface WorkspaceViewProps {
  initialTab: 'creations' | 'account';
  user: UserProfile;
  projects: DesignProject[];
  guestLists: SavedGuestList[];
  receipts: PaymentReceipt[];
  lang: UiLanguage;
  currency: CurrencyCode;
  unit: MeasureUnit;
  onUpdatePrefs: (patch: Partial<Pick<UserProfile, 'firstName' | 'language' | 'currency' | 'unit'>>) => Promise<void>;
  onOpenProject: (project: DesignProject) => void;
  onExportProject: (project: DesignProject) => void;
  onDuplicateProject: (project: DesignProject) => Promise<void>;
  onRenameProject: (project: DesignProject, title: string) => Promise<void>;
  onMoveToTrash: (project: DesignProject) => Promise<void>;
  onRestoreFromTrash: (project: DesignProject) => Promise<void>;
  onDeleteForever: (projectId: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenPricing: () => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  initialTab,
  user,
  projects,
  guestLists,
  receipts,
  lang,
  currency,
  unit,
  onUpdatePrefs,
  onOpenProject,
  onExportProject,
  onDuplicateProject,
  onRenameProject,
  onMoveToTrash,
  onRestoreFromTrash,
  onDeleteForever,
  onSignOut,
  onOpenPricing,
}) => {
  const [tab, setTab] = useState<'creations' | 'trash' | 'account'>(initialTab);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'invitation' | 'ticket' | 'remerciement'>('all');
  const [firstName, setFirstName] = useState(user.firstName);
  const [newPassword, setNewPassword] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const activeProjects = useMemo(
    () =>
      projects.filter((p) => {
        if (p.status === 'trashed') return false;
        if (typeFilter !== 'all' && p.type !== typeFilter) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            p.title.toLowerCase().includes(q) ||
            (p.eventGroup || '').toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [projects, typeFilter, search]
  );

  const trashedProjects = useMemo(
    () => projects.filter((p) => p.status === 'trashed'),
    [projects]
  );

  const handleSaveProfile = async () => {
    await onUpdatePrefs({ firstName: firstName.trim() || user.firstName });
    setNotice('Profil mis à jour.');
    setTimeout(() => setNotice(null), 2500);
  };

  const handlePasswordChange = async () => {
    if (newPassword.length < 6) return setNotice('6 caractères minimum.');
    try {
      await dataRepository.changePassword(newPassword);
      setNewPassword('');
      setNotice('Mot de passe mis à jour.');
    } catch {
      setNotice('Reconnectez-vous récemment pour modifier le mot de passe.');
    }
  };

  const handleDownloadData = async () => {
    const json = await dataRepository.exportUserDataJson(user.uid, user);
    downloadBlob(new Blob([json], { type: 'application/json' }), `karta-data-${user.uid.slice(0, 6)}.json`);
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Supprimer définitivement votre compte et toutes vos créations ?')) return;
    await dataRepository.deleteUserAccountAndData(user.uid);
    await onSignOut();
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex gap-1.5">
          {(
            [
              ['creations', `Mes créations (${activeProjects.length})`],
              ['trash', `Corbeille 30j (${trashedProjects.length})`],
              ['account', 'Mon compte'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[40px] rounded-lg px-3.5 text-xs font-bold transition ${
                tab === id
                  ? 'bg-[#0F0E12] text-[#F2CE7A]'
                  : 'border border-stone-200 bg-white text-stone-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="text-xs font-semibold text-stone-600">
          Offre :{' '}
          <span className={user.plan === 'pro' ? 'text-amber-700' : 'text-stone-900'}>
            {user.plan === 'pro' ? 'Karta Studio Pro' : 'Standard (Gratuit)'}
          </span>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
          {notice}
        </div>
      )}

      {tab === 'creations' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
              <input
                type="text"
                placeholder="Rechercher une création..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 text-sm"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'invitation' | 'ticket' | 'remerciement')}
              className="min-h-[42px] rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold"
            >
              <option value="all">Tous types</option>
              <option value="invitation">Invitations</option>
              <option value="ticket">Tickets</option>
              <option value="remerciement">Remerciements</option>
            </select>
          </div>

          {activeProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
              Aucune création enregistrée pour le moment.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeProjects.map((p) => {
                const occLabel = OCCASION_META.find((o) => o.id === p.occasion)?.label[lang] || p.occasion;
                return (
                  <div key={p.id} className="flex flex-col rounded-xl border border-stone-200 bg-white p-3">
                    <div className="flex min-h-[190px] items-center justify-center rounded-lg bg-stone-50 p-3">
                      <div className={p.type === 'ticket' ? 'w-full' : 'w-[70%]'}>
                        <DesignPreviewCard
                          title={p.title}
                          palette={p.palette}
                          elements={p.elements}
                          widthCm={p.widthCm}
                          heightCm={p.heightCm}
                          type={p.type}
                          language={p.language}
                          compact
                          watermark={user.plan !== 'pro'}
                        />
                      </div>
                    </div>
                    <div className="mt-3 space-y-2">
                      <div>
                        <div className="truncate font-bold text-[#0F0E12]">{p.title}</div>
                        <div className="text-xs text-stone-500 tabular-nums">
                          {occLabel} · Modifié le {new Date(p.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenProject(p)}
                          className="min-h-[36px] flex-1 rounded-lg bg-[#0F0E12] px-2 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800"
                        >
                          Ouvrir
                        </button>
                        <button
                          type="button"
                          onClick={() => onExportProject(p)}
                          className="rounded-lg border border-stone-200 p-2 hover:bg-stone-50"
                          title="Télécharger"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextName = window.prompt('Nouveau nom :', p.title);
                            if (nextName?.trim()) void onRenameProject(p, nextName.trim());
                          }}
                          className="rounded-lg border border-stone-200 p-2 hover:bg-stone-50"
                          title="Renommer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDuplicateProject(p)}
                          className="rounded-lg border border-stone-200 p-2 hover:bg-stone-50"
                          title="Dupliquer"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('Déplacer cette création dans la corbeille ?')) {
                              void onMoveToTrash(p);
                            }
                          }}
                          className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                          title="Corbeille"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'trash' && (
        <div className="space-y-3">
          {trashedProjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
              La corbeille est vide. Les éléments supprimés restent récupérables pendant 30 jours.
            </div>
          ) : (
            trashedProjects.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4"
              >
                <div>
                  <div className="font-bold text-[#0F0E12]">{p.title}</div>
                  <div className="text-xs text-stone-500">
                    Supprimé le {p.deletedAt ? new Date(p.deletedAt).toLocaleDateString() : '—'}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void onRestoreFromTrash(p)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-stone-300 px-3 text-xs font-semibold"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restaurer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Supprimer définitivement ce projet ?')) {
                        void onDeleteForever(p.id);
                      }
                    }}
                    className="min-h-[38px] rounded-lg bg-rose-600 px-3 text-xs font-bold text-white"
                  >
                    Supprimer
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'account' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
            <h2 className="font-serif text-xl font-bold">Profil & Préférences</h2>
            <label className="block text-xs font-semibold text-stone-700">
              Prénom
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="mt-1 min-h-[42px] w-full rounded-lg border border-stone-300 px-3 text-sm"
              />
            </label>
            <div className="text-xs text-stone-500">E-mail : {user.email}</div>
            <div className="grid grid-cols-3 gap-2">
              <select
                value={lang}
                onChange={(e) => void onUpdatePrefs({ language: e.target.value as UiLanguage })}
                className="min-h-[40px] rounded-lg border border-stone-300 px-2 text-xs font-semibold"
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </select>
              <select
                value={currency}
                onChange={(e) => void onUpdatePrefs({ currency: e.target.value as CurrencyCode })}
                className="min-h-[40px] rounded-lg border border-stone-300 px-2 text-xs font-semibold"
              >
                {Object.values(CURRENCY_SPECS).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={unit}
                onChange={(e) => void onUpdatePrefs({ unit: e.target.value as MeasureUnit })}
                className="min-h-[40px] rounded-lg border border-stone-300 px-2 text-xs font-semibold"
              >
                <option value="cm">cm</option>
                <option value="in">po (in)</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveProfile()}
              className="min-h-[42px] rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800"
            >
              Enregistrer le profil
            </button>

            <div className="border-t border-stone-200 pt-4 space-y-2">
              <div className="text-xs font-bold text-stone-800">Changer le mot de passe</div>
              <div className="flex gap-2">
                <input
                  type="password"
                  placeholder="Nouveau mot de passe"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="min-h-[40px] flex-1 rounded-lg border border-stone-300 px-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handlePasswordChange()}
                  className="min-h-[40px] rounded-lg border border-stone-300 px-3 text-xs font-bold"
                >
                  Modifier
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold">Abonnement & Reçus</h2>
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="text-xs font-bold text-amber-700 underline"
                >
                  Gérer l’offre
                </button>
              </div>
              {user.planRenewalAt && (
                <div className="text-xs text-stone-600">
                  Échéance / renouvellement : {new Date(user.planRenewalAt).toLocaleDateString()}
                </div>
              )}
              {receipts.length === 0 ? (
                <div className="text-xs text-stone-500">Aucun paiement enregistré.</div>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {receipts.map((r) => (
                    <div key={r.id} className="flex justify-between rounded bg-stone-50 px-3 py-2 tabular-nums">
                      <span className="font-mono">{r.receiptNumber}</span>
                      <span>{formatMoney(r.amount, r.currency, lang)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-2">
              <div className="text-xs font-bold text-stone-800">
                Palettes favorites ({user.favoritePaletteIds.length}) · Listes d’invités ({guestLists.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {user.favoritePaletteIds.map((pid) => {
                  const p = getPaletteById(pid);
                  return (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1 rounded border border-stone-200 px-2 py-1 text-[11px]"
                    >
                      <span className="h-3 w-3 rounded-full" style={{ background: p.background }} />
                      {p.name}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadData()}
                className="min-h-[40px] rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold"
              >
                Télécharger mes données (JSON)
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold"
              >
                <LogOut className="h-3.5 w-3.5" />
                Déconnexion
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteAccount()}
                className="min-h-[40px] rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700"
              >
                Supprimer mon compte
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
