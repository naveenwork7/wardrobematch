"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/client";
import { ErrorNote } from "@/components/ui";

type Look = { id: string; image_url: string; favorite: boolean; occasion: string | null; created_at: string };

export default function Looks() {
  const [looks, setLooks] = useState<Look[]>([]); const [favOnly, setFavOnly] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { api<{ looks: Look[] }>("/api/looks").then((r) => setLooks(r.looks)).catch((e) => setErr(e.message)); }, []);

  async function fav(l: Look) {
    await api("/api/looks", { method: "PATCH", body: JSON.stringify({ id: l.id, favorite: !l.favorite }) });
    setLooks((c) => c.map((x) => (x.id === l.id ? { ...x, favorite: !x.favorite } : x)));
  }
  async function del(id: string) {
    if (!confirm("Delete this look?")) return;
    await api(`/api/looks?id=${id}`, { method: "DELETE" }); setLooks((c) => c.filter((x) => x.id !== id));
  }
  const shown = (favOnly ? looks.filter((l) => l.favorite) : looks).sort((a, b) => Number(b.favorite) - Number(a.favorite));

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight">Saved looks</h1>
      <div className="flex gap-2">
        <button className={`chip ${!favOnly ? "chip-on" : ""}`} onClick={() => setFavOnly(false)}>All</button>
        <button className={`chip ${favOnly ? "chip-on" : ""}`} onClick={() => setFavOnly(true)}>Favorites</button>
      </div>
      <ErrorNote msg={err} />
      {!shown.length && <p className="text-sm text-ink/60">No looks yet. <Link href="/matcher" className="underline">Find an outfit</Link> and try it on.</p>}
      <ul className="grid grid-cols-2 gap-3">
        {shown.map((l) => (
          <li key={l.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
            <img src={l.image_url} alt="Saved look" className="aspect-[3/4] w-full object-cover" />
            <div className="flex justify-between p-2">
              <button className="text-sm font-medium" onClick={() => fav(l)}>{l.favorite ? "Unfavorite" : "Favorite"}</button>
              <button className="text-sm text-red-700" onClick={() => del(l.id)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
