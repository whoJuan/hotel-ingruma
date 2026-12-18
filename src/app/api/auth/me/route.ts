import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getAdminSession } from "@/lib/auth";

export async function GET() {
  await connection();
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }
  return NextResponse.json({ user: session });
}
