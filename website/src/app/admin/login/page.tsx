"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: form.get("username"),
        password: form.get("password"),
      }),
    });
    setLoading(false);
    if (!res.ok) {
      setError("Invalid credentials");
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="admin-shell min-h-screen flex items-center justify-center px-4">
      <form
        onSubmit={onSubmit}
        className="admin-panel w-full max-w-md rounded-lg p-8 border border-[#2c2c2c]"
      >
        <p className="text-[10px] tracking-[0.3em] uppercase text-[#1e90ff]">Mr RE Admin</p>
        <h1 className="font-display text-3xl uppercase tracking-wide mt-2">Sign in</h1>
        <p className="text-sm text-[#969696] mt-2">
          After first login, open <span className="text-[#1e90ff]">Security</span> to change
          username and password. Default starter login is documented in README / env.
        </p>
        <label className="block mt-6 text-sm">
          <span className="text-[#969696]">Username</span>
          <input
            name="username"
            required
            className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
          />
        </label>
        <label className="block mt-4 text-sm">
          <span className="text-[#969696]">Password</span>
          <input
            name="password"
            type="password"
            required
            className="mt-1 w-full rounded border border-[#2c2c2c] bg-black px-3 py-2"
          />
        </label>
        {error && <p className="text-[#e53935] text-sm mt-3">{error}</p>}
        <button type="submit" className="btn-admin mt-6 w-full" disabled={loading}>
          {loading ? "Signing in…" : "Enter Dashboard"}
        </button>
      </form>
    </div>
  );
}
