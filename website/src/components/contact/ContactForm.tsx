"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getServices } from "@/lib/content";
import type { Locale } from "@/lib/types";

const services = getServices();

export function ContactForm({
  locale,
  defaultService = "",
  defaultPackage = "",
  defaultDescription = "",
}: {
  locale: Locale;
  defaultService?: string;
  defaultPackage?: string;
  defaultDescription?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [message, setMessage] = useState("");

  const initialDescription = [defaultPackage && `Package interest: ${defaultPackage}`, defaultDescription]
    .filter(Boolean)
    .join("\n\n");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    const form = new FormData(e.currentTarget);
    const payload = Object.fromEntries(form.entries());

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setStatus("ok");
      setMessage("Brief received. Opening your confirmation…");
      if (data.accessToken) {
        router.push(`/${locale}/inquiry/${data.accessToken}`);
        return;
      }
      e.currentTarget.reset();
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input
        type="text"
        name="company_website"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden
      />
      <div className="grid md:grid-cols-2 gap-4">
        <Field label="Full name" name="fullName" required />
        <Field label="Email" name="email" type="email" required />
        <Field label="Phone" name="phone" />
        <Field label="Company or brand" name="company" />
        <Field label="Country" name="country" />
        <label className="block text-sm">
          <span className="text-soft-gray">Preferred language</span>
          <select
            name="preferredLanguage"
            defaultValue={locale}
            className="mt-1 w-full rounded-md bg-charcoal border border-border px-3 py-2"
          >
            <option value="en">English</option>
            <option value="ru">Russian</option>
            <option value="fr">French</option>
            <option value="ht">Haitian Creole</option>
          </select>
        </label>
        <label className="block text-sm md:col-span-2">
          <span className="text-soft-gray">Type of service</span>
          <select
            name="serviceType"
            required
            className="mt-1 w-full rounded-md bg-charcoal border border-border px-3 py-2"
            defaultValue={defaultService || ""}
          >
            <option value="" disabled>
              Select a service
            </option>
            {services.map((s) => (
              <option key={s.id} value={s.title}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm md:col-span-2">
          <span className="text-soft-gray">Project description</span>
          <textarea
            name="projectDescription"
            required
            rows={5}
            defaultValue={initialDescription}
            className="mt-1 w-full rounded-md bg-charcoal border border-border px-3 py-2"
          />
        </label>
        <Field label="Estimated budget" name="budget" />
        <Field label="Desired delivery date" name="deliveryDate" type="date" />
        <Field label="Reference links" name="referenceLinks" />
        <label className="block text-sm">
          <span className="text-soft-gray">Preferred contact method</span>
          <select
            name="preferredContact"
            className="mt-1 w-full rounded-md bg-charcoal border border-border px-3 py-2"
            defaultValue="email"
          >
            <option value="email">Email</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="telegram">Telegram</option>
            <option value="instagram">Instagram</option>
            <option value="phone">Phone</option>
          </select>
        </label>
      </div>
      <button type="submit" className="btn-primary" disabled={status === "loading"}>
        {status === "loading" ? "Sending…" : "Send Inquiry"}
      </button>
      {message && (
        <p className={`text-sm ${status === "error" ? "text-admin-red" : "text-champagne"}`}>
          {message}
        </p>
      )}
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block text-sm">
      <span className="text-soft-gray">{label}</span>
      <input
        name={name}
        type={type}
        required={required}
        className="mt-1 w-full rounded-md bg-charcoal border border-border px-3 py-2"
      />
    </label>
  );
}
