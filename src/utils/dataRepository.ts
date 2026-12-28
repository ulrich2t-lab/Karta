import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from 'firebase/auth';
import type {
  CurrencyCode,
  DesignElement,
  DesignProject,
  MeasureUnit,
  PaymentProvider,
  PaymentReceipt,
  PricingConfig,
  SavedGuestList,
  UiLanguage,
  UserProfile,
} from '../types/karta.ts';
import { DEFAULT_PRICING_CONFIG } from '../data/offers.ts';
import {
  ADMIN_EMAIL,
  auth,
  authPersistenceReady,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase.ts';

const IDB_NAME = 'KartaServicesDB';
const IDB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_PROJECTS = 'projects';
const STORE_GUEST_LISTS = 'guest_lists';
const STORE_RECEIPTS = 'receipts';
const STORE_MEDIA = 'media';

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(STORE_KV)) database.createObjectStore(STORE_KV);
      if (!database.objectStoreNames.contains(STORE_PROJECTS)) {
        database.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(STORE_GUEST_LISTS)) {
        database.createObjectStore(STORE_GUEST_LISTS, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(STORE_RECEIPTS)) {
        database.createObjectStore(STORE_RECEIPTS, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(STORE_MEDIA)) {
        database.createObjectStore(STORE_MEDIA);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(store: string, key: string): Promise<T | null> {
  try {
    const database = await openIdb();
    return new Promise((resolve) => {
      const tx = database.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbPut<T>(store: string, value: T, key?: string): Promise<void> {
  try {
    const database = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(store, 'readwrite');
      const os = tx.objectStore(store);
      const req = key !== undefined ? os.put(value, key) : os.put(value);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // non-fatal offline cache failure
  }
}

async function idbGetAll<T>(store: string): Promise<T[]> {
  try {
    const database = await openIdb();
    return new Promise((resolve) => {
      const tx = database.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function idbDelete(store: string, key: string): Promise<void> {
  try {
    const database = await openIdb();
    await new Promise<void>((resolve) => {
      const tx = database.transaction(store, 'readwrite');
      const req = tx.objectStore(store).delete(key);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

async function idbClearAll(): Promise<void> {
  try {
    const database = await openIdb();
    for (const store of [STORE_KV, STORE_PROJECTS, STORE_GUEST_LISTS, STORE_RECEIPTS, STORE_MEDIA]) {
      await new Promise<void>((resolve) => {
        const tx = database.transaction(store, 'readwrite');
        const req = tx.objectStore(store).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      });
    }
  } catch {
    // ignore
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

async function stashLargeMediaElements(
  projectId: string,
  elements: DesignElement[]
): Promise<DesignElement[]> {
  const out: DesignElement[] = [];
  for (const el of elements) {
    if (el.kind === 'image' && el.imageUrl && el.imageUrl.startsWith('data:') && el.imageUrl.length > 60000) {
      const mediaKey = `media_${sanitizeId(projectId)}_${sanitizeId(el.id)}`;
      await idbPut(STORE_MEDIA, el.imageUrl, mediaKey);
      out.push({ ...el, imageUrl: `idb://${mediaKey}` });
    } else {
      out.push(el);
    }
  }
  return out;
}

async function hydrateMediaElements(elements: DesignElement[]): Promise<DesignElement[]> {
  const out: DesignElement[] = [];
  for (const el of elements) {
    if (el.kind === 'image' && el.imageUrl && el.imageUrl.startsWith('idb://')) {
      const key = el.imageUrl.replace('idb://', '');
      const cached = await idbGet<string>(STORE_MEDIA, key);
      out.push({ ...el, imageUrl: cached ?? '' });
    } else {
      out.push(el);
    }
  }
  return out;
}

function cleanFirestoreObject<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) result[k] = v;
  }
  return result;
}

function projectToFirestorePayload(
  project: DesignProject,
  userId: string,
  elements: DesignElement[],
  isCreate: boolean
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: project.id,
    ownerId: userId,
    source: project.source,
    title: project.title.slice(0, 140) || 'Création Karta',
    type: project.type,
    occasion: project.occasion,
    language: project.language,
    formatKey: project.formatKey,
    status: project.status,
    widthCm: Math.min(50, Math.max(3, project.widthCm || 14.8)),
    heightCm: Math.min(60, Math.max(3, project.heightCm || 21)),
    palette: cleanFirestoreObject(project.palette as unknown as Record<string, unknown>),
    elements: elements.slice(0, 40).map((e) =>
      cleanFirestoreObject(e as unknown as Record<string, unknown>)
    ),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    base.createdAt = serverTimestamp();
  }
  if (project.eventGroup !== undefined) base.eventGroup = project.eventGroup.slice(0, 100);
  if (project.templateId !== undefined) base.templateId = project.templateId;
  if (project.compositionId !== undefined) base.compositionId = project.compositionId;
  if (project.ambianceId !== undefined) base.ambianceId = project.ambianceId;
  if (project.eventNames !== undefined) base.eventNames = project.eventNames;
  if (project.eventDate !== undefined) base.eventDate = project.eventDate;
  if (project.eventTime !== undefined) base.eventTime = project.eventTime;
  if (project.eventVenue !== undefined) base.eventVenue = project.eventVenue;
  if (project.eventContact !== undefined) base.eventContact = project.eventContact;
  if (project.eventMessage !== undefined) base.eventMessage = project.eventMessage;
  if (project.paperFinish !== undefined) base.paperFinish = project.paperFinish;
  if (project.goldFoil !== undefined) base.goldFoil = project.goldFoil;
  if (project.metallicFoil !== undefined) base.metallicFoil = project.metallicFoil;
  if (project.backSubtitle !== undefined) base.backSubtitle = project.backSubtitle;
  if (project.backMessage !== undefined) base.backMessage = project.backMessage;
  if (project.deletedAt !== undefined) base.deletedAt = project.deletedAt;

  return base;
}

const SESSION_PROFILE_KEY = 'karta_session_profile_v1';

export function readCachedProfile(): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(SESSION_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed || typeof parsed.uid !== 'string' || !parsed.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function writeCachedProfile(profile: UserProfile): Promise<void> {
  try {
    window.localStorage.setItem(SESSION_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota / privacy mode restrictions
  }
  await idbPut(STORE_KV, profile, 'profile');
}

export async function clearCachedProfile(): Promise<void> {
  try {
    window.localStorage.removeItem(SESSION_PROFILE_KEY);
  } catch {
    // ignore
  }
  await idbDelete(STORE_KV, 'profile');
}

export function isVerifiedAdmin(user: UserProfile | null): boolean {
  if (!user) return false;
  const fbUser = auth.currentUser;
  return Boolean(
    fbUser &&
      fbUser.email?.toLowerCase() === ADMIN_EMAIL &&
      fbUser.emailVerified
  );
}

export const dataRepository = {
  // ---- Auth ----
  async signInWithGoogle(): Promise<UserProfile> {
    await authPersistenceReady;
    const cred = await signInWithPopup(auth, googleProvider);
    const fbUser = cred.user;
    return this.ensureUserProfile({
      uid: fbUser.uid,
      email: fbUser.email || 'user@karta.app',
      firstName: (fbUser.displayName || fbUser.email?.split('@')[0] || 'Membre').slice(0, 80),
      emailVerified: fbUser.emailVerified,
      acceptedTerms: true,
    });
  },

  async signUpWithEmail(params: {
    firstName: string;
    email: string;
    password: string;
    language: UiLanguage;
    currency: CurrencyCode;
    unit: MeasureUnit;
    acceptedTerms: boolean;
  }): Promise<UserProfile> {
    await authPersistenceReady;
    const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
    const fbUser = cred.user;
    try {
      await sendEmailVerification(fbUser);
    } catch {
      // non-fatal if rate-limited
    }
    return this.ensureUserProfile({
      uid: fbUser.uid,
      email: fbUser.email || params.email.trim(),
      firstName: params.firstName.trim().slice(0, 80) || 'Membre',
      emailVerified: fbUser.emailVerified,
      language: params.language,
      currency: params.currency,
      unit: params.unit,
      acceptedTerms: params.acceptedTerms,
    });
  },

  async signInWithEmail(email: string, password: string): Promise<UserProfile> {
    await authPersistenceReady;
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const fbUser = cred.user;
    return this.ensureUserProfile({
      uid: fbUser.uid,
      email: fbUser.email || email.trim(),
      firstName: (fbUser.displayName || email.split('@')[0] || 'Membre').slice(0, 80),
      emailVerified: fbUser.emailVerified,
      acceptedTerms: true,
    });
  },

  async resetPassword(email: string): Promise<void> {
    await sendPasswordResetEmail(auth, email.trim());
  },

  async changePassword(newPassword: string): Promise<void> {
    if (!auth.currentUser) throw new Error('Non connecté.');
    await updatePassword(auth.currentUser, newPassword);
  },

  async signOutUser(): Promise<void> {
    await clearCachedProfile();
    await signOut(auth);
  },

  // ---- User Profile ----
  async ensureUserProfile(seed: {
    uid: string;
    email: string;
    firstName: string;
    emailVerified?: boolean;
    language?: UiLanguage;
    currency?: CurrencyCode;
    unit?: MeasureUnit;
    acceptedTerms?: boolean;
  }): Promise<UserProfile> {
    const ref = doc(db, 'users', seed.uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const d = snap.data();
        const profile: UserProfile = {
          uid: String(d.uid),
          firstName: String(d.firstName || seed.firstName),
          email: String(d.email || seed.email),
          emailVerified: auth.currentUser?.emailVerified ?? seed.emailVerified,
          language: (d.language as UiLanguage) || 'fr',
          currency: (d.currency as CurrencyCode) || 'EUR',
          unit: (d.unit as MeasureUnit) || 'cm',
          plan: (d.plan as 'standard' | 'pro') || 'standard',
          planRenewalAt: d.planRenewalAt ? String(d.planRenewalAt) : undefined,
          lastReceiptId: d.lastReceiptId ? String(d.lastReceiptId) : undefined,
          acceptedTerms: Boolean(d.acceptedTerms),
          favoritePaletteIds: Array.isArray(d.favoritePaletteIds) ? d.favoritePaletteIds : [],
          recentPaletteIds: Array.isArray(d.recentPaletteIds) ? d.recentPaletteIds : [],
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        };
        await writeCachedProfile(profile);
        return profile;
      }

      const now = new Date().toISOString();
      const newProfile: UserProfile = {
        uid: seed.uid,
        firstName: seed.firstName || 'Membre',
        email: seed.email,
        emailVerified: seed.emailVerified,
        language: seed.language || 'fr',
        currency: seed.currency || 'EUR',
        unit: seed.unit || 'cm',
        plan: 'standard',
        acceptedTerms: seed.acceptedTerms ?? true,
        favoritePaletteIds: [],
        recentPaletteIds: [],
        createdAt: now,
        updatedAt: now,
      };
      await setDoc(ref, {
        uid: newProfile.uid,
        firstName: newProfile.firstName,
        email: newProfile.email,
        language: newProfile.language,
        currency: newProfile.currency,
        unit: newProfile.unit,
        plan: 'standard',
        acceptedTerms: newProfile.acceptedTerms,
        favoritePaletteIds: [],
        recentPaletteIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeCachedProfile(newProfile);
      return newProfile;
    } catch (error) {
      const localCached = readCachedProfile();
      if (localCached && localCached.uid === seed.uid) {
        return {
          ...localCached,
          emailVerified: auth.currentUser?.emailVerified ?? localCached.emailVerified,
        };
      }
      const cached = await idbGet<UserProfile>(STORE_KV, 'profile');
      if (cached && cached.uid === seed.uid) {
        return {
          ...cached,
          emailVerified: auth.currentUser?.emailVerified ?? cached.emailVerified,
        };
      }
      handleFirestoreError(error, OperationType.WRITE, `users/${seed.uid}`);
    }
  },

  async updateUserPreferences(
    uid: string,
    patch: Partial<
      Pick<
        UserProfile,
        'firstName' | 'language' | 'currency' | 'unit' | 'favoritePaletteIds' | 'recentPaletteIds'
      >
    >
  ): Promise<void> {
    const ref = doc(db, 'users', uid);
    try {
      await updateDoc(ref, {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      const cached = readCachedProfile();
      if (cached && cached.uid === uid) {
        await writeCachedProfile({ ...cached, ...patch, updatedAt: new Date().toISOString() });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  },

  // ---- Projects ----
  async listProjects(uid: string | null): Promise<DesignProject[]> {
    if (!uid) {
      return idbGetAll<DesignProject>(STORE_PROJECTS);
    }
    try {
      const q = query(
        collection(db, 'users', uid, 'projects'),
        orderBy('updatedAt', 'desc'),
        limit(120)
      );
      const snap = await getDocs(q);
      const remote: DesignProject[] = [];
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        const hydrated = await hydrateMediaElements((d.elements as DesignElement[]) || []);
        const project: DesignProject = {
          id: String(d.id || docSnap.id),
          ownerId: String(d.ownerId),
          eventGroup: d.eventGroup ? String(d.eventGroup) : undefined,
          source: d.source === 'studio_pro' ? 'studio_pro' : 'standard',
          templateId: d.templateId ? String(d.templateId) : undefined,
          compositionId: d.compositionId ? String(d.compositionId) : undefined,
          ambianceId: d.ambianceId,
          title: String(d.title || 'Sans titre'),
          type: d.type,
          occasion: d.occasion,
          language: d.language,
          formatKey: d.formatKey,
          widthCm: Number(d.widthCm) || 14.8,
          heightCm: Number(d.heightCm) || 21,
          palette: d.palette,
          elements: hydrated,
          eventNames: d.eventNames ? String(d.eventNames) : undefined,
          eventDate: d.eventDate ? String(d.eventDate) : undefined,
          eventTime: d.eventTime ? String(d.eventTime) : undefined,
          eventVenue: d.eventVenue ? String(d.eventVenue) : undefined,
          eventContact: d.eventContact ? String(d.eventContact) : undefined,
          eventMessage: d.eventMessage ? String(d.eventMessage) : undefined,
          paperFinish: d.paperFinish,
          goldFoil: d.goldFoil,
          metallicFoil: d.metallicFoil,
          backSubtitle: d.backSubtitle,
          backMessage: d.backMessage,
          status: d.status || 'saved',
          deletedAt: d.deletedAt ?? null,
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        };
        remote.push(project);
        await idbPut(STORE_PROJECTS, project);
      }
      return remote;
    } catch {
      return idbGetAll<DesignProject>(STORE_PROJECTS);
    }
  },

  async saveProject(uid: string | null, project: DesignProject): Promise<DesignProject> {
    const now = new Date().toISOString();
    const safeProject: DesignProject = {
      ...project,
      id: sanitizeId(project.id),
      ownerId: uid ?? 'local_guest',
      updatedAt: now,
    };
    await idbPut(STORE_PROJECTS, safeProject);

    if (!uid) return safeProject;

    const stashedElements = await stashLargeMediaElements(safeProject.id, safeProject.elements);
    const ref = doc(db, 'users', uid, 'projects', safeProject.id);
    try {
      const existing = await getDoc(ref);
      const isCreate = !existing.exists();
      const payload = projectToFirestorePayload(safeProject, uid, stashedElements, isCreate);
      if (isCreate) {
        await setDoc(ref, payload);
      } else {
        await updateDoc(ref, payload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/projects/${safeProject.id}`);
    }
    return safeProject;
  },

  async deleteProjectForever(uid: string | null, projectId: string): Promise<void> {
    const id = sanitizeId(projectId);
    await idbDelete(STORE_PROJECTS, id);
    if (!uid) return;
    try {
      await deleteDoc(doc(db, 'users', uid, 'projects', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}/projects/${id}`);
    }
  },

  // ---- Guest Lists ----
  async listGuestLists(uid: string | null): Promise<SavedGuestList[]> {
    if (!uid) return idbGetAll<SavedGuestList>(STORE_GUEST_LISTS);
    try {
      const q = query(
        collection(db, 'users', uid, 'guestLists'),
        orderBy('updatedAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          ownerId: String(d.ownerId),
          name: String(d.name || 'Liste'),
          guests: Array.isArray(d.guests) ? d.guests : [],
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        };
      });
    } catch {
      return idbGetAll<SavedGuestList>(STORE_GUEST_LISTS);
    }
  },

  async saveGuestList(uid: string | null, list: SavedGuestList): Promise<void> {
    const safeList: SavedGuestList = {
      ...list,
      id: sanitizeId(list.id),
      ownerId: uid ?? 'local_guest',
      guests: list.guests.slice(0, 300),
      updatedAt: new Date().toISOString(),
    };
    await idbPut(STORE_GUEST_LISTS, safeList);
    if (!uid) return;
    const ref = doc(db, 'users', uid, 'guestLists', safeList.id);
    try {
      const snap = await getDoc(ref);
      const cleanGuests = safeList.guests.map((g) =>
        cleanFirestoreObject(g as unknown as Record<string, unknown>)
      );
      if (snap.exists()) {
        await updateDoc(ref, {
          id: safeList.id,
          ownerId: uid,
          name: safeList.name.slice(0, 120),
          guests: cleanGuests,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          id: safeList.id,
          ownerId: uid,
          name: safeList.name.slice(0, 120),
          guests: cleanGuests,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/guestLists/${safeList.id}`);
    }
  },

  // ---- Receipts & Atomic Pro Activation ----
  async listReceipts(uid: string | null): Promise<PaymentReceipt[]> {
    if (!uid) return idbGetAll<PaymentReceipt>(STORE_RECEIPTS);
    try {
      const q = query(
        collection(db, 'users', uid, 'receipts'),
        orderBy('createdAt', 'desc'),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          ownerId: String(d.ownerId),
          receiptNumber: String(d.receiptNumber),
          kind: d.kind,
          label: String(d.label),
          amount: Number(d.amount),
          currency: d.currency,
          provider: d.provider,
          accountRef: String(d.accountRef),
          status: 'paid',
          createdAt: toIsoString(d.createdAt),
        };
      });
    } catch {
      return idbGetAll<PaymentReceipt>(STORE_RECEIPTS);
    }
  },

  async activateProWithReceipt(params: {
    user: UserProfile;
    kind: PaymentReceipt['kind'];
    label: string;
    amount: number;
    currency: CurrencyCode;
    provider: PaymentProvider;
    accountRef: string;
  }): Promise<{ receipt: PaymentReceipt; updatedUser: UserProfile }> {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    const receiptId = sanitizeId(`rcp_${Date.now().toString(36)}_${suffix}`);
    const now = new Date();
    const renewal = new Date(now);
    if (params.kind === 'pro_annuel') renewal.setFullYear(renewal.getFullYear() + 1);
    else renewal.setMonth(renewal.getMonth() + 1);

    const receipt: PaymentReceipt = {
      id: receiptId,
      ownerId: params.user.uid,
      receiptNumber: `KS-${now.getFullYear()}-${suffix}`,
      kind: params.kind,
      label: params.label.slice(0, 160),
      amount: params.amount,
      currency: params.currency,
      provider: params.provider,
      accountRef: params.accountRef.trim().slice(0, 80),
      status: 'paid',
      createdAt: now.toISOString(),
    };

    const batch = writeBatch(db);
    const receiptRef = doc(db, 'users', params.user.uid, 'receipts', receiptId);
    const userRef = doc(db, 'users', params.user.uid);

    batch.set(receiptRef, {
      id: receipt.id,
      ownerId: receipt.ownerId,
      receiptNumber: receipt.receiptNumber,
      kind: receipt.kind,
      label: receipt.label,
      amount: receipt.amount,
      currency: receipt.currency,
      provider: receipt.provider,
      accountRef: receipt.accountRef,
      status: 'paid',
      createdAt: serverTimestamp(),
    });

    batch.update(userRef, {
      plan: 'pro',
      planRenewalAt: renewal.toISOString(),
      lastReceiptId: receiptId,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${params.user.uid}/receipts/${receiptId}`);
    }

    await idbPut(STORE_RECEIPTS, receipt);
    const updatedUser: UserProfile = {
      ...params.user,
      plan: 'pro',
      planRenewalAt: renewal.toISOString(),
      lastReceiptId: receiptId,
      updatedAt: now.toISOString(),
    };
    await writeCachedProfile(updatedUser);
    return { receipt, updatedUser };
  },

  // ---- Pricing Config ----
  async getPricingConfig(): Promise<PricingConfig> {
    try {
      const snap = await getDoc(doc(db, 'config', 'pricing'));
      if (snap.exists()) {
        const d = snap.data();
        return {
          standardMaxSavedProjects: Number(d.standardMaxSavedProjects) || 2,
          proEventEur: Number(d.proEventEur) ?? DEFAULT_PRICING_CONFIG.proEventEur,
          proMonthlyEur: Number(d.proMonthlyEur) ?? DEFAULT_PRICING_CONFIG.proMonthlyEur,
          proAnnualEur: Number(d.proAnnualEur) ?? DEFAULT_PRICING_CONFIG.proAnnualEur,
          updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : undefined,
        };
      }
    } catch {
      // fallback to default
    }
    return DEFAULT_PRICING_CONFIG;
  },

  async savePricingConfig(config: PricingConfig): Promise<void> {
    try {
      await setDoc(doc(db, 'config', 'pricing'), {
        standardMaxSavedProjects: Number(config.standardMaxSavedProjects) || 5,
        proEventEur: Number(config.proEventEur) || 0,
        proMonthlyEur: Number(config.proMonthlyEur) || 0,
        proAnnualEur: Number(config.proAnnualEur) || 0,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'config/pricing');
    }
  },

  // ---- Public Animated Invitations & RSVPs ----
  async publishPublicInvitation(
    uid: string,
    project: DesignProject,
    musicEnabled: boolean
  ): Promise<string> {
    const invId = sanitizeId(project.id);
    const stashedElements = await stashLargeMediaElements(invId, project.elements);
    const snapshot = cleanFirestoreObject({
      ...project,
      elements: stashedElements.map((e) =>
        cleanFirestoreObject(e as unknown as Record<string, unknown>)
      ),
    } as unknown as Record<string, unknown>);

    const ref = doc(db, 'publicInvitations', invId);
    try {
      const existingSnap = await getDoc(ref);
      const createdAtVal = existingSnap.exists()
        ? existingSnap.data().createdAt || serverTimestamp()
        : serverTimestamp();
      await setDoc(ref, {
        id: invId,
        ownerId: uid,
        title: project.title.slice(0, 140),
        musicEnabled,
        envelopeColor: project.palette.background.slice(0, 20),
        projectSnapshot: snapshot,
        createdAt: createdAtVal,
      });
      return invId;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `publicInvitations/${invId}`);
    }
  },

  async getPublicInvitation(invitationId: string): Promise<{
    id: string;
    title: string;
    musicEnabled: boolean;
    envelopeColor?: string;
    project: DesignProject;
  } | null> {
    const invId = sanitizeId(invitationId);
    try {
      const snap = await getDoc(doc(db, 'publicInvitations', invId));
      if (snap.exists()) {
        const d = snap.data();
        const proj = d.projectSnapshot as DesignProject;
        const hydrated = await hydrateMediaElements(proj.elements || []);
        return {
          id: String(d.id || invId),
          title: String(d.title),
          musicEnabled: Boolean(d.musicEnabled),
          envelopeColor: d.envelopeColor ? String(d.envelopeColor) : undefined,
          project: { ...proj, elements: hydrated },
        };
      }
    } catch {
      // try server fallback
    }
    return null;
  },

  async submitRsvp(
    invitationId: string,
    payload: { name: string; phone?: string; attending: boolean; message?: string }
  ): Promise<void> {
    const invId = sanitizeId(invitationId);
    const rsvpId = sanitizeId(`rsvp_${Date.now().toString(36)}_${Math.floor(Math.random() * 999)}`);
    const data: Record<string, unknown> = {
      id: rsvpId,
      name: payload.name.trim().slice(0, 100),
      attending: payload.attending,
      createdAt: serverTimestamp(),
    };
    if (payload.phone?.trim()) data.phone = payload.phone.trim().slice(0, 40);
    if (payload.message?.trim()) data.message = payload.message.trim().slice(0, 240);
    try {
      await setDoc(doc(db, 'publicInvitations', invId, 'rsvps', rsvpId), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `publicInvitations/${invId}/rsvps/${rsvpId}`);
    }
  },

  async listPublicRsvps(invitationId: string): Promise<
    Array<{
      id: string;
      name: string;
      phone?: string;
      attending: boolean;
      message?: string;
      createdAt: string;
    }>
  > {
    const invId = sanitizeId(invitationId);
    try {
      const q = query(
        collection(db, 'publicInvitations', invId, 'rsvps'),
        orderBy('createdAt', 'desc'),
        limit(200)
      );
      const snap = await getDocs(q);
      return snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          name: String(d.name || ''),
          phone: d.phone ? String(d.phone) : undefined,
          attending: Boolean(d.attending),
          message: d.message ? String(d.message) : undefined,
          createdAt: toIsoString(d.createdAt),
        };
      });
    } catch {
      return [];
    }
  },

  async deletePublicRsvp(invitationId: string, rsvpId: string): Promise<void> {
    const invId = sanitizeId(invitationId);
    const cleanRsvpId = sanitizeId(rsvpId);
    try {
      await deleteDoc(doc(db, 'publicInvitations', invId, 'rsvps', cleanRsvpId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `publicInvitations/${invId}/rsvps/${cleanRsvpId}`);
    }
  },

  // ---- GDPR Export & Account Wipe ----
  async exportUserDataJson(uid: string, profile: UserProfile): Promise<string> {
    const [projects, guestLists, receipts] = await Promise.all([
      this.listProjects(uid),
      this.listGuestLists(uid),
      this.listReceipts(uid),
    ]);
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        service: 'Karta Services',
        profile,
        projects,
        guestLists,
        receipts,
      },
      null,
      2
    );
  },

  async deleteUserAccountAndData(uid: string): Promise<void> {
    const [projects, guestLists, receipts] = await Promise.all([
      this.listProjects(uid),
      this.listGuestLists(uid),
      this.listReceipts(uid),
    ]);
    const batch = writeBatch(db);
    for (const p of projects) batch.delete(doc(db, 'users', uid, 'projects', p.id));
    for (const g of guestLists) batch.delete(doc(db, 'users', uid, 'guestLists', g.id));
    for (const r of receipts) batch.delete(doc(db, 'users', uid, 'receipts', r.id));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
    await idbClearAll();
    if (auth.currentUser) {
      await deleteUser(auth.currentUser);
    }
  },

  // ---- Admin helper (verified ulrich2t@gmail.com) ----
  async adminListUsers(): Promise<UserProfile[]> {
    try {
      const q = query(collection(db, 'users'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          uid: String(d.uid || docSnap.id),
          firstName: String(d.firstName || ''),
          email: String(d.email || ''),
          language: d.language || 'fr',
          currency: d.currency || 'EUR',
          unit: d.unit || 'cm',
          plan: d.plan || 'standard',
          acceptedTerms: Boolean(d.acceptedTerms),
          favoritePaletteIds: Array.isArray(d.favoritePaletteIds) ? d.favoritePaletteIds : [],
          recentPaletteIds: Array.isArray(d.recentPaletteIds) ? d.recentPaletteIds : [],
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        };
      });
    } catch {
      return [];
    }
  },

  async adminSetUserPlan(
    targetUid: string,
    plan: 'standard' | 'pro',
    durationDays?: number
  ): Promise<void> {
    const cleanUid = sanitizeId(targetUid);
    const patch: Record<string, unknown> = {
      plan,
      updatedAt: serverTimestamp(),
    };
    if (plan === 'pro' && durationDays && durationDays > 0) {
      patch.planRenewalAt = new Date(
        Date.now() + durationDays * 24 * 60 * 60 * 1000
      ).toISOString();
    }
    try {
      await updateDoc(doc(db, 'users', cleanUid), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${cleanUid}`);
    }
  },
};
