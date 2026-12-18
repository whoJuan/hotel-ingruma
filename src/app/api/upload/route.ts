import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  isSupabaseConfigured,
  uploadToSupabaseStorage,
} from "@/lib/supabase-rest";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
};

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Debes adjuntar un archivo de imagen." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Formato no permitido. Usa JPG, PNG, WebP o AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "La imagen supera el máximo permitido de 8 MB." },
        { status: 400 }
      );
    }

    const filename = `room-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    // In production (Vercel + Supabase), upload directly to Supabase Storage
    if (isSupabaseConfigured()) {
      const publicUrl = await uploadToSupabaseStorage(
        filename,
        bytes,
        file.type
      );
      return NextResponse.json({ url: publicUrl, storage: "supabase" }, { status: 201 });
    }

    // Local development fallback
    const uploadDir = path.join(process.cwd(), "public", "uploads", "rooms");
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, filename), bytes);

    return NextResponse.json(
      { url: `/uploads/rooms/${filename}`, storage: "local" },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error al subir la fotografía.",
      },
      { status: 500 }
    );
  }
}
