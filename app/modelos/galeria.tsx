import { useEffect, useRef, useState } from "react";
import { mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Titulo, Vazio } from "../components/titulo";

/** Galeria em mosaico ou grade; cada foto amplia numa janela (Esc fecha, setas trocam, foco volta à miniatura). */
export default function Galeria({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const fotos = itens.filter((i) => i.image);
  const mosaico = pagina.modelo === "mosaico";
  const [aberta, setAberta] = useState<number | null>(null);
  const janela = useRef<HTMLDialogElement>(null);
  const origem = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const d = janela.current;
    if (aberta === null || !d) return;
    if (!d.open) d.showModal();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setAberta((i) => (i! + 1) % fotos.length);
      if (e.key === "ArrowLeft") setAberta((i) => (i! - 1 + fotos.length) % fotos.length);
    };
    d.addEventListener("keydown", tecla);
    return () => d.removeEventListener("keydown", tecla);
  }, [aberta, fotos.length]);
  const atual = aberta === null ? null : fotos[aberta];

  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {fotos.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <ul className={`container-site pb-16 ${mosaico ? "columns-2 gap-4 lg:columns-3" : "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4"}`}>
          {fotos.map((f, i) => (
            <li key={f.id} className={mosaico ? "mb-4 break-inside-avoid" : ""}>
              <button
                type="button"
                className="group block w-full overflow-hidden rounded-2xl bg-creme focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-mar"
                aria-label={`${t.ampliar}: ${f.subtitle || f.title}`}
                onClick={(e) => {
                  origem.current = e.currentTarget;
                  setAberta(i);
                }}
              >
                <img
                  src={mediaUrl(f.image)}
                  alt={f.subtitle || f.title}
                  loading="lazy"
                  className={`w-full object-cover transition-transform duration-500 ease-[var(--ease-out)] [@media(hover:hover)]:group-hover:scale-[1.04] ${mosaico ? "h-auto" : "aspect-square"}`}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      <dialog
        ref={janela}
        onClose={() => {
          setAberta(null);
          origem.current?.focus();
        }}
        aria-label={atual ? atual.subtitle || atual.title : undefined}
        className="m-auto max-h-[100dvh] max-w-[100vw] bg-transparent p-0 backdrop:bg-terra-escura/90"
      >
        {atual && (
          <figure className="grid max-h-[100dvh] gap-3 p-4 text-papel">
            <img src={mediaUrl(atual.image)} alt={atual.subtitle || atual.title} className="max-h-[80dvh] w-auto max-w-[min(92vw,80rem)] justify-self-center rounded-xl object-contain" />
            <figcaption className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <span>
                {atual.subtitle || atual.title} · {t.fotoNumero(aberta! + 1, fotos.length)}
              </span>
              <span className="flex gap-2">
                {fotos.length > 1 && (
                  <>
                    <button type="button" className="btn btn-ghost !bg-papel/10 !text-papel" onClick={() => setAberta((i) => (i! - 1 + fotos.length) % fotos.length)} aria-label={t.fotoAnterior}>
                      ←
                    </button>
                    <button type="button" className="btn btn-ghost !bg-papel/10 !text-papel" onClick={() => setAberta((i) => (i! + 1) % fotos.length)} aria-label={t.proximaFoto}>
                      →
                    </button>
                  </>
                )}
                <button type="button" className="btn btn-lima" onClick={() => janela.current?.close()}>
                  {t.fechar}
                </button>
              </span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </>
  );
}
