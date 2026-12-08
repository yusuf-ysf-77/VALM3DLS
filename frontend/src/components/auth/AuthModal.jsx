"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { useAuth } from "@/lib/authContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { fetchAuthConfigApi } from "@/lib/apiClient";
import { useLenisControl } from "@/components/common/SmoothScrollProvider";
import { useTrackLoading } from "@/components/common/LoadingPopupProvider";
import { ButtonArrow, CrosshairMark } from "@/components/common/DossierMarks";

export default function AuthModal() {
  const {
    authModalOpen,
    authModalTab,
    closeAuthModal,
    login,
    register,
    loginWithGoogle,
  } = useAuth();
  const { t } = useLanguage();
  const { stopLenis, startLenis } = useLenisControl();

  const [tab, setTab] = useState(authModalTab || "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [googleNotice, setGoogleNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authConfig, setAuthConfig] = useState({
    googleEnabled: false,
    googleClientId: null,
    maxHistoryPerUser: 10,
  });

  const googleBtnHostRef = useRef(null);
  const [lastOpenTick, setLastOpenTick] = useState(false);

  useTrackLoading(
    "auth-submit",
    submitting,
    t.loading.authTitle,
    t.loading.authSub
  );

  if (authModalOpen !== lastOpenTick) {
    setLastOpenTick(authModalOpen);
    if (authModalOpen) {
      setTab(authModalTab || "login");
      setError("");
      setGoogleNotice("");
    }
  }

  // Pause Lenis & close on Escape while modal open
  useEffect(() => {
    if (!authModalOpen || typeof window === "undefined") return undefined;
    stopLenis();
    const onKey = (e) => {
      if (e.key === "Escape") closeAuthModal();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      startLenis();
    };
  }, [authModalOpen, stopLenis, startLenis, closeAuthModal]);

  // Fetch /api/auth/config when modal opens to check whether Google OAuth is active
  useEffect(() => {
    if (!authModalOpen) return undefined;
    let cancelled = false;

    async function loadCfg() {
      try {
        const cfg = await fetchAuthConfigApi();
        if (!cancelled && cfg) {
          setAuthConfig({
            googleEnabled: Boolean(cfg.googleEnabled),
            googleClientId: cfg.googleClientId || null,
            maxHistoryPerUser: Number(cfg.maxHistoryPerUser || 10),
          });
        }
      } catch {
        if (!cancelled) {
          setAuthConfig({
            googleEnabled: false,
            googleClientId: null,
            maxHistoryPerUser: 10,
          });
        }
      }
    }

    loadCfg();
    return () => {
      cancelled = true;
    };
  }, [authModalOpen]);

  // Load Google Identity Services only when googleEnabled === true
  useEffect(() => {
    if (!authModalOpen || !authConfig.googleEnabled || !authConfig.googleClientId) {
      return undefined;
    }
    if (typeof window === "undefined") return undefined;

    let cancelled = false;

    const initGsi = () => {
      if (cancelled || !window.google?.accounts?.id || !googleBtnHostRef.current) return;
      window.google.accounts.id.initialize({
        client_id: authConfig.googleClientId,
        callback: async (response) => {
          if (!response?.credential) return;
          setError("");
          setGoogleNotice("");
          setSubmitting(true);
          try {
            await loginWithGoogle(response.credential);
          } catch (err) {
            setError(err?.message || "Login Google gagal.");
          } finally {
            setSubmitting(false);
          }
        },
      });
      googleBtnHostRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnHostRef.current, {
        theme: "filled_black",
        size: "large",
        width: 360,
        text: "continue_with",
      });
    };

    if (window.google?.accounts?.id) {
      initGsi();
    } else {
      const existing = document.querySelector('script[data-valmedls-gsi="true"]');
      if (existing) {
        existing.addEventListener("load", initGsi, { once: true });
      } else {
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.dataset.valmedlsGsi = "true";
        script.addEventListener("load", initGsi, { once: true });
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [authModalOpen, authConfig.googleEnabled, authConfig.googleClientId, loginWithGoogle]);

  if (!authModalOpen || typeof document === "undefined") return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setGoogleNotice("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes("@") || !password) {
      setError(t.auth.invalidForm);
      return;
    }
    if (tab === "register" && (!name.trim() || password.length < 6)) {
      setError(password.length < 6 ? t.auth.passwordTooShort : t.auth.invalidForm);
      return;
    }

    setSubmitting(true);
    try {
      if (tab === "login") {
        await login({ email: trimmedEmail, password });
      } else {
        await register({ name: name.trim(), email: trimmedEmail, password });
      }
      setPassword("");
    } catch (err) {
      setError(err?.message || "Autentikasi gagal.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleFallbackClick = () => {
    setError("");
    setGoogleNotice(t.auth.googleNotConfiguredInfo);
  };

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="valmedls-auth-title"
        data-lenis-prevent
        className="dossier-frame w-full max-w-md bg-[#111214]/96 text-[#f7f7f1] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#0a0a0a] bg-[#c7ff2e] px-6 py-4 text-[#0a0a0a]">
          <div className="flex items-center gap-3">
            <Image
              src="/logo-inverted.png"
              alt="VALMEDLS Logo"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 object-cover"
            />
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] opacity-80">
                {t.auth.eyebrow}
              </p>
              <h2
                id="valmedls-auth-title"
                className="font-display text-2xl font-extrabold uppercase leading-tight tracking-[0.03em]"
              >
                {tab === "login" ? t.auth.loginTitle : t.auth.registerTitle}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="btn-tactile btn-obsidian px-3 py-1.5 font-mono text-[10px] font-bold"
          >
            ESC
          </button>
        </div>

        <div className="p-6 text-xs">
          {/* Tab Switcher */}
          <div className="grid grid-cols-2 gap-1.5 border border-[#c9d0d6]/18 bg-[#0a0a0a] p-1 font-display text-sm font-extrabold uppercase tracking-wider">
            <button
              type="button"
              onClick={() => {
                setTab("login");
                setError("");
                setGoogleNotice("");
              }}
              className={`py-2 transition-colors ${
                tab === "login"
                  ? "bg-[#c7ff2e] text-[#0a0a0a]"
                  : "text-[#c9d0d6] hover:text-[#f7f7f1]"
              }`}
            >
              {t.auth.tabLogin}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setError("");
                setGoogleNotice("");
              }}
              className={`py-2 transition-colors ${
                tab === "register"
                  ? "bg-[#c7ff2e] text-[#0a0a0a]"
                  : "text-[#c9d0d6] hover:text-[#f7f7f1]"
              }`}
            >
              {t.auth.tabRegister}
            </button>
          </div>

          <p className="mt-3.5 text-[11px] leading-relaxed text-[#c9d0d6]">{t.auth.subtitle}</p>

          {error && (
            <div
              role="alert"
              className="mt-3.5 border border-[#ef4444]/65 bg-[#ef4444]/14 px-3.5 py-2.5 text-[11px] font-semibold text-[#fca5a5]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {tab === "register" && (
              <label htmlFor="auth-name" className="block">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c9d0d6]">
                  {t.auth.nameLabel}
                </span>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.auth.namePlaceholder}
                  className="mt-1 h-10 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                  required
                />
              </label>
            )}

            <label htmlFor="auth-email" className="block">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c9d0d6]">
                {t.auth.emailLabel}
              </span>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="mt-1 h-10 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 font-mono text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                required
              />
            </label>

            <label htmlFor="auth-password" className="block">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#c9d0d6]">
                {t.auth.passwordLabel}
              </span>
              <input
                id="auth-password"
                type="password"
                autoComplete={tab === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="mt-1 h-10 w-full border border-[#c9d0d6]/25 bg-[#17191d] px-3.5 font-mono text-xs text-[#f7f7f1] placeholder:text-[#6f7780] focus:border-[#c7ff2e] focus:bg-[#0a0a0a] focus:outline-none"
                required
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="btn-tactile btn-lime w-full py-2.5 font-display text-base font-extrabold uppercase tracking-[0.12em] disabled:opacity-60"
            >
              <span>
                {submitting
                  ? t.auth.submitting
                  : tab === "login"
                    ? t.auth.submitLogin
                    : t.auth.submitRegister}
              </span>
              <ButtonArrow size={17} />
            </button>
          </form>

          {/* Divider */}
          <div className="my-4 flex items-center gap-3 font-mono text-[10px] font-bold uppercase text-[#6f7780]">
            <span className="h-px flex-1 bg-[#c9d0d6]/18" />
            <span>{t.auth.orDivider}</span>
            <span className="h-px flex-1 bg-[#c9d0d6]/18" />
          </div>

          {/* Google OAuth (Option 2B — Real GSI when configured, clean friendly fallback when empty) */}
          {authConfig.googleEnabled && authConfig.googleClientId ? (
            <div ref={googleBtnHostRef} className="flex min-h-10 items-center justify-center" />
          ) : (
            <button
              type="button"
              onClick={handleGoogleFallbackClick}
              className="btn-tactile btn-outline w-full py-2.5 font-sans text-xs font-semibold text-[#f7f7f1]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.2-4.8 9.2-7.3 0-.5-.1-.9-.1-1.3H12z"
                />
              </svg>
              <span>{t.auth.googleBtn}</span>
            </button>
          )}

          {googleNotice && (
            <div
              role="status"
              className="mt-3 flex items-start gap-2.5 border border-[#c7ff2e]/45 bg-[#c7ff2e]/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#f7f7f1]"
            >
              <CrosshairMark size={14} className="mt-0.5 text-[#c7ff2e]" />
              <span>{googleNotice}</span>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
