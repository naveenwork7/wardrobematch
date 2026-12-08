"use client";
export const Spinner = ({ label }: { label: string }) => (
  <p role="status" className="flex items-center gap-2 text-sm text-ink/70">
    <span className="h-4 w-4 animate-spin rounded-full border-2 border-plum border-t-transparent" />{label}
  </p>
);
export const ErrorNote = ({ msg }: { msg: string }) => msg ? <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</p> : null;
export const Swatch = ({ hex, name, onRemove }: { hex: string; name?: string; onRemove?: () => void }) => (
  <button type="button" onClick={onRemove} title={onRemove ? `Remove ${name || hex}` : name || hex}
    className="flex flex-col items-center gap-1 text-[11px] text-ink/70">
    <span className="h-11 w-11 rounded-full border border-black/10" style={{ background: hex }} />
    <span className="max-w-[64px] truncate">{name || hex}</span>
  </button>
);
export const CATEGORIES = ["shirt", "t-shirt", "shorts", "pants", "dress", "outerwear", "shoes", "accessory"];
export const PATTERNS = ["solid", "striped", "floral", "plaid", "polka-dot", "graphic", "other"];
export const STYLES = ["casual", "smart-casual", "formal", "activewear"];
export const OCCASIONS = ["auto", "casual", "work", "date", "party", "formal"];
export type Item = {
  id: string; name: string; category: string; primary_color: string; primary_hex: string;
  secondary_color: string; secondary_hex: string; pattern: string; style: string; image_url: string;
};
