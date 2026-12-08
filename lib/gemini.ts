import { GoogleGenAI } from "@google/genai";
import { askJson, openRouterTryOn } from "./llm";

const ai = () => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const IMAGE = () => process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";

type Img = { buf: Buffer; mime: string };
const part = (i: Img) => ({ inlineData: { mimeType: i.mime, data: i.buf.toString("base64") } });

async function json<T>(parts: any[]): Promise<T> {
  const images: Img[] = parts.filter((p) => p.inlineData).map((p) => ({ buf: Buffer.from(p.inlineData.data, "base64"), mime: p.inlineData.mimeType }));
  const prompt = parts.filter((p) => p.text).map((p) => p.text).join(" ");
  return askJson<T>(prompt, images);
}

export type Swatch = { name: string; hex: string };
export type ToneResult = {
  skin_tone: string; undertone: "warm" | "cool" | "neutral"; season: string;
  flattering_colors: Swatch[]; avoid_colors: Swatch[];
};

export function analyzeSkinTone(headshot: Img) {
  return json<ToneResult>([
    part(headshot),
    { text: `You are a professional color analyst. From this photo, assess the person's skin tone, undertone and seasonal color palette.
Return ONLY JSON: {"skin_tone": "short description e.g. medium olive", "undertone": "warm|cool|neutral", "season": "e.g. Deep Autumn", "flattering_colors": [10 objects {"name","hex"}], "avoid_colors": [5 objects {"name","hex"}]}.
Hex values must be 6-digit like #A1B2C3. Include a few wearable neutrals among the flattering colors.` },
  ]);
}

export type Tags = {
  name: string; category: string; primary_color: string; primary_hex: string;
  secondary_color: string | null; secondary_hex: string | null; pattern: string; style: string;
};
export const CATEGORIES = ["shirt", "t-shirt", "shorts", "pants", "dress", "outerwear", "shoes", "accessory"];
export const PATTERNS = ["solid", "striped", "floral", "plaid", "polka-dot", "graphic", "other"];
export const STYLES = ["casual", "smart-casual", "formal", "activewear"];

export function tagGarment(img: Img) {
  return json<Tags>([
    part(img),
    { text: `Tag this single clothing item. Return ONLY JSON:
{"name": "short label e.g. Navy linen shirt", "category": one of ${CATEGORIES.join("|")}, "primary_color": "color name", "primary_hex": "#RRGGBB", "secondary_color": "name or null", "secondary_hex": "#RRGGBB or null", "pattern": one of ${PATTERNS.join("|")}, "style": one of ${STYLES.join("|")}}.
Use the garment's real color, ignoring background and lighting.` },
  ]);
}

export async function explainOutfits(
  tone: { skin_tone?: string; undertone?: string; season?: string },
  outfits: { id: string; pieces: string[]; occasion: string }[]
): Promise<Record<string, string>> {
  const out = await json<{ id: string; note: string }[]>([
    { text: `Person: skin tone ${tone.skin_tone}, ${tone.undertone} undertone, ${tone.season}. Occasion: ${outfits[0]?.occasion}.
For each outfit write ONE friendly sentence (max 28 words) on why it suits their skin tone and how the colors work together.
Return ONLY JSON array: [{"id","note"}]. Outfits: ${JSON.stringify(outfits)}` },
  ]);
  return Object.fromEntries(out.map((o) => [o.id, o.note]));
}

export async function generateTryOn(person: Img, garments: { img: Img; label: string }[], variation = 0) {
  const list = garments.map((g, i) => `Garment ${i + 1}: ${g.label}`).join("\n");
  const prompt = `Create a realistic photo of the person in the first image wearing the garments shown in the following images.
${list}
Rules: keep the person's face, hair, skin tone, pose and body proportions exactly the same. Keep each garment's exact color, pattern and fit. Natural lighting, clean neutral background, full outfit visible.${variation ? ` Variation #${variation}: slightly change styling (e.g. sleeves rolled, tucked or untucked).` : ""}`;
  const imgs = [person, ...garments.map((g) => g.img)];
  if (process.env.GEMINI_API_KEY) {
    try {
      const res = await ai().models.generateContent({
        model: IMAGE(),
        contents: [{ role: "user", parts: [...imgs.map(part), { text: prompt }] }],
      });
      const hit = (res.candidates?.[0]?.content?.parts || []).find((p: any) => p.inlineData?.data);
      if (hit) return { buf: Buffer.from(hit.inlineData!.data!, "base64"), mime: hit.inlineData!.mimeType || "image/png" };
    } catch (e: any) { console.warn("[tryon] gemini failed:", e.message); }
  }
  try { return await openRouterTryOn(imgs, prompt); }
  catch (e: any) { throw new Error(`Try-on image generation failed. ${e.message}`); }
}
