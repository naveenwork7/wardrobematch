import { db, getUserId, unauthorized, fail, signUrls } from "@/lib/server";
import { matchOutfits } from "@/lib/match";
import { explainOutfits } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  try {
    const { occasion = "auto", shuffle = 0 } = await req.json();
    const [{ data: profile }, { data: items }] = await Promise.all([
      db(req).from("wm_profiles").select("*").eq("user_id", uid).maybeSingle(),
      db(req).from("wm_wardrobe_items").select("*").eq("user_id", uid),
    ]);
    if (!profile?.flattering_colors?.length) return fail("Set up your skin tone first on the Profile page.", 400);
    const signed = await signUrls(req, items || [], ["image_path"]);
    const { outfits, missing } = matchOutfits(signed as any, profile.flattering_colors, profile.avoid_colors || [], occasion, shuffle);

    let notes: Record<string, string> = {};
    if (outfits.length && shuffle === 0) { // AI notes only on the first run; "different options" uses rule-based notes to save quota
      try {
        notes = await explainOutfits(profile, outfits.slice(0, 10).map((o) => ({
          id: o.id, occasion,
          pieces: o.items.map((i) => `${i.name} (${i.primary_hex}, ${i.pattern})`),
        })));
      } catch { /* fall back to rule-based reasons */ }
    }
    return Response.json({
      outfits: outfits.map((o) => ({ ...o, note: notes[o.id] || o.reasons.join(". ") + "." })),
      missing,
    });
  } catch (e: any) { return fail(e.message); }
}
