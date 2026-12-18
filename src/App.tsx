import React, { useEffect, useState } from 'react';
import {
  Crown,
  FolderHeart,
  Home,
  LayoutGrid,
  Shield,
  Sparkles,
  Tag,
} from 'lucide-react';
import type {
  CustomDesignRequest,
  CustomRequestStatus,
  DesignProject,
  LocalUserAccount,
  OccasionType,
  PaymentReceipt,
  PricingGridConfig,
  PrintOrder,
  PrintOrderStatus,
  TemplateItem,
} from './types/fetecarte.ts';
import { FORMAT_SPECS } from './data/formats.ts';
import { DEFAULT_PRICING_GRID } from './data/offers.ts';
import { INITIAL_TEMPLATES } from './data/templates.ts';
import { idbStorage } from './utils/idbStorage.ts';
import { HomeView } from './components/HomeView.tsx';
import { PricingView } from './components/PricingView.tsx';
import { CatalogView } from './components/CatalogView.tsx';
import { EditorView } from './components/EditorView.tsx';
import { ProStudioView } from './components/ProStudioView.tsx';
import { PreviewAndExportView } from './components/PreviewAndExportView.tsx';
import { WorkspaceAndAdminView } from './components/WorkspaceAndAdminView.tsx';
import { PublicInvitationView } from './components/PublicPagesView.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';

type AppView =
  | 'home'
  | 'catalog'
  | 'editor'
  | 'studio'
  | 'preview'
  | 'pricing'
  | 'workspace'
  | 'admin';

