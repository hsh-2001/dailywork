"use client";

import { Button, Input } from "antd";
import { useState } from "react";
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/auth/firebase";

export default function ProfileSettings({ name, email }: { name: string; email: string }) {
  const [displayName, setDisplayName] = useState(name);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: displayName }),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || "Unable to update profile.");
      setMessage("Name updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  }

  async function updateAccountPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");
    if (newPassword.length < 6) {
      setPasswordError("Use a new password with at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setPasswordSaving(true);
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user?.email) throw new Error("Your Firebase account is not available. Sign in again and retry.");
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("Password updated.");
    } catch (cause) {
      const code = typeof cause === "object" && cause !== null && "code" in cause ? String(cause.code) : "";
      if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
        setPasswordError("Current password is incorrect.");
      } else if (code === "auth/too-many-requests") {
        setPasswordError("Too many attempts. Wait a while, then try again.");
      } else if (code === "auth/operation-not-allowed") {
        setPasswordError("Password sign-in is not enabled for this account.");
      } else {
        setPasswordError(cause instanceof Error ? cause.message : "Unable to update password.");
      }
    } finally {
      setPasswordSaving(false);
    }
  }

  return <div className="px-4 py-4 sm:px-5">
    <form onSubmit={submit} className="max-w-md space-y-3">
      <div><h2 className="text-sm font-semibold text-slate-900">Profile details</h2><p className="text-xs text-slate-500">Manage your account name and email.</p></div>
      <label className="block text-xs font-medium text-slate-700" htmlFor="profile-email">Email</label>
      <Input id="profile-email" value={email} disabled />
      <label className="block text-xs font-medium text-slate-700" htmlFor="profile-name">Name</label>
      <Input id="profile-name" value={displayName} maxLength={255} onChange={(event) => setDisplayName(event.target.value)} required />
      <Button htmlType="submit" type="primary" loading={saving} className="!mt-2">Save name</Button>
    </form>
    <form onSubmit={updateAccountPassword} className="mt-8 max-w-md space-y-3 border-t border-slate-200 pt-6">
      <div><h2 className="text-sm font-semibold text-slate-900">Change password</h2><p className="text-xs text-slate-500">Confirm your current password before choosing a new one.</p></div>
      <label className="block text-xs font-medium text-slate-700" htmlFor="profile-current-password">Current password</label>
      <Input.Password id="profile-current-password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
      <label className="block text-xs font-medium text-slate-700" htmlFor="profile-new-password">New password</label>
      <Input.Password id="profile-new-password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={6} required />
      <label className="block text-xs font-medium text-slate-700" htmlFor="profile-confirm-password">Confirm new password</label>
      <Input.Password id="profile-confirm-password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={6} required />
      <Button htmlType="submit" type="primary" loading={passwordSaving} className="!mt-2">Update password</Button>
      {(passwordMessage || passwordError) && <p role={passwordError ? "alert" : "status"} className={`text-sm ${passwordError ? "text-red-600" : "text-slate-600"}`}>{passwordError || passwordMessage}</p>}
    </form>
    {(message || error) && <p role={error ? "alert" : "status"} className={`mt-4 text-sm ${error ? "text-red-600" : "text-slate-600"}`}>{error || message}</p>}
  </div>;
}
