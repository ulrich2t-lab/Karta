import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  FolderOpen,
  Home,
  LayoutGrid,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import type {
  CurrencyCode,
  DesignProject,
  MeasureUnit,
  OccasionType,
  PaymentReceipt,
  PricingConfig,
  SavedGuestList,
  StudioBrief,
  TemplateItem,
  UiLanguage,
  UserProfile,
} from './types/karta.ts';
import { INITIAL_TEMPLATES } from './data/templates.ts';
import { DEFAULT_PRICING_CONFIG, CURRENCY_SPECS } from './data/offers.ts';
import { FORMAT_SPECS } from './data/formats.ts';
import { UI_LANGUAGES, t } from './data/i18n.ts';
import { auth, testFirestoreConnection } from './utils/firebase.ts';
import { dataRepository, isVerifiedAdmin } from './utils/dataRepository.ts';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { HomeView } from './components/HomeView.tsx';
import { CatalogView } from './components/CatalogView.tsx';
import { EditorView } from './components/EditorView.tsx';
import { ProStudioView } from './components/ProStudioView.tsx';
import { PreviewAndExportView } from './components/PreviewAndExportView.tsx';
import { PricingView } from './components/PricingView.tsx';
import { WorkspaceView } from './components/WorkspaceView.tsx';
import { AdminView } from './components/AdminView.tsx';
import { PublicPagesView } from './components/PublicPagesView.tsx';
import { OfflineScannerView } from './components/OfflineScannerView.tsx';
import type { OfflineTicketManifest } from './utils/offlineScanner.ts';

type AppRoute =
  | 'home'
  | 'catalog'
  | 'editor'
  | 'studio'
  | 'export'
  | 'pricing'
  | 'creations'
  | 'account'
  | 'admin'
  | 'public'
  | 'scanner';

function createProjectFromTemplate(tpl: TemplateItem, ownerId: string): DesignProject {
  const spec = FORMAT_SPECS[tpl.formatKey];
  const now = new Date().toISOString();
  return {
    id: `prj_${Date.now().toString(36)}`,
    ownerId,
    source: 'standard',
    templateId: tpl.id,
    title: tpl.title,
    type: tpl.type,
    occasion: tpl.occasion,
    language: tpl.language,
    formatKey: tpl.formatKey,
    widthCm: spec.widthCm,
    heightCm: spec.heightCm,
    palette: { ...tpl.palette },
    elements: tpl.elements.map((e) => ({ ...e })),
    paperFinish: 'mat',
    metallicFoil: tpl.palette.metallicFoil ?? 'none',
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  };
}

