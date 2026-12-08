"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, compress } from "@/lib/client";
import { Spinner, ErrorNote, CATEGORIES, PATTERNS, STYLES, Item } from "@/components/ui";

export default function Wardrobe() {
  const [items, setItems] = useState<Item[]>([]);
  const [filter, setFilter] = useState("all");
  const [progress, setProgress] = useState(""); const [err, setErr] = useState("");
  const [edit, setEdit] = useState<Item | null>(null);
  const [drag, setDrag] = useState(false);

  const load = useCallback(() => api<{ items: Item[] }>("/api/wardrobe").then((r) => setItems(r.items)).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files); setErr("");
    for (let i = 0; i < list.length; i++) {
      setProgress(`Tagging item ${i + 1} of ${list.length}…`);
      try {
        const fd = new FormData(); fd.append("file", await compress(list[i]));
        const r = await api<{ item: Item }>("/api/wardrobe", { method: "POST", body: fd });
        setItems((cur) => [r.item, ...cur]);
      } catch (e: any) { setErr(`${list[i].name}: ${e.message}`); }
    }
    setProgress("");
  }
  async function saveEdit() {
    if (!edit) return;
    await api("/api/wardrobe", { method: "PATCH", body: JSON.stringify(edit) });
    setItems((cur) => cur.map((i) => (i.id === edit.id ? edit : i))); setEdit(null);
  }
  async function remove(id: string) {
    if (!confirm("Delete this item?")) return;
    await api(`/api/wardrobe?id=${id}`, { method: "DELETE" });
    setItems((cur) => cur.filter((i) => i.id !== id)); setEdit(null);
  }
  const shown = filter === "all" ? items : items.filter((i) => i.category === filter);

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold tracking-tight">My wardrobe</h1>
      <label onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); upload(e.dataTransfer.files); }}
        className={`flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-4 py-8 text-center text-sm ${drag ? "border-plum bg-plum-soft" : "border-mist bg-white"}`}>
        <span className="font-semibold">Add clothes</span>
        <span className="text-ink/60">Drop photos here or tap to choose. One item per photo works best.</span>
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files && upload(e.target.files)} />
      </label>
      {progress && <Spinner label={progress} />}
      <ErrorNote msg={err} />

      <div className="flex gap-2 overflow-x-auto pb-1">
        {["all", ...CATEGORIES].map((c) => <button key={c} onClick={() => setFilter(c)} className={`chip shrink-0 ${filter === c ? "chip-on" : ""}`}>{c}</button>)}
      </div>

      {!items.length && !progress ? <p className="text-sm text-ink/60">Nothing here yet. Add a few shirts and pants to get outfit matches.</p> : null}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {shown.map((i) => (
          <li key={i.id}>
            <button onClick={() => setEdit(i)} className="w-full overflow-hidden rounded-2xl bg-white text-left shadow-sm">
              <img src={i.image_url} alt={i.name} className="aspect-square w-full object-cover" />
              <div className="flex items-center gap-2 p-2.5">
                <span className="h-4 w-4 shrink-0 rounded-full border border-black/10" style={{ background: i.primary_hex || "#ccc" }} />
                <span className="truncate text-sm font-medium">{i.name}</span>
              </div>
              <p className="px-2.5 pb-2.5 text-xs text-ink/60">{i.category} · {i.style}</p>
            </button>
          </li>
        ))}
      </ul>

      {edit && (
        <div role="dialog" aria-modal="true" aria-label="Edit item" className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="max-h-[90vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl">
            <img src={edit.image_url} alt="" className="mx-auto h-40 rounded-xl object-contain" />
            <label className="block text-sm">Name<input className="field mt-1" value={edit.name || ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">Category<select className="field mt-1" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="text-sm">Style<select className="field mt-1" value={edit.style} onChange={(e) => setEdit({ ...edit, style: e.target.value })}>{STYLES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="text-sm">Pattern<select className="field mt-1" value={edit.pattern} onChange={(e) => setEdit({ ...edit, pattern: e.target.value })}>{PATTERNS.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="text-sm">Main color
                <span className="mt-1 flex gap-2"><input type="color" value={edit.primary_hex || "#808080"} onChange={(e) => setEdit({ ...edit, primary_hex: e.target.value })} className="h-9 w-11" />
                  <input className="field" value={edit.primary_color || ""} onChange={(e) => setEdit({ ...edit, primary_color: e.target.value })} /></span></label>
            </div>
            <div className="flex justify-between pt-2">
              <button className="text-sm text-red-700 underline" onClick={() => remove(edit.id)}>Delete</button>
              <span className="flex gap-2">
                <Link className="btn-ghost" href={`/tryon?items=${edit.id}`}>Try on</Link>
                <button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
                <button className="btn" onClick={saveEdit}>Save</button>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
