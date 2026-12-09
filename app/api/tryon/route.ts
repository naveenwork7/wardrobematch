import { db, getUserId, unauthorized, fail, uploadImage, downloadImage, signUrls } from "@/lib/server";
import { generateTryOn } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 180;

export async function POST(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  try {
    const { itemIds, occasion = null, variation = 0 } = await req.json() as { itemIds: string[]; occasion?: string | null; variation?: number };
    if (!itemIds?.length || itemIds.length > 4) return fail("Pick 1 to 4 pieces.", 400);
    const { data: profile } = await db(req).from("wm_profiles").select("body_path, headshot_path").eq("user_id", uid).maybeSingle();
    const personPath = profile?.body_path || profile?.headshot_path;
    if (!personPath) return fail("Upload a body or headshot photo on the Profile page first.", 400);
    const { data: items } = await db(req).from("wm_wardrobe_items").select("*").in("id", itemIds).eq("user_id", uid);
    if (!items?.length) return fail("Those items were not found.", 404);

    const person = await downloadImage(req, personPath);
    const garments = await Promise.all(items.map(async (it) => ({
      img: await downloadImage(req, it.image_path),
      label: `${it.name || it.category} (${it.primary_color || ""} ${it.category})`,
      category: it.category,
    })));
    const out = await generateTryOn(person, garments, variation);
    const path = await uploadImage(req, uid, "looks", out.buf, out.mime);
    const { data: look, error } = await db(req).from("wm_looks").insert({ user_id: uid, image_path: path, item_ids: itemIds, occasion }).select().single();
    if (error) throw new Error(error.message);
    const [l] = await signUrls(req, [look], ["image_path"]);
    return Response.json({ look: l, note: out.note || null });
  } catch (e: any) { return fail(e.message); }
}
