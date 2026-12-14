import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export type AdminSession = {
  isAdmin?: boolean;
};

export const sessionOptions: SessionOptions = {
  password:
    process.env.ADMIN_SESSION_SECRET ||
    "complex_password_at_least_32_characters_long_mr_re",
  cookieName: "mr_re_admin",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
  },
};

export async function getAdminSession() {
  return getIronSession<AdminSession>(await cookies(), sessionOptions);
}

export function verifyAdminCredentials(username: string, password: string) {
  const expectedUser = process.env.ADMIN_USERNAME || "charles";
  const expectedPass = process.env.ADMIN_PASSWORD || "mokhafilm";
  return username === expectedUser && password === expectedPass;
}
