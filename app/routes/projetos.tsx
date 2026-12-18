import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { api, enderecoProjeto, mediaUrl, primeiroParagrafo, qLang, type Item, tituloSite } from "../api";
import { DICT, isLang, useT } from "../i18n";
import { Reveal, reduzMovimento, temMouse } from "../components/reveal";
import { useSecao } from "../components/menu";
import { Titulo, Vazio } from "../components/titulo";

export const clientLoader = ({ params }: { params: { lang?: string } }) =>
  api<Item[]>(`/items/projeto${qLang(params.lang)}`);
export const meta = ({ params, matches }: { params: { lang?: string } } & { matches: readonly unknown[] }) => [{ title: tituloSite(DICT[isLang(params.lang) ? params.lang : "pt"].projetos, matches) }];

/** Inclinação 3D que segue o mouse com interpolação (mola), só com mouse e sem "reduzir movimento". */
function useInclinar() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !temMouse() || reduzMovimento()) return;
    let raf = 0;
    const alvo = { x: 0, y: 0 };
    const atual = { x: 0, y: 0 };
    const tick = () => {
      atual.x += (alvo.x - atual.x) * 0.12;
      atual.y += (alvo.y - atual.y) * 0.12;
      el.style.transform = `perspective(900px) rotateX(${atual.y * -5}deg) rotateY(${atual.x * 6}deg)`;
      raf = Math.abs(alvo.x - atual.x) + Math.abs(alvo.y - atual.y) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      alvo.x = (e.clientX - r.left) / r.width - 0.5;
      alvo.y = (e.clientY - r.top) / r.height - 0.5;
      raf ||= requestAnimationFrame(tick);
    };
    const sai = () => {
      alvo.x = alvo.y = 0;
      raf ||= requestAnimationFrame(tick);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", sai);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", sai);
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

// Sem imagem, cada projeto ganha uma composição própria com as cores da paleta, derivada do título.
const FUNDOS = [
  ["var(--color-mar)", "var(--color-lima-clara)"],
  ["var(--color-lima)", "var(--color-mar)"],
  ["var(--color-terra)", "var(--color-lima)"],
  ["var(--color-creme)", "var(--color-mar)"],
] as const;
const ceu = (s: string) => {
  const h = [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
  const [base, bola] = FUNDOS[h % FUNDOS.length]!;
  return `radial-gradient(circle at ${20 + (h % 60)}% ${30 + (h % 40)}%, ${bola} 0 22%, transparent 22.5%), ${base}`;
};

function Projeto({ it, grande }: { it: Item; grande: boolean }) {
  const ref = useInclinar();
  const { to, t } = useT();
  return (
    <li className={grande ? "md:col-span-2" : ""}>
      <div ref={ref} className="h-full will-change-transform">
        <Link
          to={to(enderecoProjeto(it))}
          viewTransition
          className="group flex h-full flex-col overflow-hidden rounded-[2rem] bg-white shadow-[inset_0_0_0_1px_var(--color-linha)] transition-transform duration-200 ease-[var(--ease-out)] active:scale-[0.985]"
        >
          <div
            className={`relative overflow-hidden ${grande ? "aspect-[2/1]" : "aspect-[4/3]"}`}
            style={{ ...(it.image ? {} : { background: ceu(it.title) }), viewTransitionName: `capa-projeto-${it.id}` }}
          >
            {it.image && (
              <img
                src={mediaUrl(it.image)}
                alt=""
                loading="lazy"
                className="size-full object-cover transition-transform duration-700 ease-[var(--ease-out)] [@media(hover:hover)]:group-hover:scale-[1.04]"
              />
            )}
          </div>
          <div className="flex flex-1 flex-col p-7">
            {it.subtitle && <p className="text-sm text-mar-escuro">{it.subtitle}</p>}
            <h2 className={`mt-2 font-semibold leading-tight tracking-[-0.02em] text-balance [font-stretch:90%] ${grande ? "text-3xl sm:text-4xl" : "text-2xl"}`}>
              {it.title}
            </h2>
            {it.body && <p className="mt-3 text-terra/80 text-pretty line-clamp-3">{primeiroParagrafo(it.body).texto}</p>}
            <p className="mt-auto flex items-center justify-between gap-4 pt-6 text-sm">
              <span className="font-semibold text-mar-escuro">
                <span className="grifo">{t.conhecerProjeto}</span>
              </span>
              {it.date && <span className="text-terra/85">{it.date}</span>}
            </p>
          </div>
        </Link>
      </div>
    </li>
  );
}

export default function Projetos({ loaderData }: { loaderData: Item[] }) {
  const { t } = useT();
  const sec = useSecao("projetos");
  return (
    <>
      <Titulo texto={sec.texto(t.projetosTexto)}>{sec.nome(t.projetos)}</Titulo>
      {loaderData.length === 0 ? (
        <Vazio>{t.projetosVazio}</Vazio>
      ) : (
        <Reveal as="ul" className="container-site grid gap-6 md:grid-cols-2">
          {loaderData.map((it, i) => (
            <Projeto key={it.id} it={it} grande={i % 5 === 0} />
          ))}
        </Reveal>
      )}
    </>
  );
}
