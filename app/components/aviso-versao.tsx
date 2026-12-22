import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { DICT, langDoCaminho, LOCALE } from "../i18n";

declare const __VERSAO__: { versao: string; data: string };

const SEGUNDOS = 10;
export const MARCA = "wp-versao-atualizada";

/** Há versão nova se o /versao.json publicado tem marca diferente da deste build (no desenvolvimento não existe: nunca avisa). */
export const versaoMudou = (local: string, publicada: unknown) =>
  typeof publicada === "object" && publicada !== null && typeof (publicada as { versao?: unknown }).versao === "string" && (publicada as { versao: string }).versao !== local;

const digitando = () => {
  const a = document.activeElement as HTMLElement | null;
  return !!a && (a.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(a.tagName));
};

/**
 * Avisa que saiu versão nova: no site, conta 10 s e atualiza (a contagem para enquanto a pessoa digita);
 * no painel e na área do autor só oferece o botão, para não perder o que está sendo escrito.
 * Depois de atualizar, mostra por alguns segundos a data da versão que passou a valer.
 */
export function AvisoVersao() {
  const { pathname } = useLocation();
  const lang = langDoCaminho(pathname);
  const t = DICT[lang];
  const [nova, setNova] = useState("");
  // Versão para a qual já recarregamos e que não veio (cache, por exemplo): não recarrega de novo sozinho.
  const [presa, setPresa] = useState("");
  const manual = pathname.startsWith("/admin") || pathname.startsWith("/conta") || nova === presa;
  const [resta, setResta] = useState(SEGUNDOS);
  const [fechado, setFechado] = useState(false);
  const [atualizado, setAtualizado] = useState(false);

  useEffect(() => {
    const alvo = sessionStorage.getItem(MARCA);
    sessionStorage.removeItem(MARCA);
    if (alvo && alvo !== __VERSAO__.versao) setPresa(alvo);
    if (alvo === __VERSAO__.versao) {
      setAtualizado(true);
      const fim = setTimeout(() => setAtualizado(false), 6000);
      return () => clearTimeout(fim);
    }
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    const conferir = () =>
      fetch("/versao.json", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => versaoMudou(__VERSAO__.versao, d) && setNova((d as { versao: string }).versao))
        .catch(() => {});
    const aoVoltar = () => document.visibilityState === "visible" && conferir();
    const vez = setInterval(conferir, 60_000);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      clearInterval(vez);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, []);

  const atualizar = () => {
    sessionStorage.setItem(MARCA, nova);
    location.reload();
  };

  useEffect(() => {
    if (!nova || manual || fechado) return;
    const vez = setInterval(() => {
      if (digitando()) return;
      setResta((r) => {
        if (r <= 1) atualizar();
        return Math.max(r - 1, 0);
      });
    }, 1000);
    return () => clearInterval(vez);
  }, [nova, manual, fechado]);

  const data = new Date(__VERSAO__.data).toLocaleString(LOCALE[lang], { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  if (!(nova && !fechado) && !atualizado) return null;
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-3 z-[100] mx-auto flex max-w-xl flex-wrap items-center gap-3 rounded-2xl bg-terra-escura px-5 py-3 text-[15px] text-white shadow-[0_12px_32px_rgb(0_0_0/0.25)]">
      {nova && !fechado ? (
        <>
          <span className="flex-1">{manual ? t.versaoNovaPainel : t.versaoNova(resta)}</span>
          <button type="button" className="rounded-full bg-lima px-4 py-1.5 font-semibold text-terra-escura" onClick={atualizar}>
            {t.atualizarAgora}
          </button>
          <button type="button" className="px-2 py-1.5 text-white/80 underline" onClick={() => setFechado(true)}>
            {t.depoisVersao}
          </button>
        </>
      ) : (
        <span>{t.versaoAtualizada(data)}</span>
      )}
    </div>
  );
}
