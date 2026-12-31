import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Download,
  Globe,
  LayoutGrid,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  XCircle,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import type { CurrencyCode, PricingConfig, TemplateItem, UserProfile } from '../types/karta.ts';
import { dataRepository, isVerifiedAdmin } from '../utils/dataRepository.ts';
import { testFirestoreConnection } from '../utils/firebase.ts';
import { CURRENCY_SPECS, convertFromEur, formatMoney } from '../data/offers.ts';

interface AdminViewProps {
  user: UserProfile | null;
  pricing: PricingConfig;
  templates: TemplateItem[];
  onPricingUpdated: (next: PricingConfig) => void;
  onOpenCatalog?: () => void;
  onSignOut?: () => Promise<void> | void;
}

type AdminTab = 'checks' | 'pricing' | 'users' | 'templates';

interface CheckResult {
  id: string;
  label: string;
  status: 'ok' | 'warn' | 'error' | 'pending';
  detail: string;
}

const PREVIEW_CURRENCIES: CurrencyCode[] = ['EUR', 'XOF', 'USD', 'CAD', 'GBP', 'MAD'];

export const AdminView: React.FC<AdminViewProps> = ({
  user,
  pricing,
  templates,
  onPricingUpdated,
  onOpenCatalog,
  onSignOut,
}) => {
  const allowed = isVerifiedAdmin(user);
  const [activeTab, setActiveTab] = useState<AdminTab>('checks');
  const [draft, setDraft] = useState<PricingConfig>(pricing);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'pro' | 'standard'>('all');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingPricing, setSavingPricing] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const [tplFilter, setTplFilter] = useState<'all' | 'invitation' | 'ticket' | 'remerciement'>('all');
  const [tplSearch, setTplSearch] = useState('');

  const [checks, setChecks] = useState<CheckResult[]>([]);
  const [checking, setChecking] = useState(false);
  const [lastCheckAt, setLastCheckAt] = useState<string | null>(null);

  useEffect(() => {
    setDraft(pricing);
  }, [pricing]);

  const showToast = (msg: string) => {
    setSavedMsg(msg);
    setSaveError(null);
    window.setTimeout(() => setSavedMsg(null), 3200);
  };

  const loadUsers = useCallback(async () => {
    if (!allowed) return;
    setUsersLoading(true);
    setUserError(null);
    try {
      const list = await dataRepository.adminListUsers();
      setUsers(list);
    } catch (err) {
      setUserError(
        err instanceof Error ? err.message : 'Impossible de charger la liste des utilisateurs.'
      );
    } finally {
      setUsersLoading(false);
    }
  }, [allowed]);

  const runAllChecks = useCallback(async () => {
    if (!allowed) return;
    setChecking(true);
    const next: CheckResult[] = [];

    // 1. Admin session verification
    next.push({
      id: 'admin',
      label: 'Compte administrateur vérifié',
      status: isVerifiedAdmin(user) ? 'ok' : 'error',
      detail: user?.email
        ? `${user.email} — accès unique vérifié`
        : 'Aucune session administrateur active',
    });

    // 2. Domain check
    const host = typeof window !== 'undefined' ? window.location.hostname : 'inconnu';
    next.push({
      id: 'domain',
      label: 'Domaine actif',
      status: 'ok',
      detail: host,
    });

    // 3. Firestore connection
    try {
      const ok = await testFirestoreConnection();
      next.push({
        id: 'firestore',
        label: 'Base de données Firestore',
        status: ok ? 'ok' : 'error',
        detail: ok
          ? 'Connexion cloud opérationnelle (lecture/écriture autorisées)'
          : 'Impossible de joindre Firestore — vérifiez la connexion ou les règles.',
      });
    } catch (err) {
      next.push({
        id: 'firestore',
        label: 'Base de données Firestore',
        status: 'error',
        detail: err instanceof Error ? err.message : 'Erreur de connexion Firestore',
      });
    }

    // 4. Server ping
    try {
      const res = await fetch('/api/ping');
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; ts?: string };
        next.push({
          id: 'api',
          label: 'Serveur applicatif',
          status: data.ok ? 'ok' : 'warn',
          detail: data.ok ? 'API disponible et réactive' : 'Réponse partielle du serveur',
        });
      } else {
        next.push({
          id: 'api',
          label: 'Serveur applicatif',
          status: 'error',
          detail: `Statut HTTP ${res.status}`,
        });
      }
    } catch {
      next.push({
        id: 'api',
        label: 'Serveur applicatif',
        status: 'error',
        detail: 'Serveur injoignable (/api/ping)',
      });
    }

    // 5. FedaPay readiness
    try {
      const res = await fetch('/api/payments/config', { cache: 'no-store' });
      const rawText = await res.text();
      if (res.ok) {
        let data: { fedapayConfigured?: boolean; fedapayEnv?: string } | null = null;
        try {
          data = JSON.parse(rawText) as { fedapayConfigured?: boolean; fedapayEnv?: string };
        } catch {
          data = null;
        }
        if (!data) {
          next.push({
            id: 'fedapay',
            label: 'Paiement FedaPay (Mobile Money & Cartes)',
            status: 'error',
            detail: 'Réponse non-JSON sur /api/payments/config (vérifiez le déploiement /api sur Vercel)',
          });
        } else {
          const envLabel = data.fedapayEnv || 'sandbox';
          next.push({
            id: 'fedapay',
            label: 'Paiement FedaPay (Mobile Money & Cartes)',
            status: data.fedapayConfigured ? (envLabel === 'live' ? 'ok' : 'warn') : 'warn',
            detail: data.fedapayConfigured
              ? envLabel === 'live'
                ? 'Actif en mode réel (live)'
                : `Configuré en mode test (${envLabel}) — passez en clé live pour encaisser`
              : 'En attente : ajoutez FEDAPAY_SECRET_KEY (et APP_URL) dans Vercel / Secrets puis redéployez',
          });
        }
      } else {
        next.push({
          id: 'fedapay',
          label: 'Paiement FedaPay (Mobile Money & Cartes)',
          status: 'error',
          detail: `Erreur lors de la vérification (HTTP ${res.status})`,
        });
      }
    } catch {
      next.push({
        id: 'fedapay',
        label: 'Paiement FedaPay (Mobile Money & Cartes)',
        status: 'error',
        detail: 'Impossible de vérifier la configuration de paiement',
      });
    }

    // 6. Bootstrap / rédaction assistée
    try {
      const res = await fetch('/api/bootstrap', { cache: 'no-store' });
      const rawText = await res.text();
      if (res.ok) {
        let data: { templates?: unknown[]; geminiConfigured?: boolean } | null = null;
        try {
          data = JSON.parse(rawText) as { templates?: unknown[]; geminiConfigured?: boolean };
        } catch {
          data = null;
        }
        if (!data) {
          next.push({
            id: 'bootstrap',
            label: 'Catalogue serveur & rédaction assistée',
            status: 'error',
            detail: 'Réponse non-JSON sur /api/bootstrap (vérifiez le déploiement /api sur Vercel)',
          });
        } else {
          const srvCount = Array.isArray(data.templates) ? data.templates.length : 0;
          next.push({
            id: 'bootstrap',
            label: 'Catalogue serveur & rédaction assistée',
            status: data.geminiConfigured ? 'ok' : 'warn',
            detail: data.geminiConfigured
              ? `${srvCount} modèle(s) synchronisés · rédaction assistée active`
              : `${srvCount} modèle(s) synchronisés · ajoutez GEMINI_API_KEY (différente de FedaPay) dans Vercel / Secrets puis redéployez`,
          });
        }
      } else {
        next.push({
          id: 'bootstrap',
          label: 'Catalogue serveur & rédaction assistée',
          status: 'error',
          detail: `Impossible de lire /api/bootstrap (HTTP ${res.status})`,
        });
      }
    } catch {
      next.push({
        id: 'bootstrap',
        label: 'Catalogue serveur & rédaction assistée',
        status: 'error',
        detail: 'Erreur réseau lors de la lecture du catalogue serveur',
      });
    }

    setChecks(next);
    setLastCheckAt(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    setChecking(false);
  }, [allowed, user]);

  useEffect(() => {
    if (!allowed) return;
    void loadUsers();
    void runAllChecks();
  }, [allowed, loadUsers, runAllChecks]);

  const stats = useMemo(() => {
    const proCount = users.filter((u) => u.plan === 'pro').length;
    const standardCount = users.length - proCount;
    const activeTemplates = templates.filter((t) => t.published).length;
    return { totalUsers: users.length, proCount, standardCount, activeTemplates };
  }, [users, templates]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter !== 'all' && u.plan !== userFilter) return false;
      if (!q) return true;
      return (
        (u.firstName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  const templateCounts = useMemo(() => {
    return {
      all: templates.length,
      invitation: templates.filter((t) => t.type === 'invitation').length,
      ticket: templates.filter((t) => t.type === 'ticket').length,
      remerciement: templates.filter((t) => t.type === 'remerciement').length,
    };
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    const q = tplSearch.trim().toLowerCase();
    return templates.filter((t) => {
      if (tplFilter !== 'all' && t.type !== tplFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.occasion.toLowerCase().includes(q) ||
        t.formatKey.toLowerCase().includes(q) ||
        (t.palette?.luxuryStyle || '').toLowerCase().includes(q)
      );
    });
  }, [templates, tplFilter, tplSearch]);

  if (!allowed) {
    return (
      <div className="mx-auto my-8 max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-stone-400" />
        <h1 className="mt-3 font-serif text-xl font-bold text-[#0F0E12]">
          Accès administrateur réservé
        </h1>
        <p className="mt-1 text-xs text-stone-500">
          Connectez-vous avec le compte administrateur unique vérifié pour accéder aux vérifications et modifications.
        </p>
      </div>
    );
  }

  const handleSavePricing = async () => {
    setSavingPricing(true);
    setSaveError(null);
    const sanitized: PricingConfig = {
      standardMaxSavedProjects: Math.max(1, Math.round(Number(draft.standardMaxSavedProjects) || 2)),
      proEventEur: Math.max(0.5, Number(draft.proEventEur) || 0),
      proMonthlyEur: Math.max(0.5, Number(draft.proMonthlyEur) || 0),
      proAnnualEur: Math.max(1, Number(draft.proAnnualEur) || 0),
    };
    try {
      await dataRepository.savePricingConfig(sanitized);
      setDraft(sanitized);
      onPricingUpdated(sanitized);
      showToast('Grille tarifaire et limites enregistrées dans Firestore.');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Erreur lors de la sauvegarde de la grille.'
      );
    } finally {
      setSavingPricing(false);
    }
  };

  const handleToggleUserPlan = async (
    target: UserProfile,
    nextPlan: 'standard' | 'pro',
    days?: number
  ) => {
    setBusyUid(target.uid);
    try {
      await dataRepository.adminSetUserPlan(target.uid, nextPlan, days);
      const nextExpiry =
        nextPlan === 'pro' && days
          ? new Date(Date.now() + days * 86400000).toISOString()
          : undefined;
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid ? { ...u, plan: nextPlan, planRenewalAt: nextExpiry } : u
        )
      );
      showToast(
        nextPlan === 'pro'
          ? `${target.firstName || target.email} est passé Pro (${days === 365 ? '1 an' : '30 jours'}).`
          : `${target.firstName || target.email} est repassé Standard.`
      );
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Impossible de modifier ce compte.'
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleExportUsersCsv = () => {
    const header = ['Nom', 'Email', 'Plan', 'Devise', 'Langue', 'Expiration Pro', 'Cree le'];
    const escape = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const rows = filteredUsers.map((u) =>
      [
        u.firstName || '',
        u.email || '',
        u.plan,
        u.currency,
        u.language,
        u.planRenewalAt ? new Date(u.planRenewalAt).toLocaleDateString('fr-FR') : '',
        u.createdAt ? new Date(u.createdAt).toLocaleDateString('fr-FR') : '',
      ]
        .map(escape)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `karta-utilisateurs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusIcon = (s: CheckResult['status']) => {
    if (s === 'ok') return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />;
    if (s === 'warn') return <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />;
    return <XCircle className="h-4 w-4 shrink-0 text-rose-600" />;
  };

  const statusCount = {
    ok: checks.filter((c) => c.status === 'ok').length,
    warn: checks.filter((c) => c.status === 'warn').length,
    error: checks.filter((c) => c.status === 'error').length,
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'checks', label: 'Aperçu & Vérifications', icon: <Activity className="h-4 w-4" /> },
    { id: 'pricing', label: 'Tarifs & Limites', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'users', label: `Utilisateurs (${users.length})`, icon: <Users className="h-4 w-4" /> },
    { id: 'templates', label: `Catalogue (${templates.length})`, icon: <LayoutGrid className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-amber-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Console Administrateur</span>
          </div>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#0F0E12]">
            Administration Karta Services
          </h1>
          <p className="mt-0.5 text-sm text-stone-600">
            Vérification globale en direct et pilotage des tarifs, limites, comptes et modèles.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {user?.email}
          </span>
          {onSignOut && (
            <button
              type="button"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  await onSignOut();
                } finally {
                  setSigningOut(false);
                }
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{signingOut ? 'Déconnexion…' : 'Déconnexion'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Notifications */}
      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
      {saveError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Utilisateurs total
          </div>
          <div className="mt-1 font-serif text-2xl font-bold tabular-nums text-[#0F0E12]">
            {stats.totalUsers}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-[#FAF8F5] p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
            Comptes Pro
          </div>
          <div className="mt-1 font-serif text-2xl font-bold tabular-nums text-[#0F0E12]">
            {stats.proCount}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Comptes Standard
          </div>
          <div className="mt-1 font-serif text-2xl font-bold tabular-nums text-[#0F0E12]">
            {stats.standardCount}
          </div>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
            Modèles actifs
          </div>
          <div className="mt-1 font-serif text-2xl font-bold tabular-nums text-[#0F0E12]">
            {stats.activeTemplates}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 text-xs font-bold transition ${
              activeTab === tab.id
                ? 'bg-[#0F0E12] text-[#F2CE7A]'
                : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: CHECKS */}
      {activeTab === 'checks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-[#0F0E12]">Diagnostic complet de l’application</div>
              <div className="text-xs text-stone-500">
                {lastCheckAt
                  ? `Dernière vérification à ${lastCheckAt} — ${statusCount.ok} OK · ${statusCount.warn} attention · ${statusCount.error} erreur`
                  : 'Lancement des vérifications en cours…'}
              </div>
            </div>
            <button
              type="button"
              disabled={checking}
              onClick={() => void runAllChecks()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Vérification…' : 'Tout vérifier'}</span>
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {checks.map((item) => (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 ${
                  item.status === 'ok'
                    ? 'border-emerald-200/80 bg-white'
                    : item.status === 'warn'
                    ? 'border-amber-200 bg-amber-50/40'
                    : 'border-rose-200 bg-rose-50/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">{statusIcon(item.status)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#0F0E12]">{item.label}</div>
                    <div className="mt-1 break-words text-xs text-stone-600">{item.detail}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-700">
            <div className="flex items-center gap-2 font-bold text-[#0F0E12]">
              <Globe className="h-4 w-4 text-amber-700" />
              <span>Rappel pour la mise en ligne</span>
            </div>
            <p className="mt-1 leading-relaxed text-stone-600">
              Pour activer les encaissements réels, renseignez une clé <span className="font-semibold">FEDAPAY_SECRET_KEY</span> live et votre <span className="font-semibold">APP_URL</span> dans vos Secrets. Les modifications de tarifs et de comptes Pro enregistrées ici s’appliquent immédiatement dans toute l’application.
            </p>
          </div>
        </div>
      )}

      {/* TAB 2: PRICING */}
      {activeTab === 'pricing' && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-2">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#0F0E12]">Tarifs & Limites</h2>
              <p className="text-xs text-stone-500">
                Les prix de référence en EUR sont convertis automatiquement dans toutes les devises.
              </p>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block font-semibold text-stone-800">
                Limite de créations gratuites (Standard)
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={draft.standardMaxSavedProjects}
                  onChange={(e) =>
                    setDraft({ ...draft, standardMaxSavedProjects: Number(e.target.value) })
                  }
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-300 px-3 tabular-nums"
                />
              </label>
              <label className="block font-semibold text-stone-800">
                Pass Événement Pro (EUR)
                <input
                  type="number"
                  min={0.5}
                  step="0.1"
                  value={draft.proEventEur}
                  onChange={(e) => setDraft({ ...draft, proEventEur: Number(e.target.value) })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-300 px-3 tabular-nums"
                />
              </label>
              <label className="block font-semibold text-stone-800">
                Abonnement Mensuel Pro (EUR)
                <input
                  type="number"
                  min={0.5}
                  step="0.1"
                  value={draft.proMonthlyEur}
                  onChange={(e) => setDraft({ ...draft, proMonthlyEur: Number(e.target.value) })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-300 px-3 tabular-nums"
                />
              </label>
              <label className="block font-semibold text-stone-800">
                Abonnement Annuel Pro (EUR)
                <input
                  type="number"
                  min={1}
                  step="1"
                  value={draft.proAnnualEur}
                  onChange={(e) => setDraft({ ...draft, proAnnualEur: Number(e.target.value) })}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-stone-300 px-3 tabular-nums"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={savingPricing}
              onClick={() => void handleSavePricing()}
              className="min-h-[44px] w-full rounded-xl bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800 disabled:opacity-60"
            >
              {savingPricing ? 'Enregistrement…' : 'Enregistrer la grille'}
            </button>
          </div>

          <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 lg:col-span-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#0F0E12]">Aperçu multi-devises en direct</h2>
              <p className="text-xs text-stone-500">
                Ce que vos clients verront selon la devise sélectionnée.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-[11px] font-bold uppercase tracking-wide text-stone-500">
                    <th className="py-2.5 pr-3">Devise</th>
                    <th className="py-2.5 pr-3">Pass Événement</th>
                    <th className="py-2.5 pr-3">Mensuel Pro</th>
                    <th className="py-2.5">Annuel Pro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 tabular-nums">
                  {PREVIEW_CURRENCIES.map((code) => (
                    <tr key={code} className={code === 'EUR' || code === 'XOF' ? 'bg-[#FAF8F5]/70' : ''}>
                      <td className="py-2.5 pr-3 font-bold text-[#0F0E12]">
                        {CURRENCY_SPECS[code].label}
                      </td>
                      <td className="py-2.5 pr-3 text-stone-700">
                        {formatMoney(convertFromEur(draft.proEventEur || 0, code), code, 'fr')}
                      </td>
                      <td className="py-2.5 pr-3 text-stone-700">
                        {formatMoney(convertFromEur(draft.proMonthlyEur || 0, code), code, 'fr')}
                      </td>
                      <td className="py-2.5 font-semibold text-[#0F0E12]">
                        {formatMoney(convertFromEur(draft.proAnnualEur || 0, code), code, 'fr')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: USERS */}
      {activeTab === 'users' && (
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Rechercher un nom ou e-mail…"
                  className="min-h-[38px] w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 text-xs outline-none focus:border-[#0F0E12]"
                />
              </div>
              {(['all', 'pro', 'standard'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setUserFilter(f)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                    userFilter === f
                      ? 'bg-[#0F0E12] text-[#F2CE7A]'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {f === 'all' ? 'Tous' : f === 'pro' ? 'Pro' : 'Standard'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={usersLoading}
                onClick={() => void loadUsers()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                <span>Actualiser</span>
              </button>
              <button
                type="button"
                disabled={filteredUsers.length === 0}
                onClick={handleExportUsersCsv}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F0E12] px-3 text-xs font-bold text-[#F2CE7A] hover:bg-stone-800 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {userError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {userError}
            </div>
          )}

          <div className="max-h-[420px] divide-y divide-stone-100 overflow-y-auto text-xs">
            {filteredUsers.length === 0 ? (
              <div className="py-8 text-center text-stone-500">
                {usersLoading ? 'Chargement des comptes…' : 'Aucun compte ne correspond à votre recherche.'}
              </div>
            ) : (
              filteredUsers.map((u) => (
                <div key={u.uid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-bold text-[#0F0E12]">
                        {u.firstName || 'Client'}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider ${
                          u.plan === 'pro' ? 'text-amber-700' : 'text-stone-400'
                        }`}
                      >
                        {u.plan}
                      </span>
                    </div>
                    <div className="truncate text-stone-500">{u.email}</div>
                    {u.plan === 'pro' && u.planRenewalAt && (
                      <div className="mt-0.5 text-[11px] text-amber-800">
                        Expire le {new Date(u.planRenewalAt).toLocaleDateString('fr-FR')}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {u.plan === 'pro' ? (
                      <>
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleToggleUserPlan(u, 'pro', 365)}
                          className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                        >
                          Pro 1 an
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleToggleUserPlan(u, 'standard')}
                          className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                        >
                          Repasser Standard
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleToggleUserPlan(u, 'pro', 30)}
                          className="rounded-lg bg-[#0F0E12] px-2.5 py-1.5 text-[11px] font-bold text-[#F2CE7A] hover:bg-stone-800 disabled:opacity-50"
                        >
                          Pro 30j
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === u.uid}
                          onClick={() => void handleToggleUserPlan(u, 'pro', 365)}
                          className="rounded-lg border border-[#0F0E12] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F0E12] hover:bg-stone-50 disabled:opacity-50"
                        >
                          Pro 1 an
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TEMPLATES */}
      {activeTab === 'templates' && (
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={tplSearch}
                  onChange={(e) => setTplSearch(e.target.value)}
                  placeholder="Filtrer par titre, occasion, style…"
                  className="min-h-[38px] w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 text-xs outline-none focus:border-[#0F0E12]"
                />
              </div>
              {([
                { id: 'all', label: `Tous (${templateCounts.all})` },
                { id: 'invitation', label: `Invitations (${templateCounts.invitation})` },
                { id: 'ticket', label: `Tickets (${templateCounts.ticket})` },
                { id: 'remerciement', label: `Remerciements (${templateCounts.remerciement})` },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTplFilter(item.id)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                    tplFilter === item.id
                      ? 'bg-[#0F0E12] text-[#F2CE7A]'
                      : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {onOpenCatalog && (
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-xs font-bold text-[#0F0E12] hover:bg-stone-50"
              >
                <span>Ouvrir le catalogue</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-[420px] overflow-x-auto overflow-y-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-[11px] font-bold uppercase tracking-wide text-stone-500">
                  <th className="py-2.5 pr-3">Modèle</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Occasion</th>
                  <th className="py-2.5 pr-3">Format</th>
                  <th className="py-2.5 pr-3">Finition</th>
                  <th className="py-2.5 pr-3">Langue</th>
                  <th className="py-2.5">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredTemplates.map((tpl) => (
                  <tr key={tpl.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#0F0E12]">{tpl.title}</td>
                    <td className="py-2.5 pr-3 capitalize text-stone-600">{tpl.type}</td>
                    <td className="py-2.5 pr-3 capitalize text-stone-600">
                      {tpl.occasion.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-3 text-stone-600">{tpl.formatKey.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 pr-3 text-stone-600">
                      {tpl.palette?.luxuryStyle && tpl.palette.luxuryStyle !== 'none'
                        ? tpl.palette.luxuryStyle.replace(/_/g, ' ')
                        : tpl.style.replace(/_/g, ' ')}
                    </td>
                    <td className="py-2.5 pr-3 uppercase text-stone-500">{tpl.language}</td>
                    <td className="py-2.5">
                      <span
                        className={`font-semibold ${
                          tpl.published ? 'text-emerald-700' : 'text-stone-400'
                        }`}
                      >
                        {tpl.published ? 'Publié' : 'Masqué'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
