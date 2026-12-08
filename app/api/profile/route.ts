import { db, getUserId, unauthorized, fail, uploadImage, readImage, downloadImage, signUrls } from "@/lib/server";
import { analyzeSkinTone } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  const { data } = await db(req).from("wm_profiles").select("*").eq("user_id", uid).maybeSingle();
  if (!data) return Response.json({ profile: null });
  const [p] = await signUrls(req, [data], ["headshot_path", "body_path"]);
  return Response.json({ profile: p });
}

// multipart: headshot and/or body (files). Headshot triggers skin-tone analysis.
export async function POST(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  try {
    const form = await req.formData();
    const update: Record<string, any> = { user_id: uid, updated_at: new Date().toISOString() };
    const head = form.get("headshot") as File | null;
    const body = form.get("body") as File | null;
    if (body && body.size) {
      const img = await readImage(body);
      update.body_path = await uploadImage(req, uid, "profile", img.buf, img.mime);
    }
    if (head && head.size) {
      const img = await readImage(head);
      update.headshot_path = await uploadImage(req, uid, "profile", img.buf, img.mime);
      const tone = await analyzeSkinTone(img);
      Object.assign(update, {
        skin_tone: tone.skin_tone, undertone: tone.undertone, season: tone.season,
        flattering_colors: tone.flattering_colors, avoid_colors: tone.avoid_colors,
      });
    }
    const { error } = await db(req).from("wm_profiles").upsert(update);
    if (error) throw new Error(error.message);
    return GET(req);
  } catch (e: any) { return fail(e.message); }
}

// manual adjustments to tone / palette / notes
export async function PATCH(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  const b = await req.json();
  const allowed = ["skin_tone", "undertone", "season", "flattering_colors", "avoid_colors", "notes"];
  const update: Record<string, any> = { user_id: uid, updated_at: new Date().toISOString() };
  for (const k of allowed) if (k in b) update[k] = b[k];
  const { error } = await db(req).from("wm_profiles").upsert(update);
  if (error) return fail(error.message);
  return GET(req);
}
