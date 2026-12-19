import type {
  CurrencyCode,
  PaymentProvider,
  PaymentReceipt,
  UserProfile,
} from '../types/karta.ts';
import { dataRepository } from './dataRepository.ts';

/**
 * Isolated payment gateway simulator for Karta Services.
 * Uses Firebase atomic batch write (receipt + Pro plan activation)
 * so the upgrade persists across devices.
 * To connect a live PSP (Stripe, PayPal, Flutterwave, etc.), replace
 * only this function while preserving its return contract.
 */
export async function processSimulatedPayment(params: {
  user: UserProfile;
  provider: PaymentProvider;
  accountRef: string;
  kind: PaymentReceipt['kind'];
  label: string;
  amount: number;
  currency: CurrencyCode;
}): Promise<{
  receipt: PaymentReceipt;
  updatedUser: UserProfile;
}> {
  const cleanRef = params.accountRef.trim();
  if (cleanRef.length < 2) {
    throw new Error('Veuillez saisir une référence de paiement valide.');
  }

  // Simulate realistic PSP confirmation delay
  await new Promise((r) => setTimeout(r, 600));

  return dataRepository.activateProWithReceipt({
    user: params.user,
    kind: params.kind,
    label: params.label,
    amount: params.amount,
    currency: params.currency,
    provider: params.provider,
    accountRef: cleanRef,
  });
}
