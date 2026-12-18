import React, { useState } from 'react';
import {
  CalendarPlus,
  Check,
  Crown,
  Edit3,
  Eye,
  Lock,
  Printer,
  Receipt,
  RefreshCw,
  Shield,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import type {
  CustomDesignRequest,
  CustomRequestStatus,
  DesignProject,
  LocalUserAccount,
  PaymentReceipt,
  PricingGridConfig,
  PrintOrder,
  PrintOrderStatus,
  TemplateItem,
} from '../types/fetecarte.ts';
import { FORMAT_SPECS } from '../data/formats.ts';
import { clonePackForNewDate } from '../utils/studioComposer.ts';

interface WorkspaceAndAdminViewProps {
  mode: 'workspace' | 'admin';
  user: LocalUserAccount | null;
  knownUsers: LocalUserAccount[];
  projects: DesignProject[];
  receipts: PaymentReceipt[];
  printOrders: PrintOrder[];
  customRequests: CustomDesignRequest[];
  templates: TemplateItem[];
  pricingGrid: PricingGridConfig;
  onSaveUserProfile: (firstName: string, phone: string) => Promise<void>;
  onOpenProject: (project: DesignProject) => void;
  onSaveClonedProject: (project: DesignProject) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onUpdateCustomRequestClient: (
    req: CustomDesignRequest,
    status: CustomRequestStatus,
    retouchFeedback?: string
  ) => Promise<void>;
  onAdminUpdatePricing: (grid: PricingGridConfig, code: string) => Promise<void>;
  onAdminToggleTemplate: (id: string, code: string) => Promise<void>;
  onAdminUpdatePrintStatus: (
    id: string,
    status: PrintOrderStatus,
    code: string
  ) => Promise<void>;
  onAdminUpdateCustomStatus: (
    id: string,
    status: CustomRequestStatus,
    note: string,
    code: string
  ) => Promise<void>;
  onOpenPricing: () => void;
}

export const WorkspaceAndAdminView: React.FC<WorkspaceAndAdminViewProps> = ({
  mode,
  user,
  knownUsers,
  projects,
  receipts,
  printOrders,
  customRequests,
  templates,
  pricingGrid,
  onSaveUserProfile,
  onOpenProject,
  onSaveClonedProject,
  onDeleteProject,
  onUpdateCustomRequestClient,
  onAdminUpdatePricing,
  onAdminToggleTemplate,
  onAdminUpdatePrintStatus,
  onAdminUpdateCustomStatus,
  onOpenPricing,
}) => {
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [savedProfileMsg, setSavedProfileMsg] = useState<string | null>(null);

  // Refaire pour une nouvelle date
  const [redateTarget, setRedateTarget] = useState<DesignProject | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newTime, setNewTime] = useState('');
  const [newVenue, setNewVenue] = useState('');

  // Retouches sur mesure côté client
  const [retouchId, setRetouchId] = useState<string | null>(null);
  const [retouchNote, setRetouchNote] = useState('');

  // Admin unlock
  const [adminCode, setAdminCode] = useState('');
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminCustomList, setAdminCustomList] = useState<CustomDesignRequest[]>(
    customRequests
  );
  const [adminPrintList, setAdminPrintList] = useState<PrintOrder[]>(printOrders);
  const [editableGrid, setEditableGrid] = useState<PricingGridConfig>(pricingGrid);
  const [adminToast, setAdminToast] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (firstName.trim().length < 2 || phone.trim().length < 6) return;
    await onSaveUserProfile(firstName.trim(), phone.trim());
    setSavedProfileMsg('Profil sauvegardé durablement dans cet appareil (IndexedDB).');
    setTimeout(() => setSavedProfileMsg(null), 3500);
  };

  const handleConfirmRedate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!redateTarget || !newDate.trim()) return;
    const cloned = clonePackForNewDate(
      redateTarget,
      newDate.trim(),
      newTime.trim(),
      newVenue.trim()
    );
    await onSaveClonedProject(cloned);
    setRedateTarget(null);
    setNewDate('');
    setNewTime('');
    setNewVenue('');
    onOpenProject(cloned);
  };

  const handleAdminUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError(null);
    try {
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: adminCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error || 'Code administrateur incorrect.');
        return;
      }
      setEditableGrid(data.pricing ?? pricingGrid);
      // Fusionner commandes locales et serveur
      const mergedPrints = new Map<string, PrintOrder>();
      [...(data.printOrders ?? []), ...printOrders].forEach((o: PrintOrder) =>
        mergedPrints.set(o.id, o)
      );
      setAdminPrintList(Array.from(mergedPrints.values()));

      const mergedCustom = new Map<string, CustomDesignRequest>();
      [...(data.customRequests ?? []), ...customRequests].forEach(
        (c: CustomDesignRequest) => mergedCustom.set(c.id, c)
      );
      setAdminCustomList(Array.from(mergedCustom.values()));

      setAdminUnlocked(true);
    } catch {
      setAdminError('Impossible de vérifier le code auprès du serveur.');
    }
  };

  if (mode === 'admin') {
    if (!adminUnlocked) {
      return (
        <div className="max-w-md mx-auto py-12">
          <form
            onSubmit={handleAdminUnlock}
            className="rounded-3xl border border-stone-200 bg-white p-7 shadow-lg space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#1F1863] text-amber-300 flex items-center justify-center">
                <Shield className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                  Accès restreint
                </p>
                <h1 className="font-display text-xl font-bold text-stone-900">
                  Espace Administrateur
                </h1>
              </div>
            </div>

            <p className="text-xs text-stone-600">
              Saisissez le code administrateur pour gérer les modèles, les tarifs, les impressions et les demandes sur mesure. (Code par défaut :{' '}
              <code className="font-mono font-bold text-stone-900">FETECARTE2026</code>)
            </p>

            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Code d’accès
              </label>
              <input
                type="password"
                required
                value={adminCode}
                onChange={(e) => setAdminCode(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono"
              />
            </div>

            {adminError && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 rounded-lg p-2.5">
                {adminError}
              </p>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] py-3 text-sm font-bold text-white hover:bg-[#17124A] min-h-[46px]"
            >
              <Lock className="w-4 h-4" />
              Déverrouiller l’administration
            </button>
          </form>
        </div>
      );
    }

    return (
      <div className="space-y-8 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              Administration FêteCarte
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-900">
              Gestion des offres, modèles, impressions & sur-mesure
            </h1>
          </div>
          {adminToast && (
            <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-900">
              {adminToast}
            </span>
          )}
        </div>

        {/* GRILLE TARIFAIRE */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-stone-900">
            Grille tarifaire (FCFA)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Studio Pro · 1 Événement
              </label>
              <input
                type="number"
                value={editableGrid.proEventXof}
                onChange={(e) =>
                  setEditableGrid((g) => ({ ...g, proEventXof: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Studio Pro · Mensuel
              </label>
              <input
                type="number"
                value={editableGrid.proMonthlyXof}
                onChange={(e) =>
                  setEditableGrid((g) => ({
                    ...g,
                    proMonthlyXof: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Service Sur Mesure
              </label>
              <input
                type="number"
                value={editableGrid.customServiceXof}
                onChange={(e) =>
                  setEditableGrid((g) => ({
                    ...g,
                    customServiceXof: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Frais de livraison
              </label>
              <input
                type="number"
                value={editableGrid.deliveryFeeXof}
                onChange={(e) =>
                  setEditableGrid((g) => ({
                    ...g,
                    deliveryFeeXof: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await onAdminUpdatePricing(editableGrid, adminCode);
              setAdminToast('Grille tarifaire mise à jour.');
            }}
            className="rounded-xl bg-[#1F1863] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#17124A]"
          >
            Enregistrer les tarifs
          </button>
        </section>

        {/* COMMANDES SUR MESURE */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-stone-900">
            Commandes sur mesure ({adminCustomList.length})
          </h2>
          {adminCustomList.length === 0 ? (
            <p className="text-xs text-stone-500">Aucune demande sur mesure pour le moment.</p>
          ) : (
            <div className="space-y-3">
              {adminCustomList.map((reqItem) => (
                <div
                  key={reqItem.id}
                  className="rounded-xl border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-stone-900">
                      {reqItem.title} ·{' '}
                      <span className="text-[#B45309]">{reqItem.userName}</span>
                    </p>
                    <p className="text-xs text-stone-600">{reqItem.details}</p>
                    {reqItem.retouchFeedback && (
                      <p className="text-xs font-semibold text-amber-800">
                        Retouche client : {reqItem.retouchFeedback}
                      </p>
                    )}
                  </div>
                  <select
                    value={reqItem.status}
                    onChange={async (e) => {
                      const nextStatus = e.target.value as CustomRequestStatus;
                      await onAdminUpdateCustomStatus(
                        reqItem.id,
                        nextStatus,
                        reqItem.designerNote ?? 'Maquette mise à jour par le Studio.',
                        adminCode
                      );
                      setAdminCustomList((list) =>
                        list.map((c) =>
                          c.id === reqItem.id ? { ...c, status: nextStatus } : c
                        )
                      );
                      setAdminToast(`Demande « ${reqItem.title} » → ${nextStatus}`);
                    }}
                    className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-bold"
                  >
                    <option value="Reçue">Reçue</option>
                    <option value="En conception">En conception</option>
                    <option value="À valider">À valider</option>
                    <option value="Terminée">Terminée</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* COMMANDES D'IMPRESSION */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-stone-900">
            Commandes d’impression ({adminPrintList.length})
          </h2>
          {adminPrintList.length === 0 ? (
            <p className="text-xs text-stone-500">Aucune commande d’impression enregistrée.</p>
          ) : (
            <div className="space-y-3">
              {adminPrintList.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="text-xs space-y-1">
                    <p className="text-sm font-bold text-stone-900">
                      {order.quantity}× {order.projectTitle}
                    </p>
                    <p className="text-stone-600">
                      {order.formatLabel} · {order.paper} · {order.finish} ·{' '}
                      <strong className="font-mono">
                        {order.totalXof.toLocaleString('fr-FR')} FCFA
                      </strong>
                    </p>
                  </div>
                  <select
                    value={order.status}
                    onChange={async (e) => {
                      const nextSt = e.target.value as PrintOrderStatus;
                      await onAdminUpdatePrintStatus(order.id, nextSt, adminCode);
                      setAdminPrintList((list) =>
                        list.map((o) =>
                          o.id === order.id ? { ...o, status: nextSt } : o
                        )
                      );
                      setAdminToast(`Impression → ${nextSt}`);
                    }}
                    className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-bold"
                  >
                    <option value="Reçue">Reçue</option>
                    <option value="En impression">En impression</option>
                    <option value="Prête">Prête</option>
                    <option value="Livrée">Livrée</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* MODÈLES & UTILISATEURS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-stone-900">
              Modèles standards ({templates.length})
            </h2>
            <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-stone-900">{tpl.title}</p>
                    <p className="text-stone-500">
                      {tpl.occasion} · {tpl.style}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onAdminToggleTemplate(tpl.id, adminCode);
                      setAdminToast(`Visibilité mise à jour pour ${tpl.title}`);
                    }}
                    className={`rounded-lg px-3 py-1.5 font-bold ${
                      tpl.published
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-stone-100 text-stone-600'
                    }`}
                  >
                    {tpl.published ? 'Publié' : 'Masqué'}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-stone-900">
              Utilisateurs locaux enregistrés ({knownUsers.length})
            </h2>
            {knownUsers.length === 0 ? (
              <p className="text-xs text-stone-500">
                Aucun profil enregistré sur cet appareil pour l’instant.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 text-xs">
                {knownUsers.map((u) => (
                  <div
                    key={u.id}
                    className="py-2.5 flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-stone-900">{u.firstName}</p>
                      <p className="font-mono text-stone-500">{u.phone}</p>
                    </div>
                    <span className="font-bold uppercase text-[#1F1863]">
                      {u.plan === 'pro' ? 'Studio Pro' : 'Standard'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* PROFIL LOCAL PERSISTÉ DANS INDEXEDDB */}
      <section className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-2">
          <div className="flex items-center gap-2 text-[#1F1863]">
            <User className="w-5 h-5" />
            <span className="text-xs font-bold uppercase tracking-wider">
              Mon compte local FêteCarte
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-stone-900">
            {user ? `Bonjour, ${user.firstName}` : 'Sauvegardez votre profil'}
          </h1>
          <p className="text-xs sm:text-sm text-stone-600">
            Votre prénom, numéro et statut d’offre restent conservés dans cet appareil même si vous fermez la page.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-[#1F1863]">
              {user?.plan === 'pro' ? (
                <>
                  <Crown className="w-3.5 h-3.5 text-amber-600" /> Offre Studio Pro active
                </>
              ) : (
                'Offre Standard (Gratuite)'
              )}
            </span>
            {user?.plan !== 'pro' && (
              <button
                type="button"
                onClick={onOpenPricing}
                className="text-xs font-bold text-[#B45309] hover:underline"
              >
                Passer à Pro →
              </button>
            )}
          </div>
        </div>

        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-bold text-stone-600 mb-1">
              Prénom
            </label>
            <input
              type="text"
              required
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Ex : Mariama"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-stone-600 mb-1">
              Téléphone
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ex : +227 90 12 34 56"
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#1F1863] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#17124A] min-h-[44px]"
          >
            {user ? 'Mettre à jour' : 'Enregistrer mon compte'}
          </button>
          {savedProfileMsg && (
            <p className="sm:col-span-3 text-xs font-semibold text-emerald-700">
              {savedProfileMsg}
            </p>
          )}
        </form>
      </section>

      {/* MES CRÉATIONS + REFAIRE POUR UNE NOUVELLE DATE */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-stone-900">
            Mes créations ({projects.length})
          </h2>
        </div>

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center space-y-2">
            <Sparkles className="w-7 h-7 text-amber-500 mx-auto" />
            <p className="text-sm font-semibold text-stone-700">
              Vous n’avez pas encore de création enregistrée.
            </p>
            <p className="text-xs text-stone-500">
              Personnalisez un modèle gratuit ou lancez FêteCarte Studio pour créer votre première carte.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                    <span>
                      {p.source === 'studio_pro' ? 'Studio Pro' : 'Standard'}
                    </span>
                    <span>{FORMAT_SPECS[p.formatKey].product}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-stone-900 mt-1">
                    {p.title}
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {FORMAT_SPECS[p.formatKey].label} ·{' '}
                    {new Date(p.updatedAt).toLocaleDateString('fr-FR')}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenProject(p)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F1863] py-2 text-xs font-bold text-white hover:bg-[#17124A] min-h-[40px]"
                  >
                    {p.source === 'studio_pro' ? (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Aperçu & Export
                      </>
                    ) : (
                      <>
                        <Edit3 className="w-3.5 h-3.5" /> Modifier
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRedateTarget(p);
                      setNewDate(p.eventDate ?? '');
                      setNewTime(p.eventTime ?? '');
                      setNewVenue(p.eventVenue ?? '');
                    }}
                    title="Refaire pour une nouvelle date"
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-stone-300 px-3 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50 min-h-[40px]"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-[#B45309]" />
                    Nouvelle date
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteProject(p.id)}
                    title="Supprimer"
                    className="rounded-xl border border-stone-200 px-2.5 py-2 text-stone-500 hover:text-red-600 hover:bg-red-50 min-h-[40px]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SUIVI IMPRESSIONS + SUR MESURE + REÇUS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-stone-900 flex items-center gap-2">
            <Printer className="w-5 h-5 text-[#1F1863]" />
            Suivi de mes impressions ({printOrders.length})
          </h2>
          {printOrders.length === 0 ? (
            <p className="text-xs text-stone-500">Aucune commande d’impression en cours.</p>
          ) : (
            <div className="space-y-3">
              {printOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-xl border border-stone-200 p-3.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-stone-900">
                      {o.quantity}× {o.projectTitle}
                    </p>
                    <p className="text-stone-500">
                      {o.paper} · {o.deliveryMode} ·{' '}
                      <span className="font-mono font-bold text-stone-800">
                        {o.totalXof.toLocaleString('fr-FR')} F
                      </span>
                    </p>
                  </div>
                  <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-bold text-[#1F1863]">
                    {o.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-stone-900 flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-[#B45309]" />
            Mes commandes sur mesure ({customRequests.length})
          </h2>
          {customRequests.length === 0 ? (
            <p className="text-xs text-stone-500">Aucune demande sur mesure envoyée.</p>
          ) : (
            <div className="space-y-3">
              {customRequests.map((c) => (
                <div key={c.id} className="rounded-xl border border-stone-200 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-stone-900">{c.title}</p>
                    <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-bold text-[#B45309]">
                      {c.status}
                    </span>
                  </div>
                  {c.designerNote && (
                    <p className="text-stone-600">Note graphiste : {c.designerNote}</p>
                  )}
                  {c.status !== 'Terminée' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void onUpdateCustomRequestClient(c, 'Terminée')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                      >
                        <Check className="w-3.5 h-3.5" /> Valider la maquette
                      </button>
                      <button
                        type="button"
                        onClick={() => setRetouchId(c.id)}
                        className="rounded-lg border border-stone-300 px-3 py-1.5 font-bold text-stone-700"
                      >
                        Demander des retouches
                      </button>
                    </div>
                  )}
                  {retouchId === c.id && (
                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={retouchNote}
                        onChange={(e) => setRetouchNote(e.target.value)}
                        placeholder="Précisez la retouche souhaitée..."
                        className="flex-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!retouchNote.trim()) return;
                          await onUpdateCustomRequestClient(
                            c,
                            'En conception',
                            retouchNote.trim()
                          );
                          setRetouchId(null);
                          setRetouchNote('');
                        }}
                        className="rounded-lg bg-[#1F1863] px-3 py-1.5 font-bold text-white"
                      >
                        Envoyer
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* REÇUS DE PAIEMENT */}
      {receipts.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
          <h2 className="font-display text-lg font-bold text-stone-900 flex items-center gap-2">
            <Receipt className="w-5 h-5 text-emerald-700" />
            Mes reçus de paiement
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {receipts.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-bold text-stone-900">
                  <span className="font-mono">{r.receiptNumber}</span>
                  <span className="text-emerald-700 uppercase">{r.status}</span>
                </div>
                <p className="text-stone-700">{r.label}</p>
                <p className="font-mono font-bold text-[#1F1863] tabular-nums">
                  {r.amountXof.toLocaleString('fr-FR')} FCFA
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* MODALE REFAIRE POUR UNE NOUVELLE DATE */}
      {redateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4">
          <form
            onSubmit={handleConfirmRedate}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-display text-xl font-bold text-stone-900">
              Refaire pour une nouvelle date
            </h3>
            <p className="text-xs text-stone-600">
              Réutilise toutes les informations et le style de « {redateTarget.title} » en un clic.
            </p>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Nouvelle date *
              </label>
              <input
                type="text"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                placeholder="Ex : Samedi 10 Janvier 2027"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Nouvelle heure
              </label>
              <input
                type="text"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                placeholder="Ex : 19h00"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Lieu (laisser tel quel si inchangé)
              </label>
              <input
                type="text"
                value={newVenue}
                onChange={(e) => setNewVenue(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRedateTarget(null)}
                className="flex-1 rounded-xl border border-stone-300 py-2.5 text-xs font-bold text-stone-700"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#1F1863] py-2.5 text-xs font-bold text-white"
              >
                Régénérer en 1 clic
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
