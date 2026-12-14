import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import type { Inquiry } from "@/lib/types";

const inquiriesPath = path.join(process.cwd(), "src/content/inquiries.json");

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const honeypot = String(body.company_website || "");
    if (honeypot) {
      return NextResponse.json({ ok: true });
    }

    const inquiry: Inquiry = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      fullName: String(body.fullName || "").trim(),
      email: String(body.email || "").trim(),
      phone: String(body.phone || "").trim() || undefined,
      company: String(body.company || "").trim() || undefined,
      country: String(body.country || "").trim() || undefined,
      preferredLanguage: body.preferredLanguage || "en",
      serviceType: String(body.serviceType || "").trim(),
      projectDescription: String(body.projectDescription || "").trim(),
      budget: String(body.budget || "").trim() || undefined,
      deliveryDate: String(body.deliveryDate || "").trim() || undefined,
      referenceLinks: String(body.referenceLinks || "").trim() || undefined,
      preferredContact: String(body.preferredContact || "email"),
      status: "new",
    };

    if (!inquiry.fullName || !inquiry.email || !inquiry.projectDescription) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    let existing: Inquiry[] = [];
    try {
      const raw = await fs.readFile(inquiriesPath, "utf8");
      existing = JSON.parse(raw);
    } catch {
      existing = [];
    }

    existing.unshift(inquiry);
    await fs.writeFile(inquiriesPath, JSON.stringify(existing, null, 2));

    return NextResponse.json({ ok: true, id: inquiry.id });
  } catch {
    return NextResponse.json(
      {
        error:
          "Could not save inquiry in this environment. Configure Sanity or writable storage for production.",
      },
      { status: 500 },
    );
  }
}
