import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  LayoutGrid,
  PenTool,
  Printer,
  QrCode,
  User,
} from 'lucide-react';
import { CatalogView } from './components/CatalogView.tsx';
import { templateToProject } from './components/DesignPreviewCard.tsx';
import { EditorView } from './components/EditorView.tsx';
import { EventsAndScanView } from './components/EventsAndScanView.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import {
  HelpAndContactView,
  PricingView,
  PrintOrderView,
} from './components/PrintAndPricingView.tsx';
import {
  PublicEventCheckoutView,
  PublicInvitationView,
} from './components/PublicPagesView.tsx';
import { WorkspaceAndAdminView } from './components/WorkspaceAndAdminView.tsx';
import { INITIAL_TEMPLATES } from './data/templates.ts';
import type {
  DesignProject,
  EventRecord,
  PaymentRecord,
  PricingConfig,
  PrintOrder,
  PrintShop,
  TemplateItem,
  UserAccount,
} from './types/karta.ts';

type AppTab =
  | 'catalog'
  | 'editor'
  | 'events'
  | 'print'
  | 'pricing'
  | 'workspace'
  | 'help';

const VALID_TABS: ReadonlySet<AppTab> = new Set([
  'catalog',
  'editor',
  'events',
  'print',
  'pricing',
  'workspace',
  'help',
]);

