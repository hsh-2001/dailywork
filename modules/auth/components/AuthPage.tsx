"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  isSignInWithEmailLink,
  sendEmailVerification,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  updateProfile,
} from "firebase/auth";
import { authSessionQueryKey } from "@/modules/auth/hooks/auth-session.hook";
import { getFirebaseAuth } from "@/modules/auth/server/firebase";
import { useLanguage } from "@/i18n/LanguageProvider";

const EMAIL_STORAGE_KEY = "daily-work-email-link-address";
const NAME_STORAGE_KEY = "daily-work-email-link-name";

export default function AuthPage({ isSignUp }: { isSignUp: boolean }) {
  const { t } = useLanguage();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [signInMethod, setSignInMethod] = useState<"password" | "email-link">("email-link");
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [isCompletingLink, setIsCompletingLink] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const search = new URLSearchParams(window.location.search);
      if (search.get("mode") !== "signIn" || !search.has("oobCode")) return;
      const auth = getFirebaseAuth();
      if (!isSignInWithEmailLink(auth, window.location.href)) return;
      setIsCompletingLink(true);
      setEmail(window.localStorage.getItem(EMAIL_STORAGE_KEY) || "");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to initialize Firebase Authentication.");
    }
  }, []);

  function getReturnPath() {
    const requestedPath = new URLSearchParams(window.location.search).get("next");
    if (requestedPath?.startsWith("/") && !requestedPath.startsWith("//")) {
      const nextUrl = new URL(requestedPath, window.location.origin);
      if (nextUrl.origin === window.location.origin && !nextUrl.pathname.startsWith("/auth/")) {
        return `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`;
      }
    }
    return "/dashboard";
  }

  async function establishAppSession(idToken: string) {
    const response = await fetch("/api/auth/firebase-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    const responseText = await response.text();
    let result: { message?: string } | null = null;
    try {
      result = JSON.parse(responseText) as { message?: string };
    } catch {
      // A platform error page may be returned as HTML rather than JSON.
    }
    if (!response.ok) throw new Error(result?.message || `Unable to start your session (${response.status}).`);
    await queryClient.invalidateQueries({ queryKey: authSessionQueryKey });
    router.replace(getReturnPath());
    router.refresh();
  }

  async function establishLocalSession(endpoint: string, payload: Record<string, string>) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => null) as { message?: string } | null;
    if (!response.ok) throw new Error(result?.message || `Unable to sign in (${response.status}).`);
    await queryClient.invalidateQueries({ queryKey: authSessionQueryKey });
    router.replace(getReturnPath());
    router.refresh();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const enteredEmail = String(form.get("email") || "").trim().toLowerCase();

    try {
      if (isCompletingLink) {
        const auth = getFirebaseAuth();
        if (!isSignInWithEmailLink(auth, window.location.href)) {
          throw new Error("This sign-in link is invalid or has expired. Request a new link.");
        }
        const credential = await signInWithEmailLink(auth, enteredEmail, window.location.href);
        const savedName = window.localStorage.getItem(NAME_STORAGE_KEY)?.trim();
        if (savedName && !credential.user.displayName) {
          await updateProfile(credential.user, { displayName: savedName });
        }
        window.localStorage.removeItem(EMAIL_STORAGE_KEY);
        window.localStorage.removeItem(NAME_STORAGE_KEY);
        await establishAppSession(await credential.user.getIdToken(true));
        return;
      }

      const name = String(form.get("name") || "").trim();
      if (isSignUp && (!name || name.length > 255)) throw new Error("Enter a name of 1 to 255 characters.");
      if (!enteredEmail) throw new Error("Enter a valid email address.");

      if (isResettingPassword) {
        setNotice("Passwords for Your Daily accounts can be changed from Profile after signing in with the current password. Email reset is not available for these accounts.");
        return;
      }

      if (isSignUp) {
        const password = String(form.get("password") || "");
        const confirmPassword = String(form.get("confirmPassword") || "");
        if (password.length < 6) throw new Error("Use a password with at least 6 characters.");
        if (password !== confirmPassword) throw new Error("Passwords do not match.");
        await establishLocalSession("/api/auth/password-sign-up", { name, email: enteredEmail, password });
        return;
      }

      if (!isSignUp && signInMethod === "password") {
        const password = String(form.get("password") || "");
        if (!password) throw new Error("Enter your password.");
        await establishLocalSession("/api/auth/password-session", { email: enteredEmail, password });
        return;
      }

      const auth = getFirebaseAuth();
      const continueUrl = new URL("/auth/sign-in", window.location.origin);
      const next = new URLSearchParams(window.location.search).get("next");
      if (next?.startsWith("/") && !next.startsWith("//")) continueUrl.searchParams.set("next", next);
      window.localStorage.setItem(EMAIL_STORAGE_KEY, enteredEmail);
      if (isSignUp) window.localStorage.setItem(NAME_STORAGE_KEY, name);
      else window.localStorage.removeItem(NAME_STORAGE_KEY);

      await sendSignInLinkToEmail(auth, enteredEmail, {
        url: continueUrl.toString(),
        handleCodeInApp: true,
      });
      setEmail(enteredEmail);
      setNotice(`We sent a sign-in link to ${enteredEmail}. Open it to ${isSignUp ? "verify your email and finish creating your account" : "sign in"}.`);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Unable to send or complete the sign-in link.";
      if (message.includes("already associated with an account")) {
        try {
          const user = getFirebaseAuth().currentUser;
          if (user && !user.emailVerified) {
            await sendEmailVerification(user);
            setNotice(`A verification email was sent to ${enteredEmail}. Verify the address, then sign in again.`);
            return;
          }
        } catch (verificationError) {
          setError(verificationError instanceof Error ? verificationError.message : "Unable to send a verification email.");
          return;
        }
        setError("Firebase still reports this account as unverified. Confirm the account uses the expected Firebase project and verify the email before signing in again.");
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-svh items-center justify-center px-4 py-6 sm:py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-7 md:p-9">
        <Link href="/" className="text-sm font-bold tracking-tight text-indigo-700">Your Daily</Link>
        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900 sm:mt-7">
          {t(isCompletingLink ? "Complete sign-in" : isResettingPassword ? "Password help" : isSignUp ? "Create your account" : "Welcome back")}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {t(isCompletingLink
            ? "Enter the same email address that received this link."
            : isResettingPassword
              ? "To change your password, sign in to Your Daily and update it from Profile using your current password."
            : isSignUp
              ? "Create an account with any valid email format and a password. Email verification is not required."
              : signInMethod === "password"
                ? "Sign in with the email and password saved for your account."
              : "We’ll email you a one-time sign-in link. No password needed.")}
        </p>
        {!isSignUp && !isCompletingLink && !isResettingPassword && (
          <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:mt-6 sm:gap-2" role="group" aria-label={t("Sign-in method")}>
            <button
              type="button"
              aria-pressed={signInMethod === "password"}
              onClick={() => setSignInMethod("password")}
              className={`min-h-11 whitespace-nowrap rounded-md px-2 py-2 text-xs font-medium sm:px-3 sm:text-sm ${signInMethod === "password" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {t("Password")}
            </button>
            <button
              type="button"
              aria-pressed={signInMethod === "email-link"}
              onClick={() => setSignInMethod("email-link")}
              className={`min-h-11 whitespace-nowrap rounded-md px-2 py-2 text-xs font-medium sm:px-3 sm:text-sm ${signInMethod === "email-link" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {t("One-time link")}
            </button>
          </div>
        )}
        <form className="mt-6 space-y-4 sm:mt-7" onSubmit={submit}>
          {!isCompletingLink && isSignUp && <label className="block text-sm font-medium text-slate-700">{t("Name")}<input name="name" required autoComplete="name" maxLength={255} className="mt-1.5 block min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" /></label>}
          <label className="block text-sm font-medium text-slate-700">{t("Email")}<input name="email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1.5 block min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" /></label>
          {!isCompletingLink && (isSignUp || (!isResettingPassword && signInMethod === "password")) && <label className="block text-sm font-medium text-slate-700">{t("Password")}<input name="password" type="password" required minLength={6} autoComplete={isSignUp ? "new-password" : "current-password"} className="mt-1.5 block min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" /></label>}
          {!isCompletingLink && isSignUp && <label className="block text-sm font-medium text-slate-700">{t("Confirm password")}<input name="confirmPassword" type="password" required minLength={6} autoComplete="new-password" className="mt-1.5 block min-h-12 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" /></label>}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          {notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
          <button disabled={busy} className="min-h-12 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition hover:bg-indigo-700 disabled:opacity-60">
            {t(busy ? "Please wait…" : isCompletingLink ? "Complete sign-in" : isResettingPassword ? "Show password help" : isSignUp ? "Create account" : signInMethod === "password" ? "Sign in with password" : "Email me a sign-in link")}
          </button>
        </form>
        {!isSignUp && !isCompletingLink && !isResettingPassword && signInMethod === "password" && <button type="button" onClick={() => { setIsResettingPassword(true); setError(""); setNotice(""); }} className="mt-4 block w-full text-center text-sm font-semibold text-slate-700 hover:text-slate-950">{t("Forgot password?")}</button>}
        {isResettingPassword && <button type="button" onClick={() => { setIsResettingPassword(false); setError(""); setNotice(""); }} className="mt-4 block w-full text-center text-sm font-semibold text-slate-700 hover:text-slate-950">{t("Back to sign in")}</button>}
        {!isCompletingLink && <p className="mt-6 text-center text-sm text-slate-500">{t(isSignUp ? "Already have an account? " : "New to Your Daily? ")}<Link className="font-semibold text-slate-700 hover:text-slate-950" href={isSignUp ? "/auth/sign-in" : "/auth/sign-up"}>{t(isSignUp ? "Sign in" : "Create an account")}</Link></p>}
      </section>
    </main>
  );
}
