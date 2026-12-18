import { useEffect, useState } from "react";
import { api } from "../api";
import { useT } from "../i18n";

const Coracao = ({ cheio }: { cheio: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill={cheio ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4Z" />
  </svg>
);
const Seta = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 15V3m0 0-4.5 4.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
);

/** Curtir e compartilhar (no topo, `compacto`, e no fim da matéria). O navegador lembra que já curtiu; o servidor conta. */
export function Reacoes({ slug, titulo, curtidas: inicial, compacto }: { slug: string; titulo: string; curtidas: number; compacto?: boolean }) {
  const { t } = useT();
  const chave = `curtiu:${slug}`;
  const [curtiu, setCurtiu] = useState(false);
  const [n, setN] = useState(inicial);
  const [abrir, setAbrir] = useState(false);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    setCurtiu(!!localStorage.getItem(chave));
    setN(inicial);
    setAbrir(false);
    // As duas caixas da página (topo e fim) ficam iguais quando uma delas é clicada.
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ chave: string; n?: number }>).detail;
      if (d.chave !== chave) return;
      setCurtiu(true);
      if (d.n) setN(d.n);
    };
    addEventListener("curtiu", on);
    return () => removeEventListener("curtiu", on);
  }, [chave, inicial]);

  const curtir = async () => {
    if (curtiu) return;
    setCurtiu(true);
    localStorage.setItem(chave, "1");
    dispatchEvent(new CustomEvent("curtiu", { detail: { chave } }));
    const r = await api<{ curtidas?: number }>(`/posts/${encodeURIComponent(slug)}/curtir`, { method: "POST" }).catch(() => null);
    if (r?.curtidas) dispatchEvent(new CustomEvent("curtiu", { detail: { chave, n: r.curtidas } }));
  };
  const contarShare = () => void api(`/posts/${encodeURIComponent(slug)}/compartilhar`, { method: "POST" }).catch(() => {});
  const url = typeof location === "undefined" ? "" : location.origin + location.pathname;
  const compartilhar = async () => {
    // Celular: menu do próprio aparelho. Computador: a fileira de opções abaixo.
    if (navigator.share) {
      try {
        await navigator.share({ title: titulo, url });
        contarShare();
      } catch {
        /* a pessoa desistiu */
      }
    } else setAbrir((v) => !v);
  };
  const copiar = async () => {
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiado(true);
    contarShare();
    setTimeout(() => setCopiado(false), 2000);
  };
  const u = encodeURIComponent(url);
  const redes = [
    ["WhatsApp", `https://wa.me/?text=${encodeURIComponent(`${titulo} ${url}`)}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
    ["X", `https://x.com/intent/post?url=${u}&text=${encodeURIComponent(titulo)}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
  ] as const;

  const tam = compacto ? "px-4 py-1.5 text-sm" : "px-5 py-2.5";
  return (
    <section aria-label={t.gostou} className={compacto ? "" : "mt-12 rounded-[1.5rem] bg-creme/70 p-5 sm:p-6"}>
      {!compacto && <p className="font-semibold text-terra-escura">{t.gostou}</p>}
      <div className={`flex flex-wrap items-center gap-3 ${compacto ? "" : "mt-4"}`}>
        <button
          type="button"
          onClick={curtir}
          aria-pressed={curtiu}
          className={`inline-flex items-center gap-2 rounded-full ${tam} font-semibold transition-[transform,background-color,color] duration-150 active:scale-95 ${
            curtiu ? "bg-terra-escura text-lima" : "bg-lima text-terra-escura hover:bg-lima-clara"
          }`}
        >
          <Coracao cheio={curtiu} />
          {curtiu ? t.curtido : t.curtir}
          {n > 0 && <span className="tabular-nums opacity-90">· {n.toLocaleString()}</span>}
        </button>
        <button
          type="button"
          onClick={compartilhar}
          aria-expanded={abrir}
          className={`inline-flex items-center gap-2 rounded-full bg-papel ${tam} font-semibold text-terra-escura shadow-[inset_0_0_0_1px_var(--color-linha)] transition-transform duration-150 hover:bg-white active:scale-95`}
        >
          <Seta />
          {t.compartilhar}
        </button>
      </div>
      {abrir && (
        <ul className="mt-4 flex flex-wrap gap-2 text-sm">
          {redes.map(([nome, href]) => (
            <li key={nome}>
              <a href={href} target="_blank" rel="noopener noreferrer" onClick={contarShare} className="inline-block rounded-full bg-papel px-4 py-2 font-medium text-terra-escura hover:bg-lima-clara">
                {nome}
              </a>
            </li>
          ))}
          <li>
            <button type="button" onClick={copiar} className="rounded-full bg-papel px-4 py-2 font-medium text-terra-escura hover:bg-lima-clara" aria-live="polite">
              {copiado ? t.linkCopiado : t.copiarLink}
            </button>
          </li>
        </ul>
      )}
    </section>
  );
}
