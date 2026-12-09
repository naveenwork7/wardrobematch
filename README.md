# WardrobeMatch

AI personal stylist and virtual try-on. Next.js 14 (App Router) + TypeScript + Tailwind, Supabase (Postgres, Auth, Storage), Gemini for vision and image generation. Deploys to Render from GitHub.

## 1. Supabase setup
1. Use your existing Supabase project (tables are prefixed `wm_`, so they will not clash with LearnQuest) or create a new one.
2. **SQL Editor → New query**, paste `supabase/schema.sql`, click **Run**. This creates the tables, row-level security and a private `wardrobematch` storage bucket.
3. **Project Settings → API**: copy the Project URL and `anon` key. No service-role key is needed.
4. **Authentication → URL Configuration**: set Site URL to your Render URL once deployed.

## 2. Run locally
```bash
cp .env.example .env.local      # fill in Supabase values + the AI keys you have
npm install
npm run dev                      # http://localhost:3000
```

## 3. Push to GitHub
```bash
git init && git add . && git commit -m "WardrobeMatch"
git branch -M main
git remote add origin https://github.com/YOUR-USER/wardrobematch.git
git push -u origin main
```

## 4. Deploy on Render
1. **New → Blueprint** → pick the repo (reads `render.yaml`), or **New → Web Service** with build `npm install && npm run build`, start `npm start`.
2. Environment variables (same names as LearnQuest): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `CEREBRAS_API_KEY`, `GITHUB_MODELS_TOKEN`, `OPENROUTER_API_KEY`.
3. Deploy. The free plan sleeps when idle, so the first load after a pause takes ~30 s.

## Which AI key does what
- Photo tasks (skin tone, tagging): Gemini → GitHub Models → Groq → OpenRouter. First one that answers wins.
- Text tasks (outfit explanations): Cerebras → Groq → Gemini → GitHub Models → OpenRouter.
- Try-on image: Gemini, then OpenRouter. Only image-capable models can do this; Groq, Cerebras and GitHub Models cannot.
- Free-tier model names change often. If a provider keeps failing, check the Render logs (`[llm] ... failed`) and set its model env var (see `.env.example`).

## Free try-on (Hugging Face)
Image generation is paid on Gemini and OpenRouter, so the app can fall back to the free open-source IDM-VTON model on Hugging Face.
1. Create a free account at huggingface.co and make a token (Settings → Access Tokens, "Read").
2. Add `HF_TOKEN` in Render. To use the free model first, also add `TRYON_ORDER` = `huggingface,gemini,openrouter`.
3. Limits: dresses the upper body only (one garment), can queue or fail when the shared GPU is busy, non-commercial licence.

## How it works
- Browser resizes photos (max 1280 px JPEG), then sends them with the Supabase access token to `/api/*`.
- API routes verify the token, store images in the private bucket, and call Gemini. Keys never reach the browser.
- Outfit scores are computed in `lib/match.ts` (palette fit, color harmony, occasion); an LLM only writes the explanations.
- Try-on uses `GEMINI_IMAGE_MODEL` (default `gemini-2.5-flash-image`).
- Results are approximate: AI try-on may not match your face or garments perfectly.
