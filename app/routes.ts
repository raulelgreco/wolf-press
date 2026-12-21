import { index, layout, route, type RouteConfig } from "@react-router/dev/routes";

// Português na raiz; inglês, italiano e espanhol com prefixo (/en, /it, /es). Prefixos explícitos (e não ":lang?")
// porque as páginas criadas no painel vivem em "/:pagina": com ":lang?", "/aulas" seria lido como idioma "aulas".
const publicas = (p: "" | "en" | "it" | "es") => {
  const c = (caminho: string) => (p ? `${p}/${caminho}` : caminho);
  const id = (nome: string) => (p ? `${nome}-${p}` : nome);
  const conta = p ? [] : [route("conta", "routes/conta.tsx", { id: "conta" }), route("conta/textos/:id", "routes/conta-texto.tsx", { id: "conta-texto" })];
  return [
    ...conta,
    p ? route(p, "routes/home.tsx", { id: id("home") }) : index("routes/home.tsx"),
    route(c("materias/:slug"), "routes/materia.tsx", { id: id("materia") }),
    route(c("busca"), "routes/busca.tsx", { id: id("busca") }),
    route(c("categorias/:chave"), "routes/categoria.tsx", { id: id("categoria") }),
    route(c(":pagina"), "routes/pagina.tsx", { id: id("pagina") }),
    route(c(":pagina/:item"), "routes/pagina-item.tsx", { id: id("pagina-item") }),
    route(c("*"), "routes/nao-encontrado.tsx", { id: id("nao-encontrado") }),
  ];
};

export default [
  route("admin", "routes/admin.tsx"),
  route("instalar", "routes/instalar.tsx"),
  // Tela cheia, fora do cabeçalho e do rodapé do site (como a entrada do painel).
  route("conta/entrar", "routes/conta-entrar.tsx"),
  layout("routes/publico.tsx", [...publicas(""), ...publicas("en"), ...publicas("it"), ...publicas("es")]),
] satisfies RouteConfig;
