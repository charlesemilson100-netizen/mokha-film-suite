"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type SecurityInfo = {
  username: string;
  source: "file" | "env";
  updatedAt: string;
  credentialVersion: number;
  usingDefaultEnvPassword: boolean;
  session: {
    username: string;
    loggedInAt: string | null;
    credentialVersion: number;
  };
};

export function SecurityForm() {
  const router = useRouter();
  const [info, setInfo] = useState<SecurityInfo | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/admin/security")
      .then((r) => r.json())
      .then((data) => {
        setInfo(data);
        setNewUsername(data.username || "");
      })
      .catch(() => setError("Could not load security settings"));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setStatus("");

    const res = await fetch("/api/admin/security", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword,
        newUsername,
        newPassword,
        confirmPassword,
      }),
    });
    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      setError(data.error || "Update failed");
      return;
    }

    setStatus(data.message + (data.note ? ` ${data.note}` : ""));
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setTimeout(() => {
      router.push("/admin/login");
      router.refresh();
    }, 1200);
  }

  return (
    <div className="space-y-6">
      <section className="admin-panel rounded-lg overflow-hidden">
        <div className="section-rail px-5 py-3">
          <p className="text-xs tracking-[0.2em] uppercase text-[#969696]">Account status</p>
        </div>
        <div className="p-5 grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-[#969696] text-xs uppercase tracking-wider">Username</p>
            <p className="mt-1 font-display uppercase">{info?.username || "…"}</p>
          </div>
          <div>
            <p className="text-[#969696] text-xs uppercase tracking-wider">Auth source</p>
            <p className="mt-1">{info?.source === "file" ? "Saved credentials file" : "Environment defaults"}</p>
          </div>
          <div>
            <p className="text-[#969696] text-xs uppercase tracking-wider">Session started</p>
            <p className="mt-1">
              {info?.session.loggedInAt
                ? new Date(info.session.loggedInAt).toLocaleString()
                : "This session"}
            </p>
          </div>
          <div>
            <p className="text-[#969696] text-xs uppercase tracking-wider">Credential version</p>
            <p className="mt-1">{info?.credentialVersion ?? "—"}</p>
          </div>
        </div>
        {info?.usingDefaultEnvPassword ? (
          <div className="px-5 pb-5">
            <p className="text-sm text-[#e53935] border border-[#e53935]/40 rounded-lg p-3">
              You are still on the default starter password. Change it before going live.
            </p>
          </div>
        ) : null}
      </section>

      <form onSubmit={onSubmit} className="admin-panel rounded-lg overflow-hidden">
        <div className="section-rail px-5 py-3">
          <p className="text-xs tracking-[0.2em] uppercase text-[#969696]">
            Change login credentials
          </p>
        </div>
        <div className="p-5 space-y-4">
          <label className="block text-sm">
            <span className="text-[#969696]">Current password</span>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
              autoComplete="current-password"
            />
          </label>
          <label className="block text-sm">
            <span className="text-[#969696]">Admin username</span>
            <input
              type="text"
              required
              minLength={3}
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
              autoComplete="username"
            />
          </label>
          <div className="grid md:grid-cols-2 gap-4">
            <label className="block text-sm">
              <span className="text-[#969696]">New password (optional)</span>
              <input
                type="password"
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
                autoComplete="new-password"
                placeholder="Leave blank to keep current"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[#969696]">Confirm new password</span>
              <input
                type="password"
                minLength={10}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
                autoComplete="new-password"
              />
            </label>
          </div>
          <p className="text-xs text-[#969696]">
            Password rules: at least 10 characters, with letters and numbers. Changing credentials
            signs you out immediately.
          </p>
          {error ? <p className="text-sm text-[#e53935]">{error}</p> : null}
          {status ? <p className="text-sm text-[#1e90ff]">{status}</p> : null}
          <button type="submit" className="btn-admin" disabled={loading}>
            {loading ? "Saving…" : "SAVE CREDENTIALS"}
          </button>
        </div>
      </form>
    </div>
  );
}
