import { promises as fs } from "fs";
import path from "path";
import type { Inquiry } from "@/lib/types";

const inquiriesPath = path.join(process.cwd(), "src/content/inquiries.json");

export async function getInquiryByToken(token: string): Promise<Inquiry | undefined> {
  try {
    const raw = await fs.readFile(inquiriesPath, "utf8");
    const list = JSON.parse(raw) as Inquiry[];
    return list.find((item) => item.accessToken === token);
  } catch {
    return undefined;
  }
}
