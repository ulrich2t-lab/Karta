import React, { useState } from 'react';
import { X, Mail, Lock, User, CheckCircle2, AlertCircle } from 'lucide-react';
import type { CurrencyCode, MeasureUnit, UiLanguage, UserProfile } from '../types/karta.ts';
import { t } from '../data/i18n.ts';
import { dataRepository } from '../utils/dataRepository.ts';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (profile: UserProfile) => void;
  lang: UiLanguage;
  currency: CurrencyCode;
  unit: MeasureUnit;
  reasonMessage?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
  lang,
  currency,
  unit,
  reasonMessage,
}) => {
  const copy = t(lang);
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signup');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return 'La connexion par e-mail doit être activée dans la console Firebase (Authentication > Sign-in method > Email/Password). Utilisez Google en attendant.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'E-mail ou mot de passe incorrect.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'Un compte existe déjà avec cet e-mail. Connectez-vous.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Fenêtre de connexion fermée avant validation.';
    }
    return 'Connexion impossible pour le moment. Vérifiez vos informations.';
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const profile = await dataRepository.signInWithGoogle();
      onAuthenticated(profile);
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'reset') {
        await dataRepository.resetPassword(email);
        setNotice('Un lien de réinitialisation a été envoyé à votre adresse e-mail.');
        setLoading(false);
        return;
      }
      if (mode === 'signup') {
        if (!acceptTerms) {
          setError('Veuillez accepter les conditions d’utilisation.');
          setLoading(false);
          return;
        }
        const profile = await dataRepository.signUpWithEmail({
          firstName: firstName || email.split('@')[0],
          email,
          password,
          language: lang,
          currency,
          unit,
          acceptedTerms: true,
        });
        onAuthenticated(profile);
        onClose();
      } else {
        const profile = await dataRepository.signInWithEmail(email, password);
        onAuthenticated(profile);
        onClose();
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B122C]/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#16204A]">
              {mode === 'signin'
                ? copy.authTitleSignIn
                : mode === 'reset'
                  ? copy.authForgotPassword
                  : copy.authTitleSignUp}
            </h2>
            {reasonMessage && (
              <p className="mt-1 text-xs text-stone-600">{reasonMessage}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-lg border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-900 transition hover:bg-stone-50 disabled:opacity-60"
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#16204A] text-[11px] font-bold text-amber-300">
            G
          </span>
          {copy.authGoogle}
        </button>

        <div className="my-4 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-stone-400">
          <span className="h-px flex-1 bg-stone-200" />
          {copy.authOrEmail}
          <span className="h-px flex-1 bg-stone-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-stone-700">
                {copy.authFirstName}
              </span>
              <div className="relative">
                <User className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-stone-300 pl-9 pr-3 text-sm"
                />
              </div>
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-stone-700">
              {copy.authEmail}
            </span>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-stone-300 pl-9 pr-3 text-sm"
              />
            </div>
          </label>

          {mode !== 'reset' && (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-stone-700">
                {copy.authPassword}
              </span>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-stone-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-stone-300 pl-9 pr-3 text-sm"
                />
              </div>
            </label>
          )}

          {mode === 'signup' && (
            <label className="flex items-start gap-2 text-xs text-stone-600">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-amber-600"
              />
              <span>{copy.authAcceptTerms}</span>
            </label>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-[46px] w-full rounded-lg bg-[#16204A] px-4 text-sm font-bold text-[#F2CE7A] transition hover:bg-[#21306B] disabled:opacity-60"
          >
            {loading
              ? '...'
              : mode === 'signin'
                ? copy.authSubmitSignIn
                : mode === 'reset'
                  ? 'Envoyer le lien'
                  : copy.authSubmitSignUp}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
          {mode === 'signin' ? (
            <>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className="font-semibold text-[#16204A] underline"
              >
                Créer un compte
              </button>
              <button
                type="button"
                onClick={() => setMode('reset')}
                className="hover:underline"
              >
                {copy.authForgotPassword}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setMode('signin')}
              className="font-semibold text-[#16204A] underline"
            >
              Déjà un compte ? Se connecter
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