export function App() {
  const [hashRoute, setHashRoute] = useState<string>(
    typeof window !== 'undefined' ? window.location.hash : ''
  );

  const [view, setView] = useState<AppView>('home');
  const [catalogOccasion, setCatalogOccasion] = useState<OccasionType | 'all'>('all');
  const [studioOccasion, setStudioOccasion] = useState<OccasionType | undefined>(undefined);

  const [user, setUser] = useState<LocalUserAccount | null>(null);
  const [knownUsers, setKnownUsers] = useState<LocalUserAccount[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>(INITIAL_TEMPLATES);
  const [pricingGrid, setPricingGrid] = useState<PricingGridConfig>(DEFAULT_PRICING_GRID);
  const [projects, setProjects] = useState<DesignProject[]>([]);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);
  const [printOrders, setPrintOrders] = useState<PrintOrder[]>([]);
  const [customRequests, setCustomRequests] = useState<CustomDesignRequest[]>([]);

  const [activeEditorProject, setActiveEditorProject] = useState<DesignProject | null>(
    null
  );
  const [activeStudioProject, setActiveStudioProject] = useState<DesignProject | null>(
    null
  );
  const [activePackProjects, setActivePackProjects] = useState<DesignProject[]>([]);

  useEffect(() => {
    const onHash = () => setHashRoute(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      const [
        savedUser,
        usersList,
        savedProjects,
        savedReceipts,
        savedPrintOrders,
        savedCustomRequests,
        savedGrid,
        savedTemplates,
      ] = await Promise.all([
        idbStorage.getCurrentUser(),
        idbStorage.listKnownUsers(),
        idbStorage.listProjects(),
        idbStorage.listReceipts(),
        idbStorage.listPrintOrders(),
        idbStorage.listCustomRequests(),
        idbStorage.getPricingGrid(),
        idbStorage.getCustomTemplates(),
      ]);

      if (!mounted) return;
      setUser(savedUser);
      setKnownUsers(usersList);
      setProjects(savedProjects);
      setReceipts(savedReceipts);
      setPrintOrders(savedPrintOrders);
      setCustomRequests(savedCustomRequests);
      setPricingGrid(savedGrid);
      if (savedTemplates && savedTemplates.length >= 12) {
        setTemplates(savedTemplates);
      }

      // Synchronisation non bloquante avec le serveur (pour connexion lente, n'écrase rien si hors ligne)
      try {
        const res = await fetch('/api/bootstrap');
        if (res.ok) {
          const data = await res.json();
          if (mounted) {
            if (Array.isArray(data.templates) && data.templates.length >= 12) {
              setTemplates(data.templates);
            }
            if (data.pricing) {
              setPricingGrid(data.pricing);
            }
          }
        }
      } catch {
        // Hors ligne : IndexedDB reste pleinement opérationnel
      }
    }
    void hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  // Route publique d'invitation animée (#/invitation/:id)
  const inviteMatch = hashRoute.match(/^#\/invitation\/([^/?]+)/);
  if (inviteMatch) {
    return (
      <PublicInvitationView
        invitationId={inviteMatch[1]}
        onExitPublic={() => {
          window.location.hash = '';
          setHashRoute('');
        }}
      />
    );
  }

  const handleSelectStandardTemplate = (tpl: TemplateItem) => {
    const spec = FORMAT_SPECS[tpl.formatKey];
    const now = new Date().toISOString();
    const project: DesignProject = {
      id: `prj_std_${Date.now().toString(36)}`,
      ownerId: user?.id ?? 'local_user',
      source: 'standard',
      templateId: tpl.id,
      title: tpl.title,
      type: tpl.type,
      occasion: tpl.occasion,
      language: tpl.language,
      formatKey: tpl.formatKey,
      widthCm: spec.widthCm,
      heightCm: spec.heightCm,
      palette: tpl.palette,
      elements: tpl.elements.map((e) => ({ ...e })),
      createdAt: now,
      updatedAt: now,
    };
    setActiveEditorProject(project);
    setView('editor');
  };

  const handleSaveProject = async (project: DesignProject) => {
    await idbStorage.saveProject(project);
    const updated = await idbStorage.listProjects();
    setProjects(updated);
  };

  const handleDeleteProject = async (id: string) => {
    await idbStorage.deleteProject(id);
    const updated = await idbStorage.listProjects();
    setProjects(updated);
  };

  const handleSaveUserProfile = async (firstName: string, phone: string) => {
    const now = new Date().toISOString();
    const nextUser: LocalUserAccount = user
      ? { ...user, firstName, phone }
      : {
          id: `usr_${Date.now().toString(36)}`,
          firstName,
          phone,
          plan: 'standard',
          createdAt: now,
        };
    await idbStorage.saveCurrentUser(nextUser);
    setUser(nextUser);
    setKnownUsers(await idbStorage.listKnownUsers());
  };

  const handleSelectStudioProposition = async (
    project: DesignProject,
    pack: DesignProject[]
  ) => {
    await handleSaveProject(project);
    setActiveStudioProject(project);
    setActivePackProjects(pack);
    setView('preview');
  };

  const handleCreatePrintOrder = async (order: PrintOrder) => {
    await idbStorage.savePrintOrder(order);
    setPrintOrders(await idbStorage.listPrintOrders());
    try {
      await fetch('/api/orders/print', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(order),
      });
    } catch {
      // Hors ligne toléré
    }
  };

  const handleSubmitCustomRequest = async (reqItem: CustomDesignRequest) => {
    await idbStorage.saveCustomRequest(reqItem);
    setCustomRequests(await idbStorage.listCustomRequests());
    try {
      await fetch('/api/orders/custom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqItem),
      });
    } catch {
      // Hors ligne toléré
    }
  };

  const handleUpdateCustomRequestClient = async (
    reqItem: CustomDesignRequest,
    status: CustomRequestStatus,
    retouchFeedback?: string
  ) => {
    const updated: CustomDesignRequest = {
      ...reqItem,
      status,
      retouchFeedback: retouchFeedback ?? reqItem.retouchFeedback,
      updatedAt: new Date().toISOString(),
    };
    await idbStorage.saveCustomRequest(updated);
    setCustomRequests(await idbStorage.listCustomRequests());
  };

  const navItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Accueil', icon: <Home className="w-4 h-4" /> },
    { id: 'catalog', label: 'Modèles', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'studio', label: 'Studio Pro', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'pricing', label: 'Tarifs', icon: <Tag className="w-4 h-4" /> },
    { id: 'workspace', label: 'Mes créations', icon: <FolderHeart className="w-4 h-4" /> },
  ];

  const navigateTo = (target: AppView) => {
    setView(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] flex flex-col">
      {/* BARRE HAUTE 3 ZONES */}
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-[#FAF9F6]/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* ZONE 1 : MARQUE */}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#1F1863] text-amber-300 flex items-center justify-center font-display font-bold text-base shadow-sm">
              FC
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight text-[#1F1863] block leading-none">
                FêteCarte
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B45309]">
                Invitations & Tickets
              </span>
            </div>
          </button>

          {/* ZONE 2 : NAVIGATION DESKTOP */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active =
                view === item.id ||
                (item.id === 'catalog' && view === 'editor') ||
                (item.id === 'studio' && view === 'preview');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#1F1863] text-white'
                      : 'text-stone-700 hover:bg-stone-200/60'
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* ZONE 3 : ACTIONS & COMPTE */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {user?.plan === 'pro' ? (
              <span className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1.5 text-[11px] font-bold text-amber-950">
                <Crown className="w-3.5 h-3.5 text-amber-700" />
                Pro actif
              </span>
            ) : (
              <button
                type="button"
                onClick={() => navigateTo('pricing')}
                className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-stone-950 hover:bg-amber-400"
              >
                Passer Pro
              </button>
            )}
            <button
              type="button"
              onClick={() => navigateTo('admin')}
              title="Espace administrateur"
              aria-label="Espace administrateur"
              className={`rounded-xl border p-2 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center ${
                view === 'admin'
                  ? 'border-[#1F1863] bg-indigo-50 text-[#1F1863]'
                  : 'border-stone-200 text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Shield className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* CONTENU PRINCIPAL */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 pb-24 md:pb-12">
        {view === 'home' && (
          <HomeView
            templates={templates}
            onOpenCatalog={(occ) => {
              setCatalogOccasion(occ ?? 'all');
              navigateTo('catalog');
            }}
            onOpenStudio={(occ) => {
              setStudioOccasion(occ);
              navigateTo('studio');
            }}
            onOpenPricing={() => navigateTo('pricing')}
          />
        )}

        {view === 'catalog' && (
          <CatalogView
            templates={templates}
            initialOccasion={catalogOccasion}
            onSelectTemplate={handleSelectStandardTemplate}
            onOpenStudio={(occ) => {
              setStudioOccasion(occ);
              navigateTo('studio');
            }}
          />
        )}

        {view === 'editor' && activeEditorProject && (
          <EditorView
            project={activeEditorProject}
            onSaveProject={handleSaveProject}
            onOpenStudio={() => navigateTo('studio')}
            onBackToCatalog={() => navigateTo('catalog')}
          />
        )}

        {view === 'studio' && (
          <ProStudioView
            user={user}
            initialOccasion={studioOccasion}
            customServicePriceXof={pricingGrid.customServiceXof}
            onSelectProposition={handleSelectStudioProposition}
            onSubmitCustomRequest={handleSubmitCustomRequest}
            onOpenPricing={() => navigateTo('pricing')}
          />
        )}

        {view === 'preview' && activeStudioProject && (
          <PreviewAndExportView
            project={activeStudioProject}
            packProjects={activePackProjects}
            user={user}
            pricingGrid={pricingGrid}
            onCreatePrintOrder={handleCreatePrintOrder}
            onOpenPricing={() => navigateTo('pricing')}
            onBackToStudio={() => navigateTo('studio')}
          />
        )}

        {view === 'pricing' && (
          <PricingView
            user={user}
            pricingGrid={pricingGrid}
            onUserUpdated={setUser}
            onReceiptCreated={async () => {
              setReceipts(await idbStorage.listReceipts());
            }}
            onStartStandard={() => navigateTo('catalog')}
            onStartStudio={() => navigateTo('studio')}
          />
        )}

        {(view === 'workspace' || view === 'admin') && (
          <WorkspaceAndAdminView
            mode={view === 'admin' ? 'admin' : 'workspace'}
            user={user}
            knownUsers={knownUsers}
            projects={projects}
            receipts={receipts}
            printOrders={printOrders}
            customRequests={customRequests}
            templates={templates}
            pricingGrid={pricingGrid}
            onSaveUserProfile={handleSaveUserProfile}
            onOpenProject={(p) => {
              if (p.source === 'studio_pro') {
                setActiveStudioProject(p);
                setActivePackProjects([p]);
                navigateTo('preview');
              } else {
                setActiveEditorProject(p);
                navigateTo('editor');
              }
            }}
            onSaveClonedProject={handleSaveProject}
            onDeleteProject={handleDeleteProject}
            onUpdateCustomRequestClient={handleUpdateCustomRequestClient}
            onAdminUpdatePricing={async (grid, code) => {
              await idbStorage.savePricingGrid(grid);
              setPricingGrid(grid);
              await fetch('/api/admin/pricing', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, pricing: grid }),
              });
            }}
            onAdminToggleTemplate={async (id, code) => {
              const next = templates.map((t) =>
                t.id === id ? { ...t, published: !t.published } : t
              );
              setTemplates(next);
              await idbStorage.saveCustomTemplates(next);
              await fetch('/api/admin/templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, templates: next }),
              });
            }}
            onAdminUpdatePrintStatus={async (id, status: PrintOrderStatus, code) => {
              const existing = printOrders.find((o) => o.id === id);
              if (existing) {
                const updated = {
                  ...existing,
                  status,
                  updatedAt: new Date().toISOString(),
                };
                await idbStorage.savePrintOrder(updated);
                setPrintOrders(await idbStorage.listPrintOrders());
              }
              await fetch(`/api/admin/print-orders/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, status }),
              });
            }}
            onAdminUpdateCustomStatus={async (
              id,
              status: CustomRequestStatus,
              note,
              code
            ) => {
              const existing = customRequests.find((c) => c.id === id);
              if (existing) {
                const updated = {
                  ...existing,
                  status,
                  designerNote: note,
                  updatedAt: new Date().toISOString(),
                };
                await idbStorage.saveCustomRequest(updated);
                setCustomRequests(await idbStorage.listCustomRequests());
              }
              await fetch(`/api/admin/custom-requests/${encodeURIComponent(id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, status, designerNote: note }),
              });
            }}
            onOpenPricing={() => navigateTo('pricing')}
          />
        )}
      </main>

      {/* NAVIGATION MOBILE POUCE (<= 15% HAUTEUR) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur-md pb-safe">
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const active =
              view === item.id ||
              (item.id === 'catalog' && view === 'editor') ||
              (item.id === 'studio' && view === 'preview');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${
                  active ? 'text-[#1F1863]' : 'text-stone-500'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-[68px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}

export default App;
