import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  ArrowLeft,
  FolderOpen,
  Home,
  LayoutGrid,
  Lock,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import type {
  CurrencyCode,
  DesignProject,
  LuxuryStyleId,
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
import { auth, authPersistenceReady, testFirestoreConnection } from './utils/firebase.ts';
import {
  clearCachedProfile,
  dataRepository,
  isVerifiedAdmin,
  readCachedProfile,
  writeCachedProfile,
} from './utils/dataRepository.ts';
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
import { OnlineGate } from './components/OnlineGate.tsx';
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
  const [route, setRoute] = useState<AppRoute>(() => {
    try {
      return new URLSearchParams(window.location.search).get('scanner') === '1'
        ? 'scanner'
        : 'home';
    } catch {
      return 'home';
    }
  });
  const [lang, setLang] = useState<UiLanguage>(() => readCachedProfile()?.language ?? 'fr');
  const [currency, setCurrency] = useState<CurrencyCode>(() => readCachedProfile()?.currency ?? 'EUR');
  const [unit, setUnit] = useState<MeasureUnit>(() => readCachedProfile()?.unit ?? 'cm');

  const [user, setUser] = useState<UserProfile | null>(() => readCachedProfile());
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState<string | undefined>();
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signup');
  const [authAdminOnly, setAuthAdminOnly] = useState(false);
  const [pricingNotice, setPricingNotice] = useState<string | null>(null);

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
  const [initialLuxuryStyle, setInitialLuxuryStyle] = useState<LuxuryStyleId | undefined>();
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
  const routeStackRef = useRef<AppRoute[]>(['home']);
  const routeRef = useRef<AppRoute>('home');
  const authModalOpenRef = useRef(false);
  routeRef.current = route;
  authModalOpenRef.current = authModalOpen;

  const openPricing = (reason?: string) => {
    setPricingNotice(reason ?? null);
    navigateTo('pricing');
  };

  const navigateTo = (next: AppRoute, options?: { replace?: boolean }) => {
    const prev = routeRef.current;
    if (next !== 'pricing' && prev === 'pricing') {
      setPricingNotice(null);
    }
    if (next === prev && !options?.replace) return;

    if (options?.replace) {
      routeStackRef.current = [next];
      try {
        window.history.replaceState({ kartaRoute: next }, '', window.location.href);
      } catch {
        // ignore history restrictions
      }
    } else {
      routeStackRef.current = [...routeStackRef.current.slice(-24), next];
      try {
        window.history.pushState({ kartaRoute: next }, '', window.location.href);
      } catch {
        // ignore history restrictions
      }
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goBack = () => {
    if (authModalOpenRef.current) {
      setAuthModalOpen(false);
      setAuthAdminOnly(false);
      return;
    }
    const stack = routeStackRef.current;
    if (stack.length > 1) {
      stack.pop();
      const target = stack[stack.length - 1] || 'home';
      // Guard against returning to editor/export without an active project
      const safeTarget =
        (target === 'editor' || target === 'export') && !activeProject ? 'home' : target;
      setRoute(safeTarget);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    if (routeRef.current !== 'home') {
      routeStackRef.current = ['home'];
      setRoute('home');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleBrandClick = () => {
    navigateTo('home');
  };

  const handleKataClick = () => {
    brandClickCountRef.current += 1;
    if (brandClickTimerRef.current) {
      window.clearTimeout(brandClickTimerRef.current);
    }

    if (brandClickCountRef.current >= 3) {
      brandClickCountRef.current = 0;
      brandClickTimerRef.current = null;
      if (isAdmin) {
        navigateTo('admin');
      } else {
        pendingAdminOpenRef.current = true;
        setAuthAdminOnly(true);
        setAuthInitialMode('signin');
        setAuthReason('Connexion administrateur unique.');
        setAuthModalOpen(true);
      }
      return;
    }

    brandClickTimerRef.current = window.setTimeout(() => {
      brandClickCountRef.current = 0;
      brandClickTimerRef.current = null;
    }, 900);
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
        navigateTo('admin');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Apply RTL direction dynamically
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Check URL for public animated invitation link, offline scanner shortcut, or restored route
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteId = params.get('invite');
    if (inviteId) {
      setPublicInviteId(inviteId);
      navigateTo('public', { replace: true });
      return;
    }
    if (params.get('scanner') === '1') {
      navigateTo('scanner', { replace: true });
      return;
    }
    const savedRoute = (window.history.state as { kartaRoute?: AppRoute } | null)?.kartaRoute;
    const restorable: AppRoute[] = ['home', 'catalog', 'studio', 'pricing', 'creations', 'account'];
    if (savedRoute && restorable.includes(savedRoute)) {
      navigateTo(savedRoute, { replace: true });
    } else {
      navigateTo('home', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Intercept browser / Android hardware Back button so user stays inside the app
  useEffect(() => {
    const onPopState = (ev: PopStateEvent) => {
      if (authModalOpenRef.current) {
        setAuthModalOpen(false);
        setAuthAdminOnly(false);
        try {
          window.history.pushState({ kartaRoute: routeRef.current }, '', window.location.href);
        } catch {
          // ignore
        }
        return;
      }
      const stateRoute = (ev.state as { kartaRoute?: AppRoute } | null)?.kartaRoute;
      if (stateRoute && stateRoute !== routeRef.current) {
        const stack = routeStackRef.current;
        if (stack.length > 1) stack.pop();
        setRoute(
          (stateRoute === 'editor' || stateRoute === 'export') && !activeProject
            ? 'home'
            : stateRoute
        );
        return;
      }
      if (routeRef.current !== 'home') {
        routeStackRef.current = ['home'];
        setRoute('home');
        try {
          window.history.pushState({ kartaRoute: 'home' }, '', window.location.href);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject]);

  // Boot Firebase auth & Firestore connectivity
  useEffect(() => {
    void testFirestoreConnection().catch(() => false);
    void dataRepository.getPricingConfig().then(setPricing).catch(() => undefined);

    let active = true;
    let unsub: (() => void) | null = null;

    void (async () => {
      await authPersistenceReady;
      if (!active) return;

      unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (!active) return;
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
            if (!active) return;
            setUser(profile);
            setLang(profile.language);
            setCurrency(profile.currency);
            setUnit(profile.unit);

            const [projs, gLists, rcps] = await Promise.all([
              dataRepository.listProjects(profile.uid),
              dataRepository.listGuestLists(profile.uid),
              dataRepository.listReceipts(profile.uid),
            ]);
            if (!active) return;
            setProjects(projs);
            setGuestLists(gLists);
            setReceipts(rcps);
          } catch {
            // Keep user signed in using cached profile or Firebase Auth identity if Firestore is temporarily unreachable
            const cached = readCachedProfile();
            const now = new Date().toISOString();
            const fallbackProfile: UserProfile =
              cached && cached.uid === fbUser.uid
                ? {
                    ...cached,
                    email: fbUser.email || cached.email,
                    emailVerified: fbUser.emailVerified,
                  }
                : {
                    uid: fbUser.uid,
                    firstName: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Membre').slice(0, 80),
                    email: fbUser.email || 'member@karta.app',
                    emailVerified: fbUser.emailVerified,
                    language: lang,
                    currency,
                    unit,
                    plan: 'standard',
                    acceptedTerms: true,
                    favoritePaletteIds: [],
                    recentPaletteIds: [],
                    createdAt: now,
                    updatedAt: now,
                  };
            if (!active) return;
            setUser(fallbackProfile);
            void writeCachedProfile(fallbackProfile);
          }
        } else {
          await clearCachedProfile();
          if (!active) return;
          setUser(null);
          const localProjs = await dataRepository.listProjects(null);
          if (!active) return;
          setProjects(localProjs);
          setGuestLists([]);
          setReceipts([]);
        }
        if (active) setAuthReady(true);
      });
    })();

    return () => {
      active = false;
      unsub?.();
    };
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
    setAuthAdminOnly(false);
    setAuthInitialMode('signup');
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
    const existingActive = projects.filter((p) => p.status !== 'trashed');
    const isAlreadySaved = existingActive.some((p) => p.id === proj.id);
    const maxFree = Math.max(1, pricing.standardMaxSavedProjects || 2);
    if (!isPro && !isAlreadySaved && proj.status !== 'trashed' && existingActive.length >= maxFree) {
      openPricing(
        `Limite gratuite atteinte (${maxFree} tests / créations sauvegardées). Passez à Pro pour enregistrer en illimité et débloquer les tickets QR et le scanner.`
      );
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
    navigateTo('home', { replace: true });
  };

  const navItems: Array<{ id: AppRoute; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: copy.navHome, icon: <Home className="h-4 w-4" /> },
    { id: 'catalog', label: copy.navModels, icon: <LayoutGrid className="h-4 w-4" /> },
    { id: 'studio', label: copy.navStudio, icon: <Sparkles className="h-4 w-4" /> },
    { id: 'pricing', label: copy.navPricing, icon: <Tag className="h-4 w-4" /> },
  ];

  const renderContent = () => {
    if (route === 'public' && publicInviteId) {
      return (
        <div className="min-h-screen bg-[#FAF8F5] px-4 py-8">
          <PublicPagesView
            invitationId={publicInviteId}
            onExit={() => {
              window.history.replaceState({}, '', '/');
              setPublicInviteId(null);
              navigateTo('home', { replace: true });
            }}
          />
        </div>
      );
    }

    if (route === 'scanner') {
      if (!isPro) {
        return (
          <div className="flex min-h-screen items-center justify-center bg-[#0F0E12] px-4 py-10 text-[#FAF6EE]">
            <div className="w-full max-w-md rounded-2xl border border-[#D9A441]/35 bg-[#17151D] p-8 text-center shadow-2xl">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D9A441]/40 bg-[#0F0E12] text-[#F2CE7A]">
                <Lock className="h-7 w-7" />
              </div>
              <h1 className="font-serif text-2xl font-bold text-[#FAF6EE]">
                Scanner QR réservé aux comptes Pro
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#FAF6EE]/85">
                Les comptes gratuits sont limités à 2 tests sans ticket QR ni scanner. Passez à
                un compte payant pour débloquer les tickets QR scannables et le scanner hors
                connexion.
              </p>
              <button
                type="button"
                onClick={() =>
                  openPricing(
                    'Le scanner QR hors connexion et les tickets QR sont réservés aux comptes payants (Pro).'
                  )
                }
                className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#D9A441] via-[#E7B75A] to-[#F2CE7A] px-5 text-sm font-bold text-[#0F0E12] transition hover:brightness-105"
              >
                Voir les offres Pro
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.location.search.includes('scanner=')) {
                    window.history.replaceState({}, '', '/');
                  }
                  navigateTo('home', { replace: true });
                }}
                className="mt-3 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-transparent px-4 text-xs font-semibold text-[#FAF6EE]/85 hover:bg-white/5"
              >
                <ArrowLeft className="h-4 w-4" />
                Retour à l’accueil
              </button>
            </div>
          </div>
        );
      }
      return (
        <OfflineScannerView
          initialManifest={scannerManifest}
          onExit={() => {
            if (window.location.search.includes('scanner=')) {
              window.history.replaceState({}, '', '/');
            }
            if (routeStackRef.current.length > 1) {
              goBack();
            } else {
              navigateTo(activeProject ? 'export' : 'home', { replace: true });
            }
          }}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#FAF8F5] text-[#1A161F]">
      {/* Clean 3-Zone Top Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4">
          {/* Zone 1: Brand */}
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
                  navigateTo(item.id);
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
                onClick={() => navigateTo('creations')}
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
                onClick={() => navigateTo('account')}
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
                  setAuthAdminOnly(false);
                  setAuthInitialMode('signup');
                  setAuthReason(undefined);
                  setAuthModalOpen(true);
                }}
                className="inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-[#0F0E12] px-3.5 text-xs font-bold text-[#F2CE7A] disabled:opacity-60"
              >
                {authReady ? copy.navSignIn : '...'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-20 md:pb-8">
        {['catalog', 'studio', 'pricing', 'creations', 'account', 'admin'].includes(route) && (
          <div className="mb-4">
            <button
              type="button"
              onClick={goBack}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-[#0F0E12] transition hover:bg-stone-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Retour
            </button>
          </div>
        )}

        {route === 'home' && (
          <HomeView
            lang={lang}
            unit={unit}
            templates={templates}
            onOpenCatalog={(occ, docType) => {
              setInitialOccasion(occ);
              setInitialDocType(docType ?? 'all');
              navigateTo('catalog');
            }}
            onOpenStudio={(occ, scope, luxuryStyle) => {
              setInitialOccasion(occ);
              setInitialStudioScope(scope ?? 'pack_evenement');
              setInitialLuxuryStyle(luxuryStyle);
              navigateTo('studio');
            }}
            onOpenPricing={() => navigateTo('pricing')}
            onUseTemplate={(tpl) => {
              setActiveProject(createProjectFromTemplate(tpl, user?.uid ?? 'local_guest'));
              setActiveBrief(undefined);
              navigateTo('editor');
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
              navigateTo('editor');
            }}
            onOpenStudio={() => {
              setInitialStudioScope('pack_evenement');
              navigateTo('studio');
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
              navigateTo('export');
            }}
            onBack={goBack}
            onRequestPro={() => navigateTo('pricing')}
          />
        )}

        {route === 'studio' && (
          <ProStudioView
            key={`${initialOccasion || 'mariage'}_${initialStudioScope}_${initialLuxuryStyle || 'none'}`}
            lang={lang}
            isPro={isPro}
            initialOccasion={initialOccasion || 'mariage'}
            initialScope={initialStudioScope}
            initialLuxuryStyle={initialLuxuryStyle}
            favoritePaletteIds={favoritePaletteIds}
            recentPaletteIds={recentPaletteIds}
            onToggleFavoritePalette={toggleFavoritePalette}
            onRecordRecentPalette={recordRecentPalette}
            onSelectProposition={(proj, brief) => {
              setActiveProject(proj);
              setActiveBrief(brief);
              navigateTo('export');
            }}
            onRequestPro={() => navigateTo('pricing')}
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
            onBack={goBack}
            onRequireAuth={requireAuth}
            onOpenPricing={(reason) => openPricing(reason)}
            onOpenPublicPreview={(id) => {
              setPublicInviteId(id);
              navigateTo('public');
            }}
            onOpenScanner={(manifest) => {
              setScannerManifest(manifest);
              navigateTo('scanner');
            }}
          />
        )}

        {route === 'pricing' && (
          <PricingView
            lang={lang}
            currency={currency}
            pricing={pricing}
            user={user}
            notice={pricingNotice}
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
              navigateTo(p.source === 'studio_pro' ? 'export' : 'editor');
            }}
            onExportProject={(p) => {
              setActiveProject(p);
              navigateTo('export');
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
            onOpenPricing={() => navigateTo('pricing')}
          />
        )}

        {route === 'admin' && (
          <AdminView
            user={user}
            pricing={pricing}
            templates={templates}
            onPricingUpdated={setPricing}
            onOpenCatalog={() => navigateTo('catalog')}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-stone-200 bg-white/95 py-2 backdrop-blur-md md:hidden">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => navigateTo(item.id)}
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
            navigateTo('creations');
          }}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-2 text-[10px] font-semibold ${
            route === 'creations' ? 'text-[#0F0E12]' : 'text-stone-500'
          }`}
        >
          <FolderOpen className="h-4 w-4" />
          <span>Créations</span>
        </button>
      </nav>

      {/* Minimal Footer with discreet 'kata' triple-click admin entry */}
      <footer className="border-t border-stone-200/80 bg-[#FAF8F5] px-4 pt-6 pb-24 text-xs text-stone-500 md:pb-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} {copy.brand}</span>
          <button
            type="button"
            onClick={handleKataClick}
            className="select-none rounded px-2 py-1 text-[11px] font-medium tracking-wider text-stone-400 transition hover:text-stone-600 focus:outline-none"
          >
            kata
          </button>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthAdminOnly(false);
          setAuthInitialMode('signup');
        }}
        onAuthenticated={(p) => {
          void handleAuthenticated(p);
        }}
        lang={lang}
        currency={currency}
        unit={unit}
        reasonMessage={authReason}
        initialMode={authInitialMode}
        adminOnly={authAdminOnly}
      />
      </div>
    );
  };

  return (
    <OnlineGate
      bypass={route === 'scanner' && isPro}
      onOpenScanner={isPro ? () => navigateTo('scanner') : undefined}
    >
      {renderContent()}
    </OnlineGate>
  );
}

export default App;
