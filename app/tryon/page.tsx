"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { Spinner, ErrorNote, Item } from "@/components/ui";

type Look = { id: string; image_url: string; favorite: boolean };

function Studio() {
  const params = useSearchParams();
  const [items, setItems] = useState<Item[]>([]);
  const [sel, setSel] = useState<string[]>((params.get("items") || "").split(",").filter(Boolean));
  const [look, setLook] = useState<Look | null>(null);
  const [note, setNote] = useState("");
  const [variation, setVariation] = useState(0);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");

  useEffect(() => { api<{ items: Item[] }>("/api/wardrobe").then((r) => setItems(r.items)).catch((e) => setErr(e.message)); }, []);
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 4 ? [...s, id] : s));

  async function generate(v: number) {
    setBusy(true); setErr(""); setVariation(v);
    try {
      const r = await api<{ look: Look; note: string | null }>("/api/tryon", { method: "POST", body: JSON.stringify({ itemIds: sel, occasion: params.get("occasion"), variation: v }) });
      setLook(r.look); setNote(r.note || "");
    }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  async function favorite() {
    if (!look) return;
    await api("/api/looks", { method: "PATCH", body: JSON.stringify({ id: look.id, favorite: !look.favorite }) });
    setLook({ ...look, favorite: !look.favorite });
  }
  async function download() {
    if (!look) return;
    const blob = await (await fetch(look.image_url)).blob();
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "wardrobematch-look.png"; a.click();
  }

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight">Try-on studio</h1>
      <section>
        <h2 className="mb-2 text-sm font-semibold">Pick up to 4 pieces</h2>
        <ul className="flex gap-2 overflow-x-auto pb-2">
          {items.map((i) => (
            <li key={i.id} className="shrink-0">
              <button onClick={() => toggle(i.id)} aria-pressed={sel.includes(i.id)} className={`block overflow-hidden rounded-xl border-4 ${sel.includes(i.id) ? "border-plum" : "border-transparent"}`}>
                <img src={i.image_url} alt={i.name} className="h-24 w-24 object-cover" />
              </button>
            </li>
          ))}
        </ul>
        {!items.length && <p className="text-sm text-ink/60">Upload clothes in your wardrobe first.</p>}
      </section>
      <button className="btn w-full" disabled={!sel.length || busy} onClick={() => generate(0)}>{busy ? "Generating…" : "Try it on"}</button>
      {busy && <Spinner label="Creating your look. The free model can take a few minutes." />}
      <ErrorNote msg={err} />
      {look && !busy && (
        <section className="space-y-3">
          <img src={look.image_url} alt="You wearing the selected outfit" className="w-full rounded-2xl bg-white" />
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={favorite}>{look.favorite ? "Saved to favorites" : "Save to favorites"}</button>
            <button className="btn-ghost" onClick={download}>Download</button>
            <button className="btn-ghost" onClick={() => generate(variation + 1)}>Regenerate</button>
          </div>
          {note && <p className="rounded-xl bg-plum-soft px-3 py-2 text-xs">{note}</p>}
          <p className="text-xs text-ink/50">Every look is kept in Saved looks. Favorites are pinned to the top.</p>
        </section>
      )}
    </div>
  );
}
export default function TryOn() { return <Suspense fallback={null}><Studio /></Suspense>; }
