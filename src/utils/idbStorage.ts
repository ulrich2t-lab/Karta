import type {
  CustomDesignRequest,
  DesignProject,
  LocalUserAccount,
  PaymentReceipt,
  PricingGridConfig,
  PrintOrder,
  TemplateItem,
} from '../types/fetecarte.ts';
import { DEFAULT_PRICING_GRID } from '../data/offers.ts';

const DB_NAME = 'FeteCarteDB';
const DB_VERSION = 1;

const STORES = [
  'auth',
  'projects',
  'receipts',
  'printOrders',
  'customRequests',
  'settings',
] as const;

type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponible'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const store of STORES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Erreur IndexedDB'));
  });
  return dbPromise;
}

async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  try {
    const db = await openDatabase();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function getByIdFromStore<T>(storeName: StoreName, id: string): Promise<T | null> {
  try {
    const db = await openDatabase();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(id);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function putInStore<T extends { id: string }>(storeName: StoreName, value: T): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const idbStorage = {
  // User profile (simple local account: firstName + phone, upgradeable to real auth later)
  async getCurrentUser(): Promise<LocalUserAccount | null> {
    const record = await getByIdFromStore<{ id: string; user: LocalUserAccount | null }>(
      'auth',
      'current_session'
    );
    return record?.user ?? null;
  },

  async saveCurrentUser(user: LocalUserAccount | null): Promise<void> {
    await putInStore('auth', { id: 'current_session', user });
    if (user) {
      await putInStore('auth', { ...user, id: `user_${user.id}` });
    }
  },

  async listKnownUsers(): Promise<LocalUserAccount[]> {
    const all = await getAllFromStore<Record<string, unknown>>('auth');
    return all
      .filter((row) => typeof row.id === 'string' && row.id.startsWith('user_'))
      .map((row) => ({
        id: String(row.id).replace(/^user_/, ''),
        firstName: String(row.firstName ?? ''),
        phone: String(row.phone ?? ''),
        plan: row.plan === 'pro' ? 'pro' : 'standard',
        proActivatedAt: typeof row.proActivatedAt === 'string' ? row.proActivatedAt : undefined,
        createdAt: String(row.createdAt ?? new Date().toISOString()),
      }));
  },

  // Projects ("Mes créations")
  async listProjects(): Promise<DesignProject[]> {
    const items = await getAllFromStore<DesignProject>('projects');
    return items.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  },

  async saveProject(project: DesignProject): Promise<void> {
    await putInStore('projects', project);
  },

  async deleteProject(projectId: string): Promise<void> {
    await deleteFromStore('projects', projectId);
  },

  // Payment receipts
  async listReceipts(): Promise<PaymentReceipt[]> {
    const items = await getAllFromStore<PaymentReceipt>('receipts');
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async saveReceipt(receipt: PaymentReceipt): Promise<void> {
    await putInStore('receipts', receipt);
  },

  // Print orders
  async listPrintOrders(): Promise<PrintOrder[]> {
    const items = await getAllFromStore<PrintOrder>('printOrders');
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async savePrintOrder(order: PrintOrder): Promise<void> {
    await putInStore('printOrders', order);
  },

  // Custom-made briefs ("Service sur mesure")
  async listCustomRequests(): Promise<CustomDesignRequest[]> {
    const items = await getAllFromStore<CustomDesignRequest>('customRequests');
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async saveCustomRequest(req: CustomDesignRequest): Promise<void> {
    await putInStore('customRequests', req);
  },

  // Admin editable settings (pricing grid + custom templates)
  async getPricingGrid(): Promise<PricingGridConfig> {
    const saved = await getByIdFromStore<{ id: string; grid: PricingGridConfig }>(
      'settings',
      'pricing_grid'
    );
    return saved?.grid ?? DEFAULT_PRICING_GRID;
  },

  async savePricingGrid(grid: PricingGridConfig): Promise<void> {
    await putInStore('settings', { id: 'pricing_grid', grid });
  },

  async getCustomTemplates(): Promise<TemplateItem[] | null> {
    const saved = await getByIdFromStore<{ id: string; templates: TemplateItem[] }>(
      'settings',
      'templates_catalog'
    );
    return saved?.templates ?? null;
  },

  async saveCustomTemplates(templates: TemplateItem[]): Promise<void> {
    await putInStore('settings', { id: 'templates_catalog', templates });
  },
};
