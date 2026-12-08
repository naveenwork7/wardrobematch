import { db, getUserId, unauthorized, fail, signUrls, BUCKET } from "@/lib/server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  const { data, error } = await db(req).from("wm_looks").select("*").eq("user_id", uid).order("created_at", { ascending: false });
  if (error) return fail(error.message);
  return Response.json({ looks: await signUrls(req, data || [], ["image_path"]) });
}

export async function PATCH(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  const { id, favorite } = await req.json();
  const { error } = await db(req).from("wm_looks").update({ favorite }).eq("id", id).eq("user_id", uid);
  return error ? fail(error.message) : Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const uid = await getUserId(req); if (!uid) return unauthorized();
  const id = new URL(req.url).searchParams.get("id")!;
  const { data } = await db(req).from("wm_looks").select("image_path").eq("id", id).eq("user_id", uid).maybeSingle();
  if (data) await db(req).storage.from(BUCKET).remove([data.image_path]);
  const { error } = await db(req).from("wm_looks").delete().eq("id", id).eq("user_id", uid);
  return error ? fail(error.message) : Response.json({ ok: true });
}
