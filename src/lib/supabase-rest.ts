export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

function getSupabaseConfig(): { url: string; serviceKey: string; bucket: string } {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "room-photos";
  if (!url || !serviceKey) {
    throw new Error(
      "Supabase no está configurado. Define NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return { url, serviceKey, bucket };
}

export async function supabaseRest<T>(
  endpoint: string,
  options?: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    prefer?: string;
  }
): Promise<T> {
  const { url, serviceKey } = getSupabaseConfig();
  const method = options?.method || "GET";
  const headers: Record<string, string> = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };
  if (options?.prefer) {
    headers.Prefer = options.prefer;
  }

  const res = await fetch(`${url}/rest/v1/${endpoint}`, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase REST error (${res.status}): ${text || res.statusText}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export async function uploadToSupabaseStorage(
  filename: string,
  bytes: Buffer,
  contentType: string
): Promise<string> {
  const { url, serviceKey, bucket } = getSupabaseConfig();

  // Ensure public bucket exists (ignore 409 already exists)
  await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id: bucket, name: bucket, public: true }),
    cache: "no-store",
  }).catch(() => null);

  const uploadRes = await fetch(
    `${url}/storage/v1/object/${encodeURIComponent(bucket)}/${filename}`,
    {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": contentType,
        "x-upsert": "true",
      },
      body: new Uint8Array(bytes),
      cache: "no-store",
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => "");
    throw new Error(
      `No se pudo subir la imagen a Supabase Storage (${uploadRes.status}): ${errText}`
    );
  }

  return `${url}/storage/v1/object/public/${encodeURIComponent(bucket)}/${filename}`;
}
