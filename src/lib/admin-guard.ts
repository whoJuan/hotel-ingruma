import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAdminSession, type SessionPayload } from "./auth";
import { getSettings } from "./db";
import type { HotelSettings } from "./types";

export async function requireAdminContext(): Promise<{
  session: SessionPayload;
  settings: HotelSettings;
}> {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  const settings = await getSettings();
  return { session, settings };
}
