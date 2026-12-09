import { GoogleGenAI } from "@google/genai";

export type Img = { buf: Buffer; mime: string };
const env = (k: string, d = "") => process.env[k] || d;
const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(`timed out after ${ms / 1000}s`)), ms))]);
const dataUrl = (i: Img) => `data:${i.mime};base64,${i.buf.toString("base64")}`;

export function extractJson<T>(text: string): T {
  const clean = (text || "").replace(/```json|```/g, "").trim();
  try { return JSON.parse(clean) as T; } catch { /* fall through */ }
  const m = clean.match(/[\[{][\s\S]*[\]}]/);
  if (!m) throw new Error("No JSON in model reply");
  return JSON.parse(m[0]) as T;
}

async function chat(url: string, key: string, model: string, prompt: string, images: Img[], headers: Record<string, string> = {}) {
  const content = images.length
    ? [{ type: "text", text: prompt }, ...images.map((i) => ({ type: "image_url", image_url: { url: dataUrl(i) } }))]
    : prompt;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}`, ...headers },
    body: JSON.stringify({ model, messages: [{ role: "user", content }], temperature: 0.3, max_tokens: 1800 }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 160)}`);
  const j = await res.json();
  const text = j.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty reply");
  return text as string;
}

type Provider = { vision: boolean; ready: boolean; run: (prompt: string, images: Img[]) => Promise<string> };
const providers = (): Record<string, Provider> => ({
  gemini: {
    vision: true, ready: !!env("GEMINI_API_KEY"),
    // Each Gemini/Gemma model has its OWN free daily quota, so try several in turn.
    run: async (prompt, images) => {
      const ai = new GoogleGenAI({ apiKey: env("GEMINI_API_KEY") });
      const models = env("GEMINI_VISION_MODEL", "gemini-3.5-flash-lite,gemma-3-27b-it").split(",").map((m) => m.trim()).filter(Boolean);
      let last: any;
      for (const model of models) {
        try {
          const res = await withTimeout(ai.models.generateContent({
            model,
            contents: [{ role: "user", parts: [...images.map((i) => ({ inlineData: { mimeType: i.mime, data: i.buf.toString("base64") } })), { text: prompt }] }],
            // Gemma models do not support JSON mode; extractJson() copes with plain text.
            config: model.startsWith("gemma") ? { temperature: 0.3 } : { responseMimeType: "application/json", temperature: 0.3 },
          }), 25000);
          return res.text || "";
        } catch (e: any) {
          last = e;
          if (!/429|RESOURCE_EXHAUSTED|404|NOT_FOUND|503|UNAVAILABLE|timed out|not supported/i.test(String(e.message))) throw e;
          console.warn(`[llm] gemini model ${model} skipped:`, String(e.message).slice(0, 140));
        }
      }
      throw last;
    },
  },
  github: {
    vision: true, ready: !!env("GITHUB_MODELS_TOKEN"),
    run: (p, i) => chat("https://models.github.ai/inference/chat/completions", env("GITHUB_MODELS_TOKEN"), env("GITHUB_MODELS_MODEL", "openai/gpt-4o-mini"), p, i),
  },
  groq: {
    vision: true, ready: !!env("GROQ_API_KEY"),
    run: (p, i) => chat("https://api.groq.com/openai/v1/chat/completions", env("GROQ_API_KEY"),
      i.length ? env("GROQ_VISION_MODEL", "meta-llama/llama-4-scout-17b-16e-instruct") : env("GROQ_TEXT_MODEL", "llama-3.3-70b-versatile"), p, i),
  },
  cerebras: {
    vision: false, ready: !!env("CEREBRAS_API_KEY"),
    run: (p, i) => chat("https://api.cerebras.ai/v1/chat/completions", env("CEREBRAS_API_KEY"), env("CEREBRAS_MODEL", "llama-3.3-70b"), p, i),
  },
  openrouter: {
    vision: true, ready: !!env("OPENROUTER_API_KEY"),
    run: (p, i) => chat("https://openrouter.ai/api/v1/chat/completions", env("OPENROUTER_API_KEY"),
      i.length ? env("OPENROUTER_VISION_MODEL", "google/gemma-3-27b-it:free") : env("OPENROUTER_TEXT_MODEL", "meta-llama/llama-3.3-70b-instruct:free"), p, i),
  },
});

/**
 * Asks for JSON and tries each configured provider in order until one answers.
 * Photo tasks: gemini → github → groq → openrouter.  Text-only tasks: cerebras → groq → gemini → github → openrouter.
 * Override with LLM_VISION_ORDER / LLM_TEXT_ORDER (comma-separated names).
 */
export async function askJson<T>(prompt: string, images: Img[] = []): Promise<T> {
  const order = (images.length
    ? env("LLM_VISION_ORDER", "gemini,github,groq,openrouter")
    : env("LLM_TEXT_ORDER", "gemini,cerebras,groq,github,openrouter")).split(",").map((s) => s.trim());
  const all = providers();
  const errors: string[] = [];
  const deadline = Date.now() + 50000; // never keep the user waiting more than ~50 s
  for (const name of order) {
    if (Date.now() > deadline) { errors.push("time budget used up"); break; }
    const p = all[name];
    if (!p || !p.ready || (images.length && !p.vision)) continue;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try { return extractJson<T>(await p.run(prompt, images)); }
      catch (e: any) {
        console.warn(`[llm] ${name} failed (try ${attempt}):`, e.message);
        if (attempt < 3 && Date.now() < deadline && /503|UNAVAILABLE|high demand/i.test(e.message)) {
          await new Promise((r) => setTimeout(r, 2000 * attempt));
          continue;
        }
        errors.push(`${name}: ${String(e.message).slice(0, 160)}`);
        break;
      }
    }
  }
  throw new Error(errors.length ? `All AI providers failed. ${errors.join(" | ")}` : "No AI provider key is configured.");
}

/** Image-generation fallback through OpenRouter (used only if Gemini fails or is missing). */
export async function openRouterTryOn(images: Img[], prompt: string): Promise<Img> {
  const key = env("OPENROUTER_API_KEY");
  if (!key) throw new Error("No OPENROUTER_API_KEY set.");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: env("OPENROUTER_IMAGE_MODEL", "google/gemini-2.5-flash-image"),
      modalities: ["image", "text"],
      messages: [{ role: "user", content: [{ type: "text", text: prompt }, ...images.map((i) => ({ type: "image_url", image_url: { url: dataUrl(i) } }))] }],
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter ${res.status} ${(await res.text()).slice(0, 160)}`);
  const url: string | undefined = (await res.json()).choices?.[0]?.message?.images?.[0]?.image_url?.url;
  const m = url?.match(/^data:(.+?);base64,(.+)$/);
  if (!m) throw new Error("OpenRouter returned no image.");
  return { buf: Buffer.from(m[2], "base64"), mime: m[1] };
}
