import React, { useEffect, useState } from 'react';
import { X, Mail, Lock, User, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { sendEmailVerification } from 'firebase/auth';
import type { CurrencyCode, MeasureUnit, UiLanguage, UserProfile } from '../types/karta.ts';
import { t } from '../data/i18n.ts';
import { dataRepository } from '../utils/dataRepository.ts';
import { ADMIN_EMAIL, auth } from '../utils/firebase.ts';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (profile: UserProfile) => void;
  lang: UiLanguage;
  currency: CurrencyCode;
  unit: MeasureUnit;
  reasonMessage?: string;
  initialMode?: 'signin' | 'signup' | 'reset';
  adminOnly?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onAuthenticated,
  lang,
  currency,
  unit,
  reasonMessage,
  initialMode = 'signup',
  adminOnly = false,
}) => {
  const copy = t(lang);
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(adminOnly ? 'signin' : initialMode);
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState(adminOnly ? ADMIN_EMAIL : '');
  const [password, setPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);

  useEffect(() => {
    if (open) {
      setMode(adminOnly ? 'signin' : initialMode);
      setEmail(adminOnly ? ADMIN_EMAIL : '');
      setPassword('');
      setError(null);
      setNotice(null);
      setNeedsVerify(false);
    }
  }, [open, initialMode, adminOnly]);

  if (!open) return null;

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return adminOnly
        ? 'Activez E-mail/Mot de passe dans la console Firebase (Authentication > Sign-in method).'
        : 'Cette méthode de connexion n’est pas encore activée dans la console Firebase (Authentication > Sign-in method). Utilisez le bouton Google.';
    }
    if (msg.includes('auth/unauthorized-domain')) {
      return `Ce domaine (${window.location.hostname}) n’est pas encore autorisé dans la console Firebase (Authentication > Settings > Domaines autorisés).`;
    }
    if (msg.includes('auth/popup-blocked')) {
      return 'La fenêtre de connexion Google a été bloquée par le navigateur. Autorisez les pop-ups pour ce site puis réessayez.';
    }
    if (msg.includes('auth/cancelled-popup-request')) {
      return 'Une autre fenêtre de connexion est déjà en cours. Veuillez patienter.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Fenêtre de connexion Google fermée avant validation.';
    }
    if (msg.includes('auth/account-exists-with-different-credential')) {
      return 'Un compte existe déjà avec cette adresse Gmail via mot de passe. Connectez-vous d’abord par e-mail.';
    }
    if (msg.includes('auth/network-request-failed')) {
      return 'Connexion internet interrompue. Vérifiez votre réseau puis réessayez.';
    }
    if (
      msg.includes('auth/invalid-credential') ||
      msg.includes('auth/wrong-password') ||
      msg.includes('auth/user-not-found')
    ) {
      return 'E-mail ou mot de passe incorrect.';
    }
    if (msg.includes('auth/too-many-requests')) {
      return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'Un compte existe déjà avec cet e-mail. Connectez-vous.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Le mot de passe doit contenir au moins 6 caractères.';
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

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setError(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setNotice('E-mail de vérification envoyé. Cliquez sur le lien reçu puis reconnectez-vous.');
    } catch {
      setError('Envoi impossible pour le moment. Patientez une minute puis réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setNeedsVerify(false);

    const normalizedEmail = email.trim().toLowerCase();
    if (adminOnly && normalizedEmail !== ADMIN_EMAIL) {
      setError('Accès réservé à l’adresse administrateur autorisée.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        await dataRepository.resetPassword(email);
        setNotice(
          adminOnly
            ? `Un lien pour définir ou réinitialiser votre mot de passe a été envoyé à ${ADMIN_EMAIL}.`
            : 'Un lien de réinitialisation a été envoyé à votre adresse e-mail.'
        );
        setLoading(false);
        return;
      }

      if (!adminOnly && mode === 'signup') {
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
        if (adminOnly && auth.currentUser && !auth.currentUser.emailVerified) {
          setNeedsVerify(true);
          setError(
            'Votre adresse e-mail n’est pas encore vérifiée. Validez le lien reçu dans votre boîte mail avant d’ouvrir l’espace admin.'
          );
          setLoading(false);
          return;
        }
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              {adminOnly && <ShieldCheck className="h-5 w-5 text-amber-700" />}
              <h2 className="font-serif text-xl font-bold text-[#0F0E12]">
                {adminOnly
                  ? mode === 'reset'
                    ? 'Réinitialiser le mot de passe admin'
                    : 'Accès Administrateur'
                  : mode === 'signin'
                    ? copy.authTitleSignIn
                    : mode === 'reset'
                      ? copy.authForgotPassword
                      : copy.authTitleSignUp}
              </h2>
            </div>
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

        {!adminOnly && (
          <>
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogle}
              className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-lg border border-stone-300 bg-white px-4 text-sm font-semibold text-stone-900 shadow-xs transition hover:border-stone-400 hover:bg-stone-50 disabled:opacity-60"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.08.72-2.45 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.94H1.29v3.1A12 12 0 0 0 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4.01-3.1Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.29 6.6l4.01 3.1c.94-2.83 3.58-4.94 6.7-4.94Z"
                />
              </svg>
              {copy.authGoogle}
            </button>

            <div className="my-4 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-stone-400">
              <span className="h-px flex-1 bg-stone-200" />
              {copy.authOrEmail}
              <span className="h-px flex-1 bg-stone-200" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className={adminOnly ? 'mt-5 space-y-3' : 'space-y-3'}>
          {!adminOnly && mode === 'signup' && (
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
                autoComplete="email"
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
                  autoComplete="current-password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-stone-300 pl-9 pr-3 text-sm"
                />
              </div>
            </label>
          )}

          {!adminOnly && mode === 'signup' && (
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
            <div className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {needsVerify && (
                <button
                  type="button"
                  onClick={() => void handleResendVerification()}
                  className="font-bold text-rose-900 underline"
                >
                  Renvoyer l’e-mail de vérification
                </button>
              )}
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
            className="min-h-[46px] w-full rounded-lg bg-[#0F0E12] px-4 text-sm font-bold text-[#F2CE7A] transition hover:bg-stone-800 disabled:opacity-60"
          >
            {loading
              ? '...'
              : mode === 'reset'
                ? 'Envoyer le lien'
                : adminOnly
                  ? 'Ouvrir l’espace admin'
                  : mode === 'signin'
                    ? copy.authSubmitSignIn
                    : copy.authSubmitSignUp}
          </button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
          {adminOnly ? (
            mode === 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError(null);
                  setNotice(null);
                }}
                className="font-medium text-stone-600 hover:text-[#0F0E12] hover:underline"
              >
                Mot de passe oublié ou non défini ?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setNotice(null);
                }}
                className="font-semibold text-[#0F0E12] underline"
              >
                Retour à la connexion admin
              </button>
            )
          ) : mode === 'signin' ? (
            <>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className="font-semibold text-[#0F0E12] underline"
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
              className="font-semibold text-[#0F0E12] underline"
            >
              Déjà un compte ? Se connecter
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
