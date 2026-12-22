import type { Config } from "@react-router/dev/config";

// Limite conhecido: só SPA (o conteúdo vem da API no navegador). Para SEO forte, pré-renderizar as matérias no build.
export default { ssr: false } satisfies Config;
