import { type Post } from "../api";

// ---------- matérias ----------
export const lerJson = (v: unknown) => {
  try {
    return typeof v === "string" ? (JSON.parse(v) as Record<string, never>) : {};
  } catch {
    return {};
  }
};
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);

/** ISO ⇄ valor do <input type="datetime-local"> no fuso do navegador. */
export const paraLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
export const deLocal = (v: string) => (v ? new Date(v).toISOString() : null);

export type Status = "publicada" | "agendada" | "rascunho";
export const statusDe = (p: Post): Status => (!p.published ? "rascunho" : p.publishedAt && new Date(p.publishedAt) > new Date() ? "agendada" : "publicada");

export const semAcentos = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
