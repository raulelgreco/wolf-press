import { useEffect, useState } from "react";
import { useMatches } from "react-router";
import { api } from "../api";
import { LoboReporter } from "./wolf-press";
import { Emblema, useMarcaPainel } from "./identidade";
import { IdiomaPainel, useT } from "../admin/idioma";
import { hrefDe, type Rota } from "../admin/menu";

const LOGADO = "painel:logado";

type Dados = { id?: string; pagina?: { id: string }; item?: { id: string } };
/** O endereço do painel que edita o que está aberto no site (matéria, página criada ou item dela), quando houver. */
function rotaDaPagina(m: { id: string; loaderData: unknown }[]): Rota | null {
  // Ids das rotas públicas levam o idioma no fim (materia, materia-en...).
  const de = (nome: string) => m.find((x) => x.id === nome || x.id.startsWith(`${nome}-`))?.loaderData as Dados | undefined;
  const materia = de("materia");
  if (materia?.id) return { tela: "materias", sub: "editar", id: materia.id };
  const item = de("pagina-item");
  if (item?.pagina && item.item) return { tela: "itens", id: item.pagina.id, item: item.item.id };
  const pagina = de("pagina")?.pagina;
  return pagina ? { tela: "paginas", sub: "editar", id: pagina.id } : null;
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
  const editar = rotaDaPagina(useMatches());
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
