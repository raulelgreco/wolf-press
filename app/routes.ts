import { index, route, type RouteConfig } from "@react-router/dev/routes";

// Português na raiz; inglês, italiano e espanhol com prefixo (/en, /it, /es).
export default [
  route("admin", "routes/admin.tsx"),
  route(":lang?", "routes/publico.tsx", [
    index("routes/home.tsx"),
    route("noticias", "routes/noticias.tsx"),
    route("materias/:slug", "routes/materia.tsx"),
    route("sobre", "routes/sobre.tsx"),
    route("publicacoes", "routes/artigos.tsx"),
    route("atuacao", "routes/atuacao.tsx"),
    route("palestras", "routes/palestras.tsx"),
    route("projetos", "routes/projetos.tsx"),
    route("projetos/:slug", "routes/projeto.tsx"),
    route("contato", "routes/contato.tsx"),
    route("privacidade", "routes/privacidade.tsx"),
    route("busca", "routes/busca.tsx"),
    route("*", "routes/nao-encontrado.tsx"),
  ]),
] satisfies RouteConfig;
