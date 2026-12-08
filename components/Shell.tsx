"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/client";

const TABS = [
  { href: "/", label: "Profile" },
  { href: "/wardrobe", label: "Wardrobe" },
  { href: "/matcher", label: "Matcher" },
  { href: "/tryon", label: "Try-On" },
  { href: "/looks", label: "Looks" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(); const router = useRouter();
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setAuthed(!!data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setAuthed(!!s));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (ready && !authed && path !== "/login") router.replace("/login"); }, [ready, authed, path, router]);

  if (path === "/login") return <main className="mx-auto max-w-md px-5 py-10">{children}</main>;
  if (!ready || !authed) return <p className="p-10 text-center text-sm text-ink/60">Loading…</p>;

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-28 pt-5 md:pb-10">
      <header className="mb-6 flex items-center justify-between">
        <Link href="/" className="font-display text-xl font-bold tracking-tight">WardrobeMatch</Link>
        <button className="text-sm text-ink/60 underline" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </header>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-mist bg-white/95 backdrop-blur md:static md:mb-6 md:border-0 md:bg-transparent">
        <ul className="mx-auto flex max-w-3xl justify-around gap-1 px-2 py-2 md:justify-start">
          {TABS.map((t) => {
            const on = t.href === "/" ? path === "/" : path.startsWith(t.href);
            return (
              <li key={t.href}>
                <Link href={t.href} aria-current={on ? "page" : undefined}
                  className={`block rounded-full px-3.5 py-2 text-sm font-medium ${on ? "bg-plum text-white" : "text-ink/70"}`}>{t.label}</Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {children}
    </div>
  );
}
