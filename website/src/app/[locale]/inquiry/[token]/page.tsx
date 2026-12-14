import Link from "next/link";
import { notFound } from "next/navigation";
import { getSiteSettings } from "@/lib/content";
import { getInquiryByToken } from "@/lib/inquiries";
import { isLocale } from "@/lib/i18n";

export default async function InquiryStatusPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale: raw, token } = await params;
  if (!isLocale(raw)) notFound();

  const inquiry = await getInquiryByToken(token);
  if (!inquiry) notFound();

  const site = getSiteSettings();
  const s = site.socials;

  return (
    <div className="mx-auto max-w-3xl px-4 md:px-6 py-16">
      <p className="text-xs tracking-[0.25em] uppercase text-champagne">Brief received</p>
      <h1 className="font-display text-4xl md:text-5xl uppercase mt-3 tracking-tight">
        Thank you, {inquiry.fullName.split(" ")[0]}
      </h1>
      <p className="prose-mr mt-4 text-lg">
        Your project brief is in. Charles typically replies{" "}
        <span className="text-champagne">{inquiry.replyEta.toLowerCase()}</span> with next steps.
      </p>

      <div className="mt-8 admin-panel rounded-lg p-6 space-y-4">
        <div className="flex flex-wrap gap-3 text-xs uppercase tracking-[0.14em]">
          <span className="btn-admin">{inquiry.status}</span>
          <span className="text-soft-gray self-center">
            {new Date(inquiry.createdAt).toLocaleString()}
          </span>
        </div>
        <dl className="grid gap-4 text-sm">
          <div>
            <dt className="text-soft-gray">Service</dt>
            <dd className="mt-1">{inquiry.serviceType}</dd>
          </div>
          <div>
            <dt className="text-soft-gray">Preferred contact</dt>
            <dd className="mt-1 capitalize">{inquiry.preferredContact}</dd>
          </div>
          {inquiry.budget ? (
            <div>
              <dt className="text-soft-gray">Budget</dt>
              <dd className="mt-1">{inquiry.budget}</dd>
            </div>
          ) : null}
          {inquiry.deliveryDate ? (
            <div>
              <dt className="text-soft-gray">Desired delivery</dt>
              <dd className="mt-1">{inquiry.deliveryDate}</dd>
            </div>
          ) : null}
          <div>
            <dt className="text-soft-gray">Your brief</dt>
            <dd className="mt-1 whitespace-pre-wrap text-warm-white/90">
              {inquiry.projectDescription}
            </dd>
          </div>
        </dl>
        <p className="text-[10px] text-soft-gray uppercase tracking-wider">
          Keep this page link — it is your private brief summary.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        {s.whatsapp ? (
          <a href={s.whatsapp} className="btn-primary" target="_blank" rel="noreferrer">
            Continue on WhatsApp
          </a>
        ) : null}
        {s.telegram ? (
          <a href={s.telegram} className="btn-ghost" target="_blank" rel="noreferrer">
            Telegram
          </a>
        ) : null}
        <Link href={`/${raw}/portfolio`} className="btn-ghost">
          Browse work
        </Link>
      </div>
    </div>
  );
}
