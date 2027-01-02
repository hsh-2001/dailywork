"use client";

import { signOut } from "firebase/auth";
import { getFirebaseAuth } from "@/modules/auth/server/firebase";

let redirectInProgress = false;

export async function clearSessionAndRedirect() {
  if (typeof window === "undefined" || redirectInProgress) return;
  redirectInProgress = true;

  await Promise.allSettled([
    fetch("/api/auth/sign-out", { method: "POST", credentials: "same-origin", cache: "no-store" }),
    (async () => {
      try {
        await signOut(getFirebaseAuth());
      } catch {
        // The app session is cleared by the server endpoint even without Firebase configured.
      }
    })(),
  ]);

  window.location.replace("/auth/sign-in");
}

export async function fetchWithAuthGuard(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, init);
  if (response.status === 401 || response.status === 403) {
    void clearSessionAndRedirect();
  }
  return response;
}
