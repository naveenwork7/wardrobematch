"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { Spinner, ErrorNote, Swatch, OCCASIONS, Item } from "@/components/ui";

type Outfit = { id: string; items: Item[]; score: number; note: string };
type Result = { outfits: Outfit[]; missing: { need: string; suggestions: { name: string; hex: string }[] } | null };

export default function Matcher() {
  const [occasion, setOccasion] = useState("auto");
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  const [shuffle, setShuffle] = useState(0);
  async function run(o: string, s = 0) {
    setOccasion(o); setShuffle(s); setBusy(true); setErr("");
    try { setRes(await api<Result>("/api/match", { method: "POST", body: JSON.stringify({ occasion: o, shuffle: s }) })); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight">Outfit matcher</h1>
      <div className="flex flex-wrap gap-2">
        {OCCASIONS.map((o) => <button key={o} onClick={() => run(o, 0)} disabled={busy} className={`chip ${occasion === o && res ? "chip-on" : ""}`}>{o === "auto" ? "Auto-match" : o}</button>)}
      </div>
      {res && res.outfits.length > 0 && !busy && <button className="btn-ghost" onClick={() => run(occasion, shuffle + 1)}>Show different options</button>}
      {busy && <Spinner label="Matching outfits to your palette…" />}
      <ErrorNote msg={err} />
      {!res && !busy && <p className="text-sm text-ink/60">Pick an occasion to see ranked outfits from your wardrobe.</p>}

      {res?.missing && (
        <div className="rounded-2xl bg-plum-soft p-4 text-sm">
          <p className="font-semibold">{res.missing.need === "clothes" ? "Your wardrobe is empty." : `Add ${res.missing.need} to complete outfits.`}</p>
          {res.missing.suggestions.length > 0 && (<>
            <p className="mb-2 mt-1 text-ink/70">These colors would pair well with your palette:</p>
            <div className="flex gap-3">{res.missing.suggestions.map((s, i) => <Swatch key={i} {...s} />)}</div>
          </>)}
          <Link href="/wardrobe" className="mt-3 inline-block underline">Go to wardrobe</Link>
        </div>
      )}
      <ul className="space-y-4">
        {res?.outfits.map((o) => (
          <li key={o.id} className="rounded-2xl bg-white p-3 shadow-sm">
            <div className="flex gap-2">
              {o.items.map((i) => <img key={i.id} src={i.image_url} alt={i.name} className="h-28 w-28 rounded-xl object-cover" />)}
              <div className="ml-auto text-right"><span className="font-display text-3xl font-bold">{o.score}</span><span className="text-xs text-ink/60">/100</span></div>
            </div>
            <p className="mt-2 text-sm font-medium">{o.items.map((i) => i.name).join(" + ")}</p>
            <p className="mt-1 text-sm text-ink/70">{o.note}</p>
            <Link className="btn mt-3" href={`/tryon?items=${o.items.map((i) => i.id).join(",")}&occasion=${occasion}`}>Try it on</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
