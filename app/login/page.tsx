"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/client";
import { ErrorNote } from "@/components/ui";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    const { data, error } = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (data.session) router.replace("/");
    else setMsg("Check your email to confirm your account, then sign in.");
  }
  return (
    <div>
      <h1 className="text-4xl font-bold tracking-tight">WardrobeMatch</h1>
      <p className="mt-2 text-ink/70">Wear the colors that suit you. See the outfit on you before you put it on.</p>
      <form onSubmit={submit} className="mt-8 space-y-3">
        <label className="block text-sm">Email<input className="field mt-1" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block text-sm">Password<input className="field mt-1" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <ErrorNote msg={msg} />
        <button className="btn w-full" disabled={busy}>{busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}</button>
      </form>
      <button className="mt-4 text-sm underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
      </button>
    </div>
  );
}
