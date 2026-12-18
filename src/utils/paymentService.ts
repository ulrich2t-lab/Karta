import type {
  LocalUserAccount,
  PaymentProvider,
  PaymentReceipt,
} from '../types/fetecarte.ts';
import { idbStorage } from './idbStorage.ts';

/**
 * Module de paiement isolé (FêteCarte).
 * Pour l’instant simulé localement : valider le choix de moyen de paiement
 * (Orange Money, Airtel Money, Moov Money, Nita, Carte), activer l’offre Pro
 * et enregistrer un reçu horodaté dans IndexedDB.
 *
 * Pour brancher un vrai PSP plus tard (FedaPay, CinetPay, PayDunya, etc.),
 * remplacer uniquement la fonction `processSimulatedPayment`.
 */
export async function processSimulatedPayment(params: {
  user: LocalUserAccount | null;
  provider: PaymentProvider;
  accountRef: string;
  kind: PaymentReceipt['kind'];
  label: string;
  amountXof: number;
  activatePro?: boolean;
}): Promise<{
  receipt: PaymentReceipt;
  updatedUser: LocalUserAccount | null;
}> {
  const { user, provider, accountRef, kind, label, amountXof, activatePro } = params;

  const cleanRef = accountRef.trim();
  if (cleanRef.length < 3) {
    throw new Error('Veuillez saisir votre numéro ou référence de paiement.');
  }

  // Petit délai réaliste de confirmation réseau simulée
  await new Promise((r) => setTimeout(r, 650));

  const now = new Date().toISOString();
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const receipt: PaymentReceipt = {
    id: `pay_${Date.now().toString(36)}_${suffix}`,
    receiptNumber: `FC-${new Date().getFullYear()}-${suffix}`,
    userId: user?.id ?? 'visiteur_local',
    userName: user?.firstName ?? 'Client FêteCarte',
    userPhone: user?.phone ?? cleanRef,
    kind,
    label,
    amountXof,
    provider,
    accountRef: cleanRef,
    status: 'paye',
    createdAt: now,
  };

  await idbStorage.saveReceipt(receipt);

  let updatedUser = user;
  if (activatePro) {
    if (user) {
      updatedUser = {
        ...user,
        plan: 'pro',
        proActivatedAt: now,
      };
    } else {
      updatedUser = {
        id: `usr_${Date.now().toString(36)}`,
        firstName: 'Membre Studio',
        phone: cleanRef,
        plan: 'pro',
        proActivatedAt: now,
        createdAt: now,
      };
    }
    await idbStorage.saveCurrentUser(updatedUser);
  }

  return { receipt, updatedUser };
}
