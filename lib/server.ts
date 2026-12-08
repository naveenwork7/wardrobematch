import { createClient, SupabaseClient } from "@supabase/supabase-js";

export const BUCKET = "wardrobematch";
const SB_URL = () => process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const SB_ANON = () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
const bearer = (req: Request) => req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || "";

const clients = new WeakMap<Request, SupabaseClient>();
/**
 * One Supabase client per request. It acts AS THE SIGNED-IN USER (anon key + their token),
 * so row-level security protects the data and no service-role key is required.
 * If SUPABASE_SERVICE_ROLE_KEY is set it is used instead (routes still filter by user id).
 */
export function db(req: Request): SupabaseClient {
  let c = clients.get(req);
  if (!c) {
    const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
    c = createClient(SB_URL(), service || SB_ANON(), {
      auth: { persistSession: false },
      global: { headers: service ? {} : { Authorization: `Bearer ${bearer(req)}` } },
    });
    clients.set(req, c);
  }
  return c;
}

export async function getUserId(req: Request): Promise<string | null> {
  const token = bearer(req);
  if (!token) return null;
  const { data, error } = await db(req).auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

export const unauthorized = () => Response.json({ error: "Please sign in." }, { status: 401 });
export const fail = (msg: string, status = 500) => Response.json({ error: msg }, { status });

export async function uploadImage(req: Request, userId: string, folder: string, bytes: Buffer, mime: string) {
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  const path = `${userId}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await db(req).storage.from(BUCKET).upload(path, bytes, { contentType: mime });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
  return path;
}

export async function downloadImage(req: Request, path: string) {
  const { data, error } = await db(req).storage.from(BUCKET).download(path);
  if (error || !data) throw new Error("Could not load image from storage.");
  return { buf: Buffer.from(await data.arrayBuffer()), mime: data.type || "image/jpeg" };
}

export async function signUrls<T extends Record<string, any>>(req: Request, rows: T[], keys: string[]) {
  const paths = rows.flatMap((r) => keys.map((k) => r[k]).filter(Boolean)) as string[];
  if (!paths.length) return rows;
  const { data } = await db(req).storage.from(BUCKET).createSignedUrls(paths, 3600);
  const map = new Map((data || []).map((d) => [d.path, d.signedUrl]));
  return rows.map((r) => {
    const out: Record<string, any> = { ...r };
    keys.forEach((k) => (out[k.replace("_path", "_url")] = map.get(r[k]) || null));
    return out as T;
  });
}

export const MAX_BYTES = 8 * 1024 * 1024;
export const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];
export async function readImage(file: File) {
  if (!OK_TYPES.includes(file.type)) throw new Error("Use a JPG, PNG or WebP image.");
  if (file.size > MAX_BYTES) throw new Error("Image is over 8 MB.");
  return { buf: Buffer.from(await file.arrayBuffer()), mime: file.type };
}
