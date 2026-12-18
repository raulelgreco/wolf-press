import { useEffect, useState } from "react";
import { useLocation, useMatches } from "react-router";
import { api } from "../api";
import { LoboReporter } from "./wolf-press";
import { Emblema, useMarcaPainel } from "./identidade";
import { IdiomaPainel, useT } from "../admin/idioma";
import { hrefDe, PAGINAS, type Rota } from "../admin/menu";

const LOGADO = "painel:logado";

/** O endereço do painel que edita a página aberta no site, quando houver. */
function rotaDaPagina(caminho: string, idMateria: string | undefined): Rota | null {
  if (idMateria) return { tela: "materias", sub: "editar", id: idMateria };
  const ultima = caminho.replace(/^\/(en|it|es)(?=\/|$)/, "").replace(/^\//, "");
  return (PAGINAS as readonly string[]).includes(ultima) ? { tela: "paginas", sub: ultima } : null;
}

/** Barra de administração no topo do site, como a do WordPress. Só para quem entrou no painel. */
export function BarraAdmin() {
  const [logado, setLogado] = useState(false);
  useEffect(() => {
    // Visitante comum: sem a marca, nem pergunta ao servidor.
    if (localStorage.getItem(LOGADO) !== "1") return;
    api<{ admin: boolean }>("/auth/me")
      .then((r) => {
        if (r.admin) setLogado(true);
        else localStorage.removeItem(LOGADO);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!logado) return;
    document.documentElement.style.setProperty("--barra-admin", "36px");
    return () => void document.documentElement.style.removeProperty("--barra-admin");
  }, [logado]);
  if (!logado) return null;
  return (
    <IdiomaPainel>
      <Barra onSair={() => setLogado(false)} />
    </IdiomaPainel>
  );
}

function Barra({ onSair }: { onSair: () => void }) {
  const { t } = useT();
  const { pathname } = useLocation();
  const materia = useMatches().find((m) => m.id === "routes/materia")?.loaderData as { id?: string } | undefined;
  const editar = rotaDaPagina(pathname, materia?.id);
  const link = "flex h-full items-center gap-1.5 px-3 hover:bg-white/10 hover:text-lima";
  const marca = useMarcaPainel();
  return (
    <nav aria-label={t.barraAdmin} className="sticky top-0 z-40 flex h-9 items-center bg-terra-escura text-[13px] text-creme/90">
      <a className={`${link} font-semibold`} href="/admin">
        {marca === "site" ? <Emblema size={22} className="size-[22px]" /> : <LoboReporter size={22} />} {t.painel}
      </a>
      <a className={link} href={`/admin${hrefDe({ tela: "materias", sub: "nova" })}`}>
        + {t.novaMateria}
      </a>
      {editar && (
        <a className={link} href={`/admin${hrefDe(editar)}`}>
          ✎ {t.editarPagina}
        </a>
      )}
      <button
        className={`${link} ml-auto`}
        onClick={async () => {
          await api("/auth/logout", { method: "POST" }).catch(() => {});
          localStorage.removeItem(LOGADO);
          onSair();
        }}
      >
        {t.sair}
      </button>
    </nav>
  );
}
