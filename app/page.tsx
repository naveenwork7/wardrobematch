"use client";
import { useEffect, useState } from "react";
import { api, compress } from "@/lib/client";
import { Spinner, ErrorNote, Swatch } from "@/components/ui";

type Sw = { name: string; hex: string };
type Profile = {
  headshot_url?: string; body_url?: string; skin_tone?: string; undertone?: string; season?: string;
  flattering_colors: Sw[]; avoid_colors: Sw[]; notes?: string;
};

export default function ProfilePage() {
  const [p, setP] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(""); const [err, setErr] = useState("");
  const [newHex, setNewHex] = useState("#4B2E83"); const [newName, setNewName] = useState("");

  useEffect(() => { api<{ profile: Profile | null }>("/api/profile").then((r) => setP(r.profile)).catch((e) => setErr(e.message)); }, []);

  async function upload(kind: "headshot" | "body", file?: File) {
    if (!file) return;
    setErr(""); setBusy(kind === "headshot" ? "Analyzing your skin tone…" : "Saving photo…");
    try {
      const fd = new FormData(); fd.append(kind, await compress(file));
      setP((await api<{ profile: Profile }>("/api/profile", { method: "POST", body: fd })).profile);
    } catch (e: any) { setErr(e.message); } finally { setBusy(""); }
  }
  async function save(patch: Partial<Profile>) {
    try { setP((await api<{ profile: Profile }>("/api/profile", { method: "PATCH", body: JSON.stringify(patch) })).profile); }
    catch (e: any) { setErr(e.message); }
  }
  const good = p?.flattering_colors || [];

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-3xl font-bold tracking-tight">Your colors</h1>
        <p className="mt-1 text-sm text-ink/70">Add a clear, well-lit headshot for skin-tone analysis and a full or half-body photo for try-on.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {(["headshot", "body"] as const).map((k) => (
            <label key={k} className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-mist bg-white text-center text-sm text-ink/60">
              {p?.[`${k}_url` as "headshot_url"] ? <img src={p[`${k}_url` as "headshot_url"]} alt={k} className="h-full w-full object-cover" /> : <span className="px-3">{k === "headshot" ? "Upload headshot" : "Upload body photo"}</span>}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(k, e.target.files?.[0])} />
            </label>
          ))}
        </div>
        {busy && <div className="mt-3"><Spinner label={busy} /></div>}
        <div className="mt-3"><ErrorNote msg={err} /></div>
      </section>

      {p?.season && (
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold">{p.season}</h2>
            <p className="text-sm text-ink/70">{p.skin_tone}, {p.undertone} undertone</p>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Colors that flatter you</h3>
            <div className="flex flex-wrap gap-3">{good.map((c, i) => <Swatch key={i} {...c} onRemove={() => save({ flattering_colors: good.filter((_, j) => j !== i) })} />)}</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input type="color" aria-label="Pick a color" value={newHex} onChange={(e) => setNewHex(e.target.value)} className="h-10 w-12 rounded" />
              <input className="field w-40" placeholder="Name (optional)" value={newName} onChange={(e) => setNewName(e.target.value)} />
              <button className="btn-ghost" onClick={() => { save({ flattering_colors: [...good, { name: newName || newHex, hex: newHex }] }); setNewName(""); }}>Add color</button>
            </div>
            <p className="mt-1 text-xs text-ink/50">Tap a color to remove it.</p>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Colors to avoid</h3>
            <div className="flex flex-wrap gap-3">{(p.avoid_colors || []).map((c, i) => <Swatch key={i} {...c} />)}</div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-sm">Skin tone<input className="field mt-1" defaultValue={p.skin_tone} onBlur={(e) => save({ skin_tone: e.target.value })} /></label>
            <label className="text-sm">Undertone
              <select className="field mt-1" value={p.undertone} onChange={(e) => save({ undertone: e.target.value })}>{["warm", "cool", "neutral"].map((u) => <option key={u}>{u}</option>)}</select></label>
            <label className="text-sm">Season<input className="field mt-1" defaultValue={p.season} onBlur={(e) => save({ season: e.target.value })} /></label>
          </div>
        </section>
      )}
    </div>
  );
}
