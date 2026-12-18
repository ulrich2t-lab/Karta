import React, { useEffect, useState } from 'react';
import {
  Copy,
  Edit3,
  FileText,
  Lock,
  LogOut,
  Printer,
  Shield,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  AuditLog,
  DesignProject,
  EventRecord,
  PaymentRecord,
  PricingConfig,
  PrintOrder,
  PrintOrderStatus,
  PrintShop,
  PromoCode,
  SupportMessage,
  TemplateItem,
  UserAccount,
} from '../types/karta.ts';

interface LocalAccountVerifier {
  id: string;
  name: string;
  contact: string;
  requestedRole: 'gratuit' | 'imprimerie';
  salt: string;
  verifierHex: string;
}

const LOCAL_ACCOUNT_VERIFIERS_KEY = 'karta_account_verifiers_v1';

async function hashWithSaltHex(salt: string, password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${salt}:${password}`)
    );
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return `${salt}:${password.length}`;
}

function loadLocalVerifiers(): Record<string, LocalAccountVerifier> {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNT_VERIFIERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LocalAccountVerifier>) : {};
  } catch {
    return {};
  }
}

async function saveLocalVerifier(params: {
  id: string;
  name: string;
  contact: string;
  requestedRole: 'gratuit' | 'imprimerie';
  password: string;
}): Promise<void> {
  try {
    const map = loadLocalVerifiers();
    const key = params.contact.trim().toLowerCase();
    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    const verifierHex = await hashWithSaltHex(salt, params.password);
    map[key] = {
      id: params.id,
      name: params.name,
      contact: params.contact.trim(),
      requestedRole: params.requestedRole,
      salt,
      verifierHex,
    };
    localStorage.setItem(LOCAL_ACCOUNT_VERIFIERS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

interface WorkspaceAndAdminViewProps {
  user: UserAccount | null;
  authToken: string | null;
  projects: DesignProject[];
  orders: PrintOrder[];
  payments: PaymentRecord[];
  onAuthSuccess: (token: string, user: UserAccount) => void;
  onLogout: () => void;
  onOpenProjectInEditor: (proj: DesignProject) => void;
  onDuplicateProject: (proj: DesignProject) => void;
  onDeleteProject: (id: string) => Promise<void>;
  onOrderUpdated: (order: PrintOrder) => void;
  onRefreshBootstrap: () => void;
  adminPortalRequested?: boolean;
}

export const WorkspaceAndAdminView: React.FC<WorkspaceAndAdminViewProps> = ({
  user,
  authToken,
  projects,
  orders,
  payments,
  onAuthSuccess,
  onLogout,
  onOpenProjectInEditor,
  onDuplicateProject,
  onDeleteProject,
  onOrderUpdated,
  onRefreshBootstrap,
  adminPortalRequested = false,
}) => {
  const [section, setSection] = useState<'creations' | 'imprimerie' | 'admin'>(
    adminPortalRequested || user?.role === 'admin' ? 'admin' : 'creations'
  );

  useEffect(() => {
    if (adminPortalRequested || user?.role === 'admin') {
      setSection('admin');
    }
  }, [adminPortalRequested, user?.role]);

  // User Login / Register
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [nameInput, setNameInput] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [registerRole, setRegisterRole] = useState<'gratuit' | 'imprimerie'>('gratuit');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Admin auth (First-run claim vs Login)
  const [adminStatus, setAdminStatus] = useState<{
    configured: boolean;
    needsFirstRunClaim: boolean;
  } | null>(null);
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);

  // Admin data
  const [adminData, setAdminData] = useState<{
    stats: {
      usersCount: number;
      projectsCount: number;
      eventsCount: number;
      ticketsCount: number;
      ordersCount: number;
      revenueXof: number;
      conversionsPaidCount: number;
    };
    users: UserAccount[];
    templates: TemplateItem[];
    pricing: PricingConfig;
    promoCodes: PromoCode[];
    payments: PaymentRecord[];
    printOrders: PrintOrder[];
    printShops: PrintShop[];
    events: EventRecord[];
    auditLogs: AuditLog[];
    supportMessages: SupportMessage[];
  } | null>(null);

  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoPct, setNewPromoPct] = useState(15);
  const [newShopName, setNewShopName] = useState('');
  const [newShopCity, setNewShopCity] = useState('');
  const [adminNotice, setAdminNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/admin-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setAdminStatus(d);
      })
      .catch(() => undefined);
  }, []);

  const loadAdminOverview = async (token: string) => {
    const resp = await fetch('/api/admin/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (resp.ok) {
      const data = await resp.json();
      setAdminData(data);
    }
  };

  useEffect(() => {
    if (authToken && user?.role === 'admin' && section === 'admin') {
      loadAdminOverview(authToken);
    }
  }, [authToken, user?.role, section]);

  const handleUserAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthNotice(null);
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const body =
      authMode === 'login'
        ? { contact: contactInput, password: passwordInput }
        : {
            name: nameInput,
            contact: contactInput,
            password: passwordInput,
            requestedRole: registerRole,
          };
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await resp.json();
    if (!resp.ok) {
      // If login failed because serverless storage restarted on Vercel, verify local salted hash
      if (authMode === 'login' && resp.status === 401) {
        const verifiers = loadLocalVerifiers();
        const saved = verifiers[contactInput.trim().toLowerCase()];
        if (saved) {
          const checkHex = await hashWithSaltHex(saved.salt, passwordInput);
          if (checkHex === saved.verifierHex) {
            const restoreResp = await fetch('/api/auth/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name: saved.name,
                contact: saved.contact,
                password: passwordInput,
                requestedRole: saved.requestedRole,
                preserveUserId: saved.id,
              }),
            });
            const restoreData = await restoreResp.json();
            if (restoreResp.ok && restoreData.token && restoreData.user) {
              onAuthSuccess(restoreData.token, restoreData.user);
              setPasswordInput('');
              setAuthNotice('Compte restauré et reconnecté automatiquement.');
              return;
            }
          }
        }
      }
      setAuthError(data.error ?? 'Authentification impossible.');
      return;
    }

    await saveLocalVerifier({
      id: data.user.id,
      name: data.user.name,
      contact: data.user.contact,
      requestedRole: data.user.role === 'imprimerie' ? 'imprimerie' : 'gratuit',
      password: passwordInput,
    });
    onAuthSuccess(data.token, data.user);
    setPasswordInput('');
    if (authMode === 'register') {
      setAuthNotice(
        'Compte créé et sauvegardé : votre session reste active même après actualisation.'
      );
    }
  };

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    const endpoint = adminStatus?.needsFirstRunClaim
      ? '/api/auth/admin-claim'
      : '/api/auth/admin-login';
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: adminPasscode }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setAdminAuthError(data.error ?? 'Accès refusé.');
      return;
    }
    setAdminPasscode('');
    setAdminStatus({ configured: true, needsFirstRunClaim: false });
    onAuthSuccess(data.token, data.user);
    await loadAdminOverview(data.token);
  };

  const handleUpdateOrderStatus = async (orderId: string, status: PrintOrderStatus) => {
    if (!authToken) return;
    const resp = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (resp.ok) {
      const data = await resp.json();
      onOrderUpdated(data.order);
      if (user?.role === 'admin') loadAdminOverview(authToken);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200/80 pb-6">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B47914] mb-1">
            Espace Atelier
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
            Mon espace
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            {user
              ? `${user.name} · Offre ${user.plan.replace('_', ' ')} (${user.contact})`
              : 'Connectez-vous par téléphone ou e-mail pour retrouver vos créations et factures.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`grid gap-1 rounded-xl bg-stone-200/75 p-1 ${
              user?.role === 'admin' || adminPortalRequested ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            <button
              type="button"
              onClick={() => setSection('creations')}
              className={`rounded-lg px-3 py-2 text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
                section === 'creations' ? 'bg-white text-[#1F1863] shadow-sm' : 'text-stone-700 hover:text-stone-900'
              }`}
            >
              Mes créations
            </button>
            <button
              type="button"
              onClick={() => setSection('imprimerie')}
              className={`rounded-lg px-3 py-2 text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
                section === 'imprimerie' ? 'bg-white text-[#1F1863] shadow-sm' : 'text-stone-700 hover:text-stone-900'
              }`}
            >
              Imprimerie
            </button>
            {(user?.role === 'admin' || adminPortalRequested) && (
              <button
                type="button"
                onClick={() => setSection('admin')}
                className={`rounded-lg px-3 py-2 text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
                  section === 'admin' ? 'bg-white text-[#1F1863] shadow-sm' : 'text-stone-700 hover:text-stone-900'
                }`}
              >
                Back-office
              </button>
            )}
          </div>

          {user && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              Déconnexion
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: MES CRÉATIONS & COMPTE */}
      {section === 'creations' && (
        <div className="space-y-6">
          {authNotice && user && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
              {authNotice}
            </div>
          )}
          {!user && (
            <form
              onSubmit={handleUserAuthSubmit}
              className="rounded-2xl border border-stone-200/90 bg-white p-6 max-w-lg space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-stone-900">
                  {authMode === 'login' ? 'Connexion à votre compte' : 'Créer un compte Karta Service'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode((m) => (m === 'login' ? 'register' : 'login'));
                    setAuthError(null);
                  }}
                  className="text-xs font-semibold text-[#1F1863] hover:underline"
                >
                  {authMode === 'login' ? 'Créer un compte' : 'Déjà inscrit ?'}
                </button>
              </div>

              {authMode === 'register' && (
                <>
                  <input
                    required
                    type="text"
                    placeholder="Nom complet ou nom de l'atelier"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-xs min-h-[44px]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegisterRole('gratuit')}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                        registerRole === 'gratuit'
                          ? 'border-[#1F1863] bg-[#F3EFE6] text-[#1F1863]'
                          : 'border-stone-200 text-stone-700'
                      }`}
                    >
                      Particulier / Organisateur
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegisterRole('imprimerie')}
                      className={`rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                        registerRole === 'imprimerie'
                          ? 'border-[#1F1863] bg-[#F3EFE6] text-[#1F1863]'
                          : 'border-stone-200 text-stone-700'
                      }`}
                    >
                      Imprimerie partenaire
                    </button>
                  </div>
                </>
              )}

              <input
                required
                type="text"
                placeholder="Numéro de téléphone ou e-mail"
                value={contactInput}
                onChange={(e) => setContactInput(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-xs min-h-[44px]"
              />
              <input
                required
                type="password"
                placeholder="Mot de passe (6+ caractères)"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-xs min-h-[44px]"
              />

              {authError && <div className="text-xs font-semibold text-rose-700">{authError}</div>}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] py-3 text-sm font-semibold text-white hover:bg-[#16104B] min-h-[48px] transition-colors"
              >
                <UserCheck className="w-4 h-4" />
                {authMode === 'login' ? 'Se connecter' : 'Créer mon compte'}
              </button>
            </form>
          )}

          {user && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
                <h3 className="text-sm font-bold text-stone-900">
                  Projets enregistrés ({projects.length})
                </h3>
                {projects.length === 0 ? (
                  <p className="text-xs text-stone-500">
                    Aucun projet sauvegardé pour le moment. Ouvrez l’éditeur et cliquez sur
                    « Enregistrer ».
                  </p>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {projects.map((p) => (
                      <div
                        key={p.id}
                        className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-stone-900">{p.title}</div>
                          <div className="text-stone-500 tabular-nums">
                            {p.widthCm} × {p.heightCm} cm · {p.language.toUpperCase()} · Mis à jour{' '}
                            {new Date(p.updatedAt).toLocaleDateString('fr-FR')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenProjectInEditor(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE6] px-3 py-1.5 font-semibold text-[#1F1863] hover:bg-stone-200/70"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Ouvrir
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateProject(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 font-medium text-stone-700 hover:bg-stone-50"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProject(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 font-medium text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                  <FileText className="w-4 h-4 text-[#1F1863]" />
                  Historique paiements &amp; factures ({payments.length})
                </div>
                {payments.length === 0 ? (
                  <p className="text-xs text-stone-500">Aucune facture enregistrée.</p>
                ) : (
                  <div className="divide-y divide-stone-100 text-xs">
                    {payments.map((pay) => (
                      <div key={pay.id} className="py-3 space-y-1">
                        <div className="flex items-center justify-between font-semibold text-stone-900">
                          <span className="font-mono">{pay.invoiceNumber}</span>
                          <span className="font-mono tabular-nums">
                            {pay.amountXof.toLocaleString('fr-FR')} FCFA
                          </span>
                        </div>
                        <div className="text-stone-600">{pay.label}</div>
                        <div className="text-stone-400">
                          {pay.provider.replace('_', ' ')} ·{' '}
                          {pay.status === 'refunded' ? 'Remboursé' : 'Confirmé'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: ESPACE IMPRIMERIE PARTENAIRE */}
      {section === 'imprimerie' && (
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-stone-900">
            <Printer className="w-4 h-4 text-[#1F1863]" />
            Portail Imprimerie partenaire
          </div>
          {!user || (user.role !== 'imprimerie' && user.role !== 'admin') ? (
            <p className="text-xs text-stone-600">
              Connectez-vous avec un compte Imprimerie partenaire (ou créez-en un dans « Mes
              créations » en sélectionnant Imprimerie partenaire) pour recevoir les fichiers 300 DPI
              et mettre à jour l’état des commandes.
            </p>
          ) : orders.length === 0 ? (
            <p className="text-xs text-stone-500">Aucune commande à traiter actuellement.</p>
          ) : (
            <div className="divide-y divide-stone-100">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-stone-900">
                      {ord.projectTitle} · {ord.quantity} ex.
                    </div>
                    <div className="text-stone-500">
                      {ord.formatLabel} · {ord.paper} · {ord.finish} · {ord.deliveryMode}
                    </div>
                  </div>
                  <select
                    value={ord.status}
                    onChange={(e) =>
                      handleUpdateOrderStatus(ord.id, e.target.value as PrintOrderStatus)
                    }
                    className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold min-h-[40px]"
                  >
                    <option value="recue">Reçue</option>
                    <option value="en_impression">En impression</option>
                    <option value="prete">Prête</option>
                    <option value="a_retirer">À retirer en boutique</option>
                    <option value="livree">Livrée</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: BACK-OFFICE ADMINISTRATEUR */}
      {section === 'admin' && (
        <div className="space-y-6">
          {user?.role !== 'admin' ? (
            <form
              onSubmit={handleAdminAuth}
              className="rounded-2xl border border-stone-200/90 bg-white p-6 max-w-md space-y-4 shadow-sm"
            >
              <div className="flex items-center gap-2 text-base font-bold text-stone-900">
                <Lock className="w-4 h-4 text-[#1F1863]" />
                {adminStatus?.needsFirstRunClaim
                  ? 'Initialisation du mot de passe Administrateur'
                  : 'Connexion Back-office Administrateur'}
              </div>
              <p className="text-xs text-stone-600">
                {adminStatus?.needsFirstRunClaim
                  ? 'Aucun mot de passe administrateur n’est encore défini. Définissez le mot de passe initial (8+ caractères) pour verrouiller et ouvrir le back-office.'
                  : 'Saisissez le mot de passe administrateur pour accéder à la gestion complète.'}
              </p>
              <input
                required
                type="password"
                minLength={8}
                placeholder="Mot de passe administrateur"
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-xs min-h-[44px]"
              />
              {adminAuthError && (
                <div className="text-xs font-semibold text-rose-700">{adminAuthError}</div>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-[#141126] py-3 text-xs font-semibold text-white hover:bg-[#1F1863] min-h-[44px] transition-colors"
              >
                {adminStatus?.needsFirstRunClaim
                  ? 'Définir le mot de passe et ouvrir'
                  : 'Ouvrir le back-office'}
              </button>
            </form>
          ) : !adminData ? (
            <div className="p-8 text-xs text-stone-500">Chargement du back-office...</div>
          ) : (
            <div className="space-y-6">
              {adminNotice && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-900">
                  {adminNotice}
                </div>
              )}

              {/* KPI Grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-stone-200/90 bg-white p-4">
                  <div className="text-xs text-stone-500">Chiffre d’affaires</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-stone-900 mt-1">
                    {adminData.stats.revenueXof.toLocaleString('fr-FR')} FCFA
                  </div>
                </div>
                <div className="rounded-2xl border border-stone-200/90 bg-white p-4">
                  <div className="text-xs text-stone-500">Inscrits · Conversions payantes</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-[#1F1863] mt-1">
                    {adminData.stats.usersCount} · {adminData.stats.conversionsPaidCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-stone-200/90 bg-white p-4">
                  <div className="text-xs text-stone-500">Événements · Tickets QR</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-stone-900 mt-1">
                    {adminData.stats.eventsCount} · {adminData.stats.ticketsCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-stone-200/90 bg-white p-4">
                  <div className="text-xs text-stone-500">Commandes impression</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {adminData.stats.ordersCount}
                  </div>
                </div>
              </div>

              {/* Pricing & Promo Codes */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
                  <div className="text-sm font-bold text-stone-900">Offres, Prix &amp; Commissions</div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="text-stone-500">Pro Événement (FCFA)</span>
                      <input
                        type="number"
                        value={adminData.pricing.proEventXof}
                        onChange={(e) =>
                          setAdminData({
                            ...adminData,
                            pricing: {
                              ...adminData.pricing,
                              proEventXof: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono tabular-nums"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-stone-500">Mega Pro Événement (FCFA)</span>
                      <input
                        type="number"
                        value={adminData.pricing.megaProEventXof}
                        onChange={(e) =>
                          setAdminData({
                            ...adminData,
                            pricing: {
                              ...adminData.pricing,
                              megaProEventXof: Number(e.target.value),
                            },
                          })
                        }
                        className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono tabular-nums"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!authToken) return;
                      const resp = await fetch('/api/admin/pricing', {
                        method: 'PATCH',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${authToken}`,
                        },
                        body: JSON.stringify(adminData.pricing),
                      });
                      if (resp.ok) {
                        setAdminNotice('Grille tarifaire mise à jour.');
                        onRefreshBootstrap();
                        loadAdminOverview(authToken);
                      }
                    }}
                    className="rounded-xl bg-[#1F1863] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16104B]"
                  >
                    Enregistrer les tarifs
                  </button>
                </div>

                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
                  <div className="text-sm font-bold text-stone-900">Codes de réduction</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Code (ex: TABASKI25)"
                      value={newPromoCode}
                      onChange={(e) => setNewPromoCode(e.target.value)}
                      className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono uppercase"
                    />
                    <input
                      type="number"
                      min={5}
                      max={80}
                      value={newPromoPct}
                      onChange={(e) => setNewPromoPct(Number(e.target.value))}
                      className="w-20 rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!authToken || !newPromoCode.trim()) return;
                        const resp = await fetch('/api/admin/promos', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${authToken}`,
                          },
                          body: JSON.stringify({ code: newPromoCode, discountPct: newPromoPct }),
                        });
                        if (resp.ok) {
                          setNewPromoCode('');
                          loadAdminOverview(authToken);
                        }
                      }}
                      className="rounded-lg bg-[#141126] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1F1863]"
                    >
                      Créer
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {adminData.promoCodes.map((pc) => (
                      <span
                        key={pc.code}
                        className="font-mono rounded-lg bg-[#F6F3EC] px-2.5 py-1 text-stone-800 border border-stone-200/80"
                      >
                        {pc.code} (-{pc.discountPct}%) · {pc.uses} util.
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Templates & Users Management */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-3">
                  <div className="text-sm font-bold text-stone-900">
                    Modèles ({adminData.templates.length})
                  </div>
                  <div className="divide-y divide-stone-100 max-h-64 overflow-y-auto text-xs">
                    {adminData.templates.map((t) => (
                      <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-stone-900">{t.title}</div>
                          <div className="text-stone-500">
                            {t.occasion} · {t.tier} · {t.published ? 'Publié' : 'Masqué'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!authToken) return;
                            await fetch(`/api/admin/templates/${encodeURIComponent(t.id)}`, {
                              method: 'PATCH',
                              headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${authToken}`,
                              },
                              body: JSON.stringify({ published: !t.published }),
                            });
                            onRefreshBootstrap();
                            loadAdminOverview(authToken);
                          }}
                          className="rounded-lg border border-stone-200 px-2.5 py-1 font-medium text-stone-700 hover:bg-stone-50"
                        >
                          {t.published ? 'Masquer' : 'Publier'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-3">
                  <div className="text-sm font-bold text-stone-900">
                    Utilisateurs ({adminData.users.length})
                  </div>
                  <div className="divide-y divide-stone-100 max-h-64 overflow-y-auto text-xs">
                    {adminData.users.map((u) => (
                      <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-stone-900">{u.name}</div>
                          <div className="text-stone-500">
                            {u.contact} · {u.plan}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={u.plan}
                            onChange={async (e) => {
                              if (!authToken) return;
                              await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
                                method: 'PATCH',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${authToken}`,
                                },
                                body: JSON.stringify({ plan: e.target.value }),
                              });
                              loadAdminOverview(authToken);
                            }}
                            className="rounded border border-stone-300 px-2 py-1 text-xs"
                          >
                            <option value="gratuit">Gratuit</option>
                            <option value="pro">Pro</option>
                            <option value="mega_pro">Mega Pro</option>
                          </select>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!authToken) return;
                              await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
                                method: 'PATCH',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${authToken}`,
                                },
                                body: JSON.stringify({ blocked: !u.blocked }),
                              });
                              loadAdminOverview(authToken);
                            }}
                            className={`rounded px-2 py-1 font-medium ${
                              u.blocked
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-rose-50 text-rose-800'
                            }`}
                          >
                            {u.blocked ? 'Débloquer' : 'Bloquer'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Payments & Print Shops */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-3">
                  <div className="text-sm font-bold text-stone-900">
                    Paiements &amp; Rapprochement Mobile Money
                  </div>
                  <div className="divide-y divide-stone-100 max-h-60 overflow-y-auto text-xs">
                    {adminData.payments.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-semibold text-stone-900 tabular-nums">
                            {p.invoiceNumber} · {p.amountXof.toLocaleString('fr-FR')} FCFA
                          </div>
                          <div className="text-stone-500">
                            {p.userName} · {p.provider.replace('_', ' ')} · {p.status}
                          </div>
                        </div>
                        {p.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!authToken) return;
                              await fetch(
                                `/api/admin/payments/${encodeURIComponent(p.id)}/refund`,
                                {
                                  method: 'POST',
                                  headers: { Authorization: `Bearer ${authToken}` },
                                }
                              );
                              loadAdminOverview(authToken);
                            }}
                            className="rounded-lg border border-rose-200 px-2.5 py-1 text-rose-700"
                          >
                            Rembourser
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-3">
                  <div className="text-sm font-bold text-stone-900">Imprimeries partenaires</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Nom imprimerie"
                      value={newShopName}
                      onChange={(e) => setNewShopName(e.target.value)}
                      className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Ville / Quartier"
                      value={newShopCity}
                      onChange={(e) => setNewShopCity(e.target.value)}
                      className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!authToken || !newShopName.trim()) return;
                        await fetch('/api/admin/print-shops', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${authToken}`,
                          },
                          body: JSON.stringify({ name: newShopName, city: newShopCity }),
                        });
                        setNewShopName('');
                        setNewShopCity('');
                        onRefreshBootstrap();
                        loadAdminOverview(authToken);
                      }}
                      className="rounded-lg bg-[#141126] px-3 py-2 text-xs font-semibold text-white"
                    >
                      Ajouter
                    </button>
                  </div>
                  <div className="divide-y divide-stone-100 text-xs">
                    {adminData.printShops.map((s) => (
                      <div key={s.id} className="py-2 flex items-center justify-between">
                        <span>
                          <strong>{s.name}</strong> · {s.city}
                        </span>
                        <span className="font-mono text-stone-600 tabular-nums">
                          {s.ratingAvg}★ · Com. {s.commissionPct}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Audit Logs & Support */}
              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                  <Shield className="w-4 h-4 text-[#1F1863]" />
                  Journal des actions sensibles ({adminData.auditLogs.length})
                </div>
                <div className="divide-y divide-stone-100 max-h-52 overflow-y-auto text-xs">
                  {adminData.auditLogs.map((a) => (
                    <div key={a.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        <strong>{a.action}</strong> — {a.detail} ({a.actor})
                      </span>
                      <span className="font-mono text-stone-400">
                        {new Date(a.createdAt).toLocaleString('fr-FR')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
