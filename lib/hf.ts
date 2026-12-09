import type { Img } from "./llm";

/**
 * FREE try-on through a public IDM-VTON Hugging Face Space (open-source virtual try-on model).
 * Limits: the public demo dresses the UPPER BODY only (shirt, t-shirt, jacket, dress top) and
 * works with ONE garment, so the person's own trousers/shorts stay as they are. It uses a shared
 * free GPU, so it can queue for a minute or fail when busy.
 */
export async function hfTryOn(person: Img, garment: Img, description: string): Promise<Img> {
  const { Client, handle_file } = await import("@gradio/client");
  const token = process.env.HF_TOKEN as `hf_${string}` | undefined;
  const space = process.env.HF_TRYON_SPACE || "yisol/IDM-VTON";
  const blob = (i: Img) => new Blob([new Uint8Array(i.buf)], { type: i.mime });

  const client = await Client.connect(space, token ? { hf_token: token } : {});
  const result: any = await client.predict("/tryon", {
    dict: { background: handle_file(blob(person)), layers: [], composite: null },
    garm_img: handle_file(blob(garment)),
    garment_des: description.slice(0, 80) || "garment",
    is_checked: true,        // auto-generate the mask
    is_checked_crop: false,
    denoise_steps: 30,
    seed: Math.floor(Math.random() * 100000),
  });
  const out = result?.data?.[0];
  const url: string | undefined = out?.url || (typeof out === "string" ? out : undefined);
  if (!url) throw new Error("Hugging Face Space returned no image.");
  const res = await fetch(url, token ? { headers: { authorization: `Bearer ${token}` } } : {});
  if (!res.ok) throw new Error(`Could not download result (${res.status}).`);
  return { buf: Buffer.from(await res.arrayBuffer()), mime: res.headers.get("content-type") || "image/png" };
}
