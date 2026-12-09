export type Item = {
  id: string; name: string | null; category: string; primary_hex: string | null;
  secondary_hex: string | null; pattern: string | null; style: string | null;
};
export type Swatch = { name: string; hex: string };
export type Outfit = { id: string; items: Item[]; score: number; reasons: string[] };

const rgb = (hex: string) => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
};
function hsl(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}
const dist = (a: string, b: string) => {
  const [x, y] = [rgb(a), rgb(b)];
  return Math.sqrt(x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0)) / 441;
};
const isNeutral = (hex: string) => { const c = hsl(hex); return c.s < 0.18 || c.l < 0.12 || c.l > 0.9; };
const validHex = (h?: string | null): h is string => !!h && /^#[0-9a-fA-F]{6}$/.test(h);

/** 0..1 — how well a garment color suits the person's palette */
function toneFit(hex: string, good: Swatch[], avoid: Swatch[]) {
  const best = good.length ? Math.max(...good.map((g) => 1 - dist(hex, g.hex) * 2.2)) : 0.5;
  const bad = avoid.length ? Math.max(...avoid.map((g) => 1 - dist(hex, g.hex) * 2.2)) : 0;
  const base = isNeutral(hex) ? Math.max(best, 0.7) : best;
  return Math.max(0, Math.min(1, base - Math.max(0, bad - 0.55) * 0.8));
}

/** 0..1 — color harmony between two garments */
function harmony(a: string, b: string) {
  if (isNeutral(a) || isNeutral(b)) return 0.88;
  const A = hsl(a), B = hsl(b);
  let dh = Math.abs(A.h - B.h); dh = dh > 180 ? 360 - dh : dh;
  const hue = dh < 30 ? 0.78 : dh > 150 ? 0.9 : dh > 100 && dh < 140 ? 0.62 : 0.42;
  const contrast = Math.abs(A.l - B.l);
  return Math.min(1, hue + (contrast > 0.2 && contrast < 0.6 ? 0.08 : -0.05));
}

const OCCASION_STYLES: Record<string, string[]> = {
  casual: ["casual", "activewear", "smart-casual"],
  work: ["smart-casual", "formal"],
  date: ["smart-casual", "casual", "formal"],
  party: ["smart-casual", "formal"],
  formal: ["formal"],
};
const occasionFit = (it: Item, occasion: string) => {
  if (occasion === "auto") return 0.8;
  const ok = OCCASION_STYLES[occasion] || [];
  const i = ok.indexOf(it.style || "casual");
  return i === 0 ? 1 : i > 0 ? 0.75 : 0.35;
};

export function matchOutfits(items: Item[], good: Swatch[], avoid: Swatch[], occasion: string, shuffle = 0) {
  const tops = items.filter((i) => ["shirt", "t-shirt"].includes(i.category));
  const bottoms = items.filter((i) => ["pants", "shorts"].includes(i.category));
  const dresses = items.filter((i) => i.category === "dress");
  const outfits: Outfit[] = [];

  const hexOf = (i: Item) => (validHex(i.primary_hex) ? i.primary_hex : "#808080");

  for (const d of dresses) {
    const fit = toneFit(hexOf(d), good, avoid);
    const score = fit * 0.7 + occasionFit(d, occasion) * 0.3;
    outfits.push({ id: d.id, items: [d], score, reasons: [`Dress color fits your palette (${Math.round(fit * 100)}%)`] });
  }
  for (const t of tops) for (const b of bottoms) {
    if (occasion === "formal" && b.category === "shorts") continue;
    const fit = (toneFit(hexOf(t), good, avoid) * 0.65 + toneFit(hexOf(b), good, avoid) * 0.35);
    const harm = harmony(hexOf(t), hexOf(b));
    const busy = t.pattern !== "solid" && b.pattern !== "solid" ? 0.12 : 0;
    const occ = (occasionFit(t, occasion) + occasionFit(b, occasion)) / 2;
    const score = Math.max(0, fit * 0.45 + harm * 0.3 + occ * 0.25 - busy);
    const reasons = [
      `Top near your face fits your palette (${Math.round(toneFit(hexOf(t), good, avoid) * 100)}%)`,
      `Colors ${harm > 0.8 ? "pair easily" : harm > 0.6 ? "work well together" : "contrast boldly"}`,
    ];
    if (busy) reasons.push("Two patterns can compete; keep accessories simple");
    outfits.push({ id: `${t.id}+${b.id}`, items: [t, b], score, reasons });
  }
  // "Show different options": small random nudge so close scores swap places
  if (shuffle > 0) for (const o of outfits) o.score = Math.max(0, o.score + (Math.random() - 0.5) * 0.14);
  outfits.sort((a, b) => b.score - a.score);

  // Variety: stop one favourite piece from appearing in every suggestion.
  const catCount = (cat: string) => items.filter((i) => i.category === cat).length;
  const cap = (i: Item) => Math.max(2, Math.ceil(10 / Math.max(1, catCount(i.category))));
  const used = new Map<string, number>();
  const picked: Outfit[] = [];
  const rest: Outfit[] = [];
  for (const o of outfits) {
    if (picked.length < 10 && o.items.every((i) => (used.get(i.id) || 0) < cap(i))) {
      picked.push(o); o.items.forEach((i) => used.set(i.id, (used.get(i.id) || 0) + 1));
    } else rest.push(o);
  }
  while (picked.length < 6 && rest.length) picked.push(rest.shift()!);
  picked.sort((a, b) => b.score - a.score);

  // What's missing, with color suggestions drawn from the palette
  let missing: { need: string; suggestions: Swatch[] } | null = null;
  const pick = (neutralFirst: boolean) => {
    const n = good.filter((g) => isNeutral(g.hex));
    const c = good.filter((g) => !isNeutral(g.hex));
    return [...(neutralFirst ? n : c), ...(neutralFirst ? c : n)].slice(0, 4);
  };
  if (!dresses.length && tops.length && !bottoms.length) missing = { need: "pants or shorts", suggestions: pick(true) };
  else if (!dresses.length && bottoms.length && !tops.length) missing = { need: "shirts or t-shirts", suggestions: pick(false) };
  else if (!items.length) missing = { need: "clothes", suggestions: [] };

  return { outfits: picked.map((o) => ({ ...o, score: Math.round(o.score * 100) })), missing };
}