export function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [lang, setLang] = useState<UiLanguage>('fr');
  const [currency, setCurrency] = useState<CurrencyCode>('EUR');
  const [unit, setUnit] = useState<MeasureUnit>('cm');

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>();

  const [templates] = useState<TemplateItem[]>(INITIAL_TEMPLATES);
  const [pricing, setPricing] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);
  const [projects, setProjects] = useState<DesignProject[]>([]);
  const [guestLists, setGuestLists] = useState<SavedGuestList[]>([]);
  const [receipts, setReceipts] = useState<PaymentReceipt[]>([]);

  const [activeProject, setActiveProject] = useState<DesignProject | null>(null);
  const [activeBrief, setActiveBrief] = useState<Partial<StudioBrief> | undefined>();
  const [initialOccasion, setInitialOccasion] = useState<OccasionType | undefined>();
  const [initialDocType, setInitialDocType] = useState<'all' | 'invitation' | 'ticket' | 'remerciement'>('all');
  const [initialStudioScope, setInitialStudioScope] = useState<StudioBrief['contentScope']>('pack_evenement');
  const [publicInviteId, setPublicInviteId] = useState<string | null>(null);
  const [scannerManifest, setScannerManifest] = useState<OfflineTicketManifest | null>(null);
  const [guestFavs, setGuestFavs] = useState<string[]>([]);
  const [guestRecents, setGuestRecents] = useState<string[]>([]);

  const copy = t(lang);
  const isPro = user?.plan === 'pro';
  const isAdmin = isVerifiedAdmin(user);

  const brandClickCountRef = useRef(0);
  const brandClickTimerRef = useRef<number | null>(null);
  const pendingAdminOpenRef = useRef(false);

  const handleBrandClick = () => {
    brandClickCountRef.current += 1;
    if (brandClickTimerRef.current) {
      window.clearTimeout(brandClickTimerRef.current);
    }

    if (brandClickCountRef.current >= 3) {
      brandClickCountRef.current = 0;
      brandClickTimerRef.current = null;
      if (isAdmin) {
        setRoute('admin');
      } else if (!user) {
        pendingAdminOpenRef.current = true;
        setAuthReason(undefined);
        setAuthModalOpen(true);
      }
      return;
    }

    setRoute('home');
    brandClickTimerRef.current = window.setTimeout(() => {
      brandClickCountRef.current = 0;
      brandClickTimerRef.current = null;
    }, 700);
  };

  useEffect(() => {
    return () => {
      if (brandClickTimerRef.current) {
        window.clearTimeout(brandClickTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (pendingAdminOpenRef.current && user) {
      pendingAdminOpenRef.current = false;
      if (isVerifiedAdmin(user)) {
        setRoute('admin');
      }
    }
  }, [user]);

  // Apply RTL direction dynamically
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Check URL for public animated invitation link or offline scanner shortcut
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteId = params.get('invite');
    if (inviteId) {
      setPublicInviteId(inviteId);
      setRoute('public');
      return;
    }
    if (params.get('scanner') === '1') {
      setRoute('scanner');
    }
  }, []);

  // Boot Firebase auth & Firestore connectivity
  useEffect(() => {
    void testFirestoreConnection();
    void dataRepository.getPricingConfig().then(setPricing);

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const profile = await dataRepository.ensureUserProfile({
            uid: fbUser.uid,
            email: fbUser.email || 'member@karta.app',
            firstName: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Membre').slice(0, 80),
            emailVerified: fbUser.emailVerified,
            language: lang,
            currency,
            unit,
            acceptedTerms: true,
          });
          setUser(profile);
          setLang(profile.language);
          setCurrency(profile.currency);
          setUnit(profile.unit);

          const [projs, gLists, rcps] = await Promise.all([
            dataRepository.listProjects(profile.uid),
            dataRepository.listGuestLists(profile.uid),
            dataRepository.listReceipts(profile.uid),
          ]);
          setProjects(projs);
          setGuestLists(gLists);
          setReceipts(rcps);
        } catch {
          setUser(null);
        }
      } else {
        setUser(null);
        const localProjs = await dataRepository.listProjects(null);
        setProjects(localProjs);
        setGuestLists([]);
        setReceipts([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Verify returning FedaPay payment callback server-side
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') !== 'fedapay') return;

    const txId = params.get('id');
    const planKind = params.get('plan') || undefined;
    if (!txId) {
      window.history.replaceState({}, '', '/');
      return;
    }

    const verify = async () => {
      try {
        const res = await fetch('/api/payments/fedapay/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transactionId: txId, planKind }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            verified?: boolean;
            provider?: 'mobile_money';
            reference?: string;
            uid?: string;
            planKind?: PaymentReceipt['kind'];
            label?: string;
            currency?: CurrencyCode;
            amount?: number;
          };
          if (
            data.verified &&
            data.reference &&
            data.planKind &&
            (!data.uid || data.uid === user.uid)
          ) {
            const activated = await dataRepository.activateProWithReceipt({
              user,
              kind: data.planKind,
              label: data.label || 'Karta Studio Pro',
              amount: data.amount || 0,
              currency: data.currency || 'XOF',
              provider: 'mobile_money',
              accountRef: data.reference,
            });
            setUser(activated.updatedUser);
            setReceipts((prev) => [activated.receipt, ...prev]);
          }
        }
      } catch {
        // ignore verification failure silently after cleaning query
      } finally {
        window.history.replaceState({}, '', '/');
      }
    };
    void verify();
  }, [user?.uid]);

  const requireAuth = (reason: string): boolean => {
    if (user) return true;
    setAuthReason(reason);
    setAuthModalOpen(true);
    return false;
  };

  const handleAuthenticated = async (profile: UserProfile) => {
    setUser(profile);
    setLang(profile.language);
    setCurrency(profile.currency);
    setUnit(profile.unit);

    // Preserve active draft work by immediately syncing it to the signed-in account
    if (activeProject) {
      const saved = await dataRepository.saveProject(profile.uid, {
        ...activeProject,
        ownerId: profile.uid,
        status: activeProject.status === 'draft' ? 'saved' : activeProject.status,
      });
      setActiveProject(saved);
    }

    const [projs, gLists, rcps] = await Promise.all([
      dataRepository.listProjects(profile.uid),
      dataRepository.listGuestLists(profile.uid),
      dataRepository.listReceipts(profile.uid),
    ]);
    setProjects(projs);
    setGuestLists(gLists);
    setReceipts(rcps);
  };

  const handleSaveProject = async (proj: DesignProject) => {
    if (!user) {
      requireAuth('Créez votre compte gratuit pour sauvegarder cette création.');
      return;
    }
    const saved = await dataRepository.saveProject(user.uid, proj);
    setActiveProject(saved);
    setProjects((prev) => {
      const idx = prev.findIndex((p) => p.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
  };

  const handleUpdatePrefs = async (
    patch: Partial<Pick<UserProfile, 'firstName' | 'language' | 'currency' | 'unit'>>
  ) => {
    if (patch.language) setLang(patch.language);
    if (patch.currency) setCurrency(patch.currency);
    if (patch.unit) setUnit(patch.unit);
    if (!user) return;
    await dataRepository.updateUserPreferences(user.uid, patch);
    setUser({ ...user, ...patch });
  };

  const favoritePaletteIds = user ? user.favoritePaletteIds : guestFavs;
  const recentPaletteIds = user ? user.recentPaletteIds : guestRecents;

  const toggleFavoritePalette = (id: string) => {
    const next = favoritePaletteIds.includes(id)
      ? favoritePaletteIds.filter((x) => x !== id)
      : [id, ...favoritePaletteIds].slice(0, 40);
    if (user) {
      setUser({ ...user, favoritePaletteIds: next });
      void dataRepository.updateUserPreferences(user.uid, { favoritePaletteIds: next });
    } else {
      setGuestFavs(next);
    }
  };

  const recordRecentPalette = (id: string) => {
    const next = [id, ...recentPaletteIds.filter((x) => x !== id)].slice(0, 12);
    if (user) {
      setUser({ ...user, recentPaletteIds: next });
      void dataRepository.updateUserPreferences(user.uid, { recentPaletteIds: next });
    } else {
      setGuestRecents(next);
    }
  };

  const handleSignOut = async () => {
    await dataRepository.signOutUser();
    setUser(null);
    setRoute('home');
  };

  if (route === 'public' && publicInviteId) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] px-4 py-8">
        <PublicPagesView
          invitationId={publicInviteId}
          onExit={() => {
            window.history.replaceState({}, '', '/');
            setPublicInviteId(null);
            setRoute('home');
          }}
        />
      </div>
    );
  }

  if (route === 'scanner') {
    return (
      <OfflineScannerView
        initialManifest={scannerManifest}
        onExit={() => {
          if (window.location.search.includes('scanner=')) {
            window.history.replaceState({}, '', '/');
          }
          setRoute(activeProject ? 'export' : 'home');
        }}
      />
    );
  }

  const navItems: Array<{ id: AppRoute; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: copy.navHome, icon: <Home className="h-4 w-4" /> },
    { id: 'catalog', label: copy.navModels, icon: <LayoutGrid className="h-4 w-4" /> },
    { id: 'studio', label: copy.navStudio, icon: <Sparkles className="h-4 w-4" /> },
    { id: 'pricing', label: copy.navPricing, icon: <Tag className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1A161F]">
      {/* Clean 3-Zone Top Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          {/* Zone 1: Brand (triple-click for discreet admin entry) */}
          <button
            type="button"
            onClick={handleBrandClick}
            className="flex shrink-0 items-center gap-2 font-serif text-lg font-bold tracking-tight text-[#0F0E12] sm:text-xl"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0F0E12] text-xs font-bold text-[#F2CE7A]">
              K
            </span>
            <span className="whitespace-nowrap">{copy.brand}</span>
          </button>

          {/* Zone 2: Desktop Primary Nav */}
          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'catalog') {
                    setInitialDocType('all');
                    setInitialOccasion(undefined);
                  } else if (item.id === 'studio') {
                    setInitialStudioScope('pack_evenement');
                  }
                  setRoute(item.id);
                }}
                className={`min-h-[40px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition ${
                  route === item.id
                    ? item.id === 'studio'
                      ? 'bg-[#0F0E12] text-[#F2CE7A]'
                      : 'bg-stone-200 text-[#0F0E12]'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {item.label}
              </button>
            ))}
            {user && (
              <button
                type="button"
                onClick={() => setRoute('creations')}
                className={`min-h-[40px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition ${
                  route === 'creations' ? 'bg-stone-200 text-[#0F0E12]' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {copy.navCreations}
              </button>
            )}
          </nav>

          {/* Zone 3: Compact Locale + Account */}
          <div className="flex shrink-0 items-center gap-2">
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => void handleUpdatePrefs({ language: e.target.value as UiLanguage })}
              className="h-9 rounded-lg border border-stone-200 bg-white px-2 text-xs font-semibold"
            >
              {UI_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.id.toUpperCase()}
                </option>
              ))}
            </select>
            <select
              aria-label="Currency"
              value={currency}
              onChange={(e) => void handleUpdatePrefs({ currency: e.target.value as CurrencyCode })}
              className="hidden h-9 rounded-lg border border-stone-200 bg-white px-2 text-xs font-semibold sm:block"
            >
              {Object.keys(CURRENCY_SPECS).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <PWAInstallButton />
            {user ? (
              <button
                type="button"
                onClick={() => setRoute('account')}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0F0E12] px-3 text-xs font-bold text-[#F2CE7A]"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{user.firstName}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!authReady}
                onClick={() => {
                  setAuthReason(undefined);
                  setAuthModalOpen(true);
                }}
                className="inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-[#0F0E12] px-3.5 text-xs font-bold text-[#F2CE7A]"
              >
                {copy.navSignIn}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-20 md:pb-8">
        {route === 'home' && (
          <HomeView
            lang={lang}
            unit={unit}
            templates={templates}
            onOpenCatalog={(occ, docType) => {
              setInitialOccasion(occ);
              setInitialDocType(docType ?? 'all');
              setRoute('catalog');
            }}
            onOpenStudio={(occ, scope) => {
              setInitialOccasion(occ);
              setInitialStudioScope(scope ?? 'pack_evenement');
              setRoute('studio');
            }}
            onOpenPricing={() => setRoute('pricing')}
            onUseTemplate={(tpl) => {
              setActiveProject(createProjectFromTemplate(tpl, user?.uid ?? 'local_guest'));
              setActiveBrief(undefined);
              setRoute('editor');
            }}
          />
        )}

        {route === 'catalog' && (
          <CatalogView
            templates={templates}
            lang={lang}
            unit={unit}
            initialOccasion={initialOccasion || 'all'}
            initialDocType={initialDocType}
            onSelectTemplate={(tpl) => {
              setActiveProject(createProjectFromTemplate(tpl, user?.uid ?? 'local_guest'));
              setActiveBrief(undefined);
              setRoute('editor');
            }}
            onOpenStudio={() => {
              setInitialStudioScope('pack_evenement');
              setRoute('studio');
            }}
          />
        )}

        {route === 'editor' && activeProject && (
          <EditorView
            project={activeProject}
            isPro={isPro}
            lang={lang}
            unit={unit}
            favoritePaletteIds={favoritePaletteIds}
            recentPaletteIds={recentPaletteIds}
            onToggleFavoritePalette={toggleFavoritePalette}
            onRecordRecentPalette={recordRecentPalette}
            onChangeProject={setActiveProject}
            onSaveProject={handleSaveProject}
            onProceedToExport={(p) => {
              setActiveProject(p);
              setRoute('export');
            }}
            onBack={() => setRoute('catalog')}
            onRequestPro={() => setRoute('pricing')}
          />
        )}

        {route === 'studio' && (
          <ProStudioView
            key={`${initialOccasion || 'mariage'}_${initialStudioScope}`}
            lang={lang}
            isPro={isPro}
            initialOccasion={initialOccasion || 'mariage'}
            initialScope={initialStudioScope}
            favoritePaletteIds={favoritePaletteIds}
            recentPaletteIds={recentPaletteIds}
            onToggleFavoritePalette={toggleFavoritePalette}
            onRecordRecentPalette={recordRecentPalette}
            onSelectProposition={(proj, brief) => {
              setActiveProject(proj);
              setActiveBrief(brief);
              setRoute('export');
            }}
            onRequestPro={() => setRoute('pricing')}
          />
        )}

        {route === 'export' && activeProject && (
          <PreviewAndExportView
            project={activeProject}
            brief={activeBrief}
            user={user}
            lang={lang}
            unit={unit}
            onChangeProject={setActiveProject}
            onSaveProject={handleSaveProject}
            onSaveGuestList={async (list) => {
              await dataRepository.saveGuestList(user?.uid ?? null, list);
              setGuestLists((prev) => [list, ...prev]);
            }}
            onBack={() => setRoute(activeProject.source === 'studio_pro' ? 'studio' : 'editor')}
            onRequireAuth={requireAuth}
            onOpenPricing={() => setRoute('pricing')}
            onOpenPublicPreview={(id) => {
              setPublicInviteId(id);
              setRoute('public');
            }}
            onOpenScanner={(manifest) => {
              setScannerManifest(manifest);
              setRoute('scanner');
            }}
          />
        )}

        {route === 'pricing' && (
          <PricingView
            lang={lang}
            currency={currency}
            pricing={pricing}
            user={user}
            onRequireAuth={requireAuth}
            onPaymentCompleted={(rcp, updatedUser) => {
              setUser(updatedUser);
              setReceipts((prev) => [rcp, ...prev]);
            }}
          />
        )}

        {(route === 'creations' || route === 'account') && user && (
          <WorkspaceView
            initialTab={route === 'account' ? 'account' : 'creations'}
            user={user}
            projects={projects}
            guestLists={guestLists}
            receipts={receipts}
            lang={lang}
            currency={currency}
            unit={unit}
            onUpdatePrefs={handleUpdatePrefs}
            onOpenProject={(p) => {
              setActiveProject(p);
              setRoute(p.source === 'studio_pro' ? 'export' : 'editor');
            }}
            onExportProject={(p) => {
              setActiveProject(p);
              setRoute('export');
            }}
            onDuplicateProject={async (p) => {
              const dup: DesignProject = {
                ...p,
                id: `prj_dup_${Date.now().toString(36)}`,
                title: `${p.title} (copie)`,
                status: 'saved',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };
              await handleSaveProject(dup);
            }}
            onRenameProject={async (p, title) => {
              await handleSaveProject({ ...p, title });
            }}
            onMoveToTrash={async (p) => {
              await handleSaveProject({
                ...p,
                status: 'trashed',
                deletedAt: new Date().toISOString(),
              });
            }}
            onRestoreFromTrash={async (p) => {
              await handleSaveProject({
                ...p,
                status: 'saved',
                deletedAt: null,
              });
            }}
            onDeleteForever={async (id) => {
              await dataRepository.deleteProjectForever(user.uid, id);
              setProjects((prev) => prev.filter((x) => x.id !== id));
            }}
            onSignOut={handleSignOut}
            onOpenPricing={() => setRoute('pricing')}
          />
        )}

        {route === 'admin' && (
          <AdminView
            user={user}
            pricing={pricing}
            templates={templates}
            onPricingUpdated={setPricing}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-stone-200 bg-white/95 py-2 backdrop-blur-md md:hidden">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setRoute(item.id)}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-2 text-[10px] font-semibold ${
              route === item.id ? 'text-[#0F0E12]' : 'text-stone-500'
            }`}
          >
            {item.icon}
            <span>{item.label.split(' ')[0]}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            if (!requireAuth('Connectez-vous pour retrouver vos créations.')) return;
            setRoute('creations');
          }}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-2 text-[10px] font-semibold ${
            route === 'creations' ? 'text-[#0F0E12]' : 'text-stone-500'
          }`}
        >
          <FolderOpen className="h-4 w-4" />
          <span>Créations</span>
        </button>
      </nav>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(p) => {
          void handleAuthenticated(p);
        }}
        lang={lang}
        currency={currency}
        unit={unit}
        reasonMessage={authReason}
      />
    </div>
  );
}

export default App;