const AUTH_TOKEN_KEY = 'karta_auth_token';
const AUTH_USER_KEY = 'karta_auth_user';
const ACTIVE_TAB_KEY = 'karta_active_tab';
const SAVED_PROJECTS_CACHE_KEY = 'karta_saved_projects_cache';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_TAB_KEY) as AppTab | null;
      if (saved && VALID_TABS.has(saved)) return saved;
    } catch {
      // ignore
    }
    return 'catalog';
  });
  const [templates, setTemplates] = useState<TemplateItem[]>(INITIAL_TEMPLATES);
  const [pricing, setPricing] = useState<PricingConfig>({
    proEventXof: 2500,
    proMonthlyXof: 9500,
    megaProEventXof: 7500,
    megaProMonthlyXof: 24000,
    ticketCommissionPct: 5,
    printCommissionPct: 12,
  });
  const [printShops, setPrintShops] = useState<PrintShop[]>([]);
  const [publicEvents, setPublicEvents] = useState<EventRecord[]>([]);
  const [fedapayConfigured, setFedapayConfigured] = useState<boolean>(false);
  const [fedaPayNotice, setFedaPayNotice] = useState<{
    message: string;
    ok: boolean;
    ticketSerial?: string;
    qrDataUrl?: string;
  } | null>(null);

  // Persisted session token & user profile across page refreshes
  const [authToken, setAuthToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<UserAccount | null>(() => {
    try {
      const raw = localStorage.getItem(AUTH_USER_KEY);
      return raw ? (JSON.parse(raw) as UserAccount) : null;
    } catch {
      return null;
    }
  });
  const [savedProjects, setSavedProjects] = useState<DesignProject[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_PROJECTS_CACHE_KEY);
      return raw ? (JSON.parse(raw) as DesignProject[]) : [];
    } catch {
      return [];
    }
  });
  const [orders, setOrders] = useState<PrintOrder[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  // Public shared links (?invite=...&guest=... or ?event=...)
  const [publicInvite, setPublicInvite] = useState<{
    projectId: string;
    guestToken?: string;
  } | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const inv = params.get('invite');
    if (inv) {
      return { projectId: inv, guestToken: params.get('guest') ?? undefined };
    }
    return null;
  });

  const [publicEventId, setPublicEventId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('event');
  });

  const [adminPortalRequested, setAdminPortalRequested] = useState<boolean>(false);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleSecretFooterTap = () => {
    if (tapTimerRef.current !== null) {
      window.clearTimeout(tapTimerRef.current);
    }
    tapCountRef.current += 1;
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      tapTimerRef.current = null;
      setPublicInvite(null);
      setPublicEventId(null);
      setAdminPortalRequested(true);
      setActiveTab('workspace');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      tapTimerRef.current = window.setTimeout(() => {
        tapCountRef.current = 0;
        tapTimerRef.current = null;
      }, 1500);
    }
  };

  // Active draft project with automatic localStorage persistence
  const [activeProject, setActiveProject] = useState<DesignProject>(() => {
    try {
      const cached = localStorage.getItem('karta_active_draft');
      if (cached) return JSON.parse(cached) as DesignProject;
    } catch {
      // ignore
    }
    return templateToProject(INITIAL_TEMPLATES[0]);
  });

  const handleProjectChange = (next: DesignProject) => {
    setActiveProject(next);
    try {
      localStorage.setItem('karta_active_draft', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_TAB_KEY, activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setAdminPortalRequested(false);
    setSavedProjects([]);
    setOrders([]);
    setPayments([]);
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      localStorage.removeItem(SAVED_PROJECTS_CACHE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const fetchBootstrap = useCallback(async () => {
    try {
      const resp = await fetch('/api/bootstrap', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
      });
      if (!resp.ok) return;
      const data = await resp.json();
      if (data.templates?.length) setTemplates(data.templates);
      if (data.pricing) setPricing(data.pricing);
      if (data.printShops) setPrintShops(data.printShops);
      if (data.publicEvents) setPublicEvents(data.publicEvents);
      if (typeof data.fedapayConfigured === 'boolean') {
        setFedapayConfigured(data.fedapayConfigured);
      }
      if (data.user) {
        setUser(data.user);
        try {
          localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
        } catch {
          // ignore
        }
      }
      // Do NOT clear local session automatically on cold-start / transient mismatch;
      // the user stays signed in until they explicitly click "Déconnexion".
    } catch {
      // offline fallback uses initial bundled templates & cached user
    }
  }, [authToken]);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isReturn = params.get('fedapay_return');
    const txId = params.get('id');
    if (!isReturn || !txId) return;

    window.history.replaceState({}, '', window.location.pathname);
    fetch('/api/fedapay/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionId: txId }),
    })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(async ({ ok, d }) => {
        if (!ok) {
          setFedaPayNotice({
            ok: false,
            message: d.error ?? 'Vérification FedaPay impossible.',
          });
          return;
        }
        if (d.status === 'approved') {
          if (d.user) setUser(d.user);
          if (d.payment) setPayments((prev) => [d.payment, ...prev]);
          if (d.order) setOrders((prev) => [d.order, ...prev]);
          let qrDataUrl: string | undefined;
          if (d.ticket?.qrPayload) {
            const qrResp = await fetch('/api/qr/generate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ data: d.ticket.qrPayload }),
            });
            if (qrResp.ok) {
              const q = await qrResp.json();
              qrDataUrl = q.dataUrl;
            }
          }
          setFedaPayNotice({
            ok: true,
            message: d.payment
              ? `Paiement FedaPay confirmé (${d.payment.invoiceNumber}) · ${d.payment.label}`
              : 'Paiement FedaPay confirmé.',
            ticketSerial: d.ticket?.serial,
            qrDataUrl,
          });
        } else {
          setFedaPayNotice({
            ok: false,
            message: `Paiement FedaPay non finalisé (statut : ${d.status}).`,
          });
        }
      })
      .catch(() => {
        setFedaPayNotice({
          ok: false,
          message: 'Erreur réseau lors de la vérification FedaPay.',
        });
      });
  }, []);

  const loadAccountData = useCallback(async (token: string) => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [pResp, oResp, payResp] = await Promise.all([
        fetch('/api/projects', { headers }),
        fetch('/api/orders', { headers }),
        fetch('/api/payments/my', { headers }),
      ]);
      if (pResp.ok) {
        const d = await pResp.json();
        const serverProjects: DesignProject[] = d.projects ?? [];
        let cachedProjects: DesignProject[] = [];
        try {
          const raw = localStorage.getItem(SAVED_PROJECTS_CACHE_KEY);
          cachedProjects = raw ? (JSON.parse(raw) as DesignProject[]) : [];
        } catch {
          cachedProjects = [];
        }
        // Merge server projects with any cached local creations (preserving offline/cold-start saves)
        const serverIds = new Set(serverProjects.map((p) => p.id));
        const mergedProjects = [
          ...serverProjects,
          ...cachedProjects.filter((p) => !serverIds.has(p.id)),
        ];
        setSavedProjects(mergedProjects);
        try {
          localStorage.setItem(SAVED_PROJECTS_CACHE_KEY, JSON.stringify(mergedProjects));
        } catch {
          // ignore
        }
      }
      if (oResp.ok) {
        const d = await oResp.json();
        setOrders(d.orders ?? []);
      }
      if (payResp.ok) {
        const d = await payResp.json();
        setPayments(d.payments ?? []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (authToken) {
      loadAccountData(authToken);
    }
  }, [authToken, loadAccountData]);

  const handleAuthSuccess = (token: string, nextUser: UserAccount) => {
    setAuthToken(token);
    setUser(nextUser);
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(nextUser));
    } catch {
      // ignore
    }
    loadAccountData(token);
  };

  const handleSelectTemplate = (tpl: TemplateItem) => {
    const draft = templateToProject(tpl);
    handleProjectChange(draft);
    setActiveTab('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveToAccount = async (proj: DesignProject) => {
    if (!authToken) {
      setActiveTab('workspace');
      return;
    }
    const resp = await fetch('/api/projects', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(proj),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error ?? 'Erreur d’enregistrement');
    handleProjectChange(data.project);
    setSavedProjects((prev) => {
      const next = [data.project, ...prev.filter((p) => p.id !== data.project.id)];
      try {
        localStorage.setItem(SAVED_PROJECTS_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    await loadAccountData(authToken);
  };

  const handleDuplicateProject = (proj: DesignProject) => {
    const copy: DesignProject = {
      ...proj,
      id: `draft_${Date.now()}`,
      title: `${proj.title} (Copie)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    handleProjectChange(copy);
    setActiveTab('editor');
  };

  const handleDeleteProject = async (id: string) => {
    if (!authToken) return;
    const resp = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (resp.ok || resp.status === 404) {
      setSavedProjects((list) => {
        const next = list.filter((p) => p.id !== id);
        try {
          localStorage.setItem(SAVED_PROJECTS_CACHE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };

  const clearPublicQuery = () => {
    setPublicInvite(null);
    setPublicEventId(null);
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-stone-900">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF9F6]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => {
              clearPublicQuery();
              setActiveTab('catalog');
            }}
            className="text-lg sm:text-xl font-bold tracking-tight text-[#1F1863] font-display whitespace-nowrap shrink-0"
          >
            Karta Service
          </button>

          {/* Zone 2: 5 concise single-line text nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            {(
              [
                { id: 'catalog', label: 'Modèles' },
                { id: 'editor', label: 'Éditeur' },
                { id: 'events', label: 'Événements' },
                { id: 'print', label: 'Impression' },
                { id: 'pricing', label: 'Tarifs' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  clearPublicQuery();
                  setActiveTab(item.id);
                }}
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors duration-150 border-b-2 ${
                  activeTab === item.id && !publicInvite && !publicEventId
                    ? 'border-[#1F1863] text-stone-950 font-semibold'
                    : 'border-transparent hover:text-stone-950'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                clearPublicQuery();
                setActiveTab('workspace');
              }}
              className="rounded-xl bg-[#1F1863] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16104B] transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {user ? user.name.split(' ')[0] : 'Mon espace'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-20 md:pb-12">
        {fedaPayNotice && (
          <div
            className={`mb-6 rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              fedaPayNotice.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <div className="font-bold">{fedaPayNotice.message}</div>
                {fedaPayNotice.ticketSerial && (
                  <div className="font-mono font-semibold">
                    Billet généré : {fedaPayNotice.ticketSerial}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {fedaPayNotice.qrDataUrl && (
                <img
                  src={fedaPayNotice.qrDataUrl}
                  alt="QR Code Billet"
                  className="w-16 h-16 rounded-lg bg-white p-1 border border-emerald-200"
                />
              )}
              <button
                type="button"
                onClick={() => setFedaPayNotice(null)}
                className="text-xs font-semibold underline"
              >
                Fermer
              </button>
            </div>
          </div>
        )}

        {publicInvite ? (
          <PublicInvitationView
            projectId={publicInvite.projectId}
            guestToken={publicInvite.guestToken}
            onBack={clearPublicQuery}
          />
        ) : publicEventId ? (
          <PublicEventCheckoutView
            eventId={publicEventId}
            fedapayConfigured={fedapayConfigured}
            onBack={clearPublicQuery}
          />
        ) : activeTab === 'catalog' ? (
          <CatalogView
            templates={templates}
            onSelectTemplate={handleSelectTemplate}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        ) : activeTab === 'editor' ? (
          <EditorView
            project={activeProject}
            user={user}
            authToken={authToken}
            onChangeProject={handleProjectChange}
            onSaveToAccount={handleSaveToAccount}
            onDuplicateProject={handleDuplicateProject}
            onOpenPrintOrder={(proj) => {
              handleProjectChange(proj);
              setActiveTab('print');
            }}
            onOpenPricing={() => setActiveTab('pricing')}
            onOpenAuth={() => setActiveTab('workspace')}
            onOpenPublicPreview={(projectId, guestToken) =>
              setPublicInvite({ projectId, guestToken })
            }
          />
        ) : activeTab === 'events' ? (
          <EventsAndScanView
            authToken={authToken}
            user={user}
            publicEvents={publicEvents}
            onOpenAuth={() => setActiveTab('workspace')}
            onOpenPublicEvent={(eventId) => setPublicEventId(eventId)}
          />
        ) : activeTab === 'print' ? (
          <PrintOrderView
            project={activeProject}
            printShops={printShops}
            orders={orders}
            authToken={authToken}
            fedapayConfigured={fedapayConfigured}
            onOpenAuth={() => setActiveTab('workspace')}
            onOrderCreated={(ord) => {
              setOrders((prev) => [ord, ...prev]);
              if (authToken) loadAccountData(authToken);
            }}
            onOrderUpdated={(ord) =>
              setOrders((prev) => prev.map((o) => (o.id === ord.id ? ord : o)))
            }
          />
        ) : activeTab === 'pricing' ? (
          <PricingView
            pricing={pricing}
            user={user}
            authToken={authToken}
            fedapayConfigured={fedapayConfigured}
            onOpenAuth={() => setActiveTab('workspace')}
            onOpenTemplate={(templateId) => {
              const matched = templates.find((t) => t.id === templateId) ?? templates[0];
              if (matched) handleSelectTemplate(matched);
            }}
            onOpenEvents={() => setActiveTab('events')}
            onPlanActivated={(updatedUser, payment) => {
              if (updatedUser) {
                setUser(updatedUser);
                try {
                  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updatedUser));
                } catch {
                  // ignore
                }
              }
              setPayments((prev) => [payment, ...prev]);
            }}
          />
        ) : activeTab === 'help' ? (
          <HelpAndContactView />
        ) : (
          <WorkspaceAndAdminView
            user={user}
            authToken={authToken}
            projects={savedProjects}
            orders={orders}
            payments={payments}
            onAuthSuccess={handleAuthSuccess}
            onLogout={handleLogout}
            onOpenProjectInEditor={(proj) => {
              handleProjectChange(proj);
              setActiveTab('editor');
            }}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onOrderUpdated={(ord) =>
              setOrders((prev) => prev.map((o) => (o.id === ord.id ? ord : o)))
            }
            onRefreshBootstrap={fetchBootstrap}
            adminPortalRequested={adminPortalRequested}
          />
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="hidden md:block border-t border-stone-200/80 bg-[#F6F3EC]/70">
        <div className="max-w-7xl mx-auto px-6 py-7 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-600">
          <div className="flex items-center gap-4">
            <span
              onClick={handleSecretFooterTap}
              className="font-semibold text-[#1F1863] font-display select-none py-1 px-1 cursor-default"
            >
              Karta Service
            </span>
            <span aria-hidden="true">·</span>
            <span>Invitations, Tickets QR & Impression 300 DPI</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                clearPublicQuery();
                setActiveTab('pricing');
              }}
              className="hover:text-stone-950 transition-colors whitespace-nowrap shrink-0"
            >
              Tarifs
            </button>
            <button
              type="button"
              onClick={() => {
                clearPublicQuery();
                setActiveTab('help');
              }}
              className="hover:text-stone-950 transition-colors whitespace-nowrap shrink-0"
            >
              Aide & Contact
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Thumb Navigation (< md, <= 15% sticky height cap) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-md border-t border-stone-200 pb-safe">
        <div className="grid grid-cols-5 h-16 items-center">
          {(
            [
              { id: 'catalog', label: 'Modèles', Icon: LayoutGrid },
              { id: 'editor', label: 'Éditeur', Icon: PenTool },
              { id: 'events', label: 'Tickets', Icon: QrCode },
              { id: 'print', label: 'Imprimer', Icon: Printer },
              { id: 'workspace', label: 'Espace', Icon: User },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id && !publicInvite && !publicEventId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  clearPublicQuery();
                  setActiveTab(id);
                }}
                className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                  active ? 'text-[#1F1863]' : 'text-stone-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-1">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile subtle footer */}
      <div className="md:hidden px-4 pb-20 text-center text-xs text-stone-500 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => {
            clearPublicQuery();
            setActiveTab('pricing');
          }}
          className="inline-flex items-center gap-1 py-2 font-medium text-stone-700"
        >
          <CreditCard className="w-3.5 h-3.5" />
          Tarifs
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => {
            clearPublicQuery();
            setActiveTab('help');
          }}
          className="py-2 font-medium text-stone-700"
        >
          Aide & Contact
        </button>
        <span onClick={handleSecretFooterTap} className="select-none py-2 font-medium text-stone-600">
          · Karta Service
        </span>
        <PWAInstallButton />
      </div>

      <OfflineIndicator />
    </div>
  );
}
