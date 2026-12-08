import { db, getUserId, unauthorized, fail, uploadImage, readImage, signUrls, BUCKET } from "@/lib/server";
import { tagGarment, CATEGORIES } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function GET(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  const { data, error } = await db(req).from("wm_wardrobe_items").select("*").eq("user_id", uid).order("created_at", { ascending: false });
  if (error) return fail(error.message);
  return Response.json({ items: await signUrls(req, data || [], ["image_path"]) });
}

// one file per request; the browser sends batches in sequence so progress is visible
export async function POST(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  try {
    const file = (await req.formData()).get("file") as File | null;
    if (!file) return fail("No file received.", 400);
    const img = await readImage(file);
    const path = await uploadImage(req, uid, "items", img.buf, img.mime);
    let tags: any = {};
    try { tags = await tagGarment(img); } catch { /* keep the upload; user can edit tags */ }
    const hex = (h: any) => (/^#[0-9a-fA-F]{6}$/.test(h || "") ? h : null);
    const { data, error } = await db(req).from("wm_wardrobe_items").insert({
      user_id: uid, image_path: path, name: tags.name || "Untitled item",
      category: CATEGORIES.includes(tags.category) ? tags.category : "shirt",
      primary_color: tags.primary_color, primary_hex: hex(tags.primary_hex),
      secondary_color: tags.secondary_color, secondary_hex: hex(tags.secondary_hex),
      pattern: tags.pattern || "solid", style: tags.style || "casual",
    }).select().single();
    if (error) throw new Error(error.message);
    const [item] = await signUrls(req, [data], ["image_path"]);
    return Response.json({ item, tagged: !!tags.category });
  } catch (e: any) { return fail(e.message); }
}

export async function PATCH(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  const { id, ...rest } = await req.json();
  const allowed = ["name", "category", "primary_color", "primary_hex", "secondary_color", "secondary_hex", "pattern", "style"];
  const update = Object.fromEntries(Object.entries(rest).filter(([k]) => allowed.includes(k)));
  const { error } = await db(req).from("wm_wardrobe_items").update(update).eq("id", id).eq("user_id", uid);
  return error ? fail(error.message) : Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  const id = new URL(req.url).searchParams.get("id");
  const { data } = await db(req).from("wm_wardrobe_items").select("image_path").eq("id", id!).eq("user_id", uid).maybeSingle();
  if (data) await db(req).storage.from(BUCKET).remove([data.image_path]);
  const { error } = await db(req).from("wm_wardrobe_items").delete().eq("id", id!).eq("user_id", uid);
  return error ? fail(error.message) : Response.json({ ok: true });
}
