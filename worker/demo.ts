/**
 * Conteúdo de demonstração do Wolf Press: um site de exemplo com matérias, páginas de vários tipos, categorias,
 * menus e imagens próprias (worker/demo-imagens.ts). Só entra num site novo e vazio; nunca chega a um site
 * que já tem conteúdo. Textos em português; os outros idiomas saem da tradução automática.
 */
import { IMAGENS_DEMO } from "./demo-imagens";

const agora = () => new Date().toISOString();
const diasAtras = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const nomes = (pt: string, en: string, it: string, es: string) => ({ pt, en, it, es });

/** Vazio = sem matérias, sem itens e sem páginas além da de privacidade (que toda instalação nova já traz). */
export async function siteVazio(db: D1Database): Promise<boolean> {
  const r = await db
    .prepare("SELECT (SELECT count(*) FROM posts) + (SELECT count(*) FROM items) + (SELECT count(*) FROM paginas WHERE slug != 'privacidade') AS n")
    .first<{ n: number }>();
  return r?.n === 0;
}

const ALT: Record<string, string> = {
  cidade: "Formas geométricas em azul e dourado, como prédios ao entardecer",
  mar: "Círculos e faixas em tons de azul e areia",
  campo: "Retângulos em verde-água e dourado sobre fundo claro",
  oficina: "Composição de blocos coloridos sobre fundo escuro",
  luz: "Círculos dourados e claros, como luzes acesas",
  livros: "Faixas coloridas empilhadas, como lombadas de livros",
  "produto-1": "Ilustração abstrata do produto Caderno de campo",
  "produto-2": "Ilustração abstrata do produto Luminária de mesa",
  "produto-3": "Ilustração abstrata do produto Caneca esmaltada",
  equipe: "Formas coloridas lado a lado, como pessoas em grupo",
};

const CATEGORIAS = [
  { chave: "cidade", nomes: nomes("Cidade", "City", "Città", "Ciudad"), cor: "mar", subtemas: [] },
  { chave: "cultura", nomes: nomes("Cultura", "Culture", "Cultura", "Cultura"), cor: "terra", subtemas: [] },
  { chave: "tecnologia", nomes: nomes("Tecnologia", "Technology", "Tecnologia", "Tecnología"), cor: "lima", subtemas: [] },
];

const MATERIAS: { slug: string; title: string; excerpt: string; capa: string; tema: string; dias: number; body: string }[] = [
  {
    slug: "bem-vindo-ao-wolf-press",
    title: "Bem-vindo ao Wolf Press",
    excerpt: "Este é um site de exemplo. Tudo o que você vê aqui pode ser trocado pelo painel.",
    capa: "luz",
    tema: "tecnologia",
    dias: 1,
    body: "Este site foi criado com o **Wolf Press** e veio com um conteúdo de demonstração para você ver como as coisas ficam.\n\n## Por onde começar\n\n- Entre no painel pelo endereço `/admin`.\n- Em **Aparência**, escolha cores, fontes e um tema pronto.\n- Em **Páginas**, edite ou apague as páginas de exemplo.\n- Em **Matérias**, escreva a sua primeira matéria.\n\nQuando estiver pronto, apague o que for de exemplo: matérias e páginas vão para a Lixeira e podem voltar por 30 dias.",
  },
  {
    slug: "a-praca-que-voltou-a-ser-encontro",
    title: "A praça que voltou a ser encontro",
    excerpt: "Bancos novos, sombra e uma feira aos sábados devolveram a praça aos moradores.",
    capa: "cidade",
    tema: "cidade",
    dias: 3,
    body: "Durante anos a praça foi só passagem. Hoje, aos sábados, há feira, música e crianças correndo entre as árvores.\n\nA mudança começou pequena: bancos novos, iluminação e um calendário de atividades montado com os moradores.\n\n> Uma praça viva é a melhor vitrine de um bairro.\n\nO exemplo mostra como uma matéria com citação, imagem de capa e categoria aparece no site.",
  },
  {
    slug: "cinco-livros-para-ler-nas-ferias",
    title: "Cinco livros para ler nas férias",
    excerpt: "Uma lista curta, variada e fácil de levar na mala.",
    capa: "livros",
    tema: "cultura",
    dias: 6,
    body: "Férias pedem livros que prendem sem pesar. Separamos cinco sugestões de gêneros diferentes:\n\n1. Um romance de formação.\n2. Uma coletânea de contos.\n3. Um livro de viagem.\n4. Um ensaio curto.\n5. Uma história em quadrinhos.\n\nListas numeradas, como esta, ficam bem formatadas no site sem nenhum esforço.",
  },
  {
    slug: "o-mar-como-laboratorio",
    title: "O mar como laboratório",
    excerpt: "Pesquisadores acompanham a temperatura da água com sensores baratos e dados abertos.",
    capa: "mar",
    tema: "tecnologia",
    dias: 9,
    body: "Sensores de baixo custo, presos a boias, medem a temperatura da água a cada dez minutos. Os dados ficam abertos para qualquer pessoa consultar.\n\n## Por que isso importa\n\nCom séries longas de medidas, fica mais fácil perceber mudanças lentas, que passam despercebidas no dia a dia.",
  },
  {
    slug: "oficina-de-ceramica-para-iniciantes",
    title: "Oficina de cerâmica para iniciantes",
    excerpt: "Quatro encontros para aprender a modelar, secar e esmaltar as primeiras peças.",
    capa: "oficina",
    tema: "cultura",
    dias: 12,
    body: "A oficina tem quatro encontros e não exige experiência. Cada participante sai com duas peças prontas.\n\nO material está incluído e as turmas são pequenas, para todo mundo ter atenção.",
  },
  {
    slug: "hortas-no-alto-dos-predios",
    title: "Hortas no alto dos prédios",
    excerpt: "Telhados verdes produzem alimento, reduzem o calor e juntam vizinhos.",
    capa: "campo",
    tema: "cidade",
    dias: 15,
    body: "Em alguns prédios, o telhado virou horta. Além de alface e temperos, ele rende sombra, menos calor nos andares de cima e conversa entre vizinhos.\n\nO cuidado é dividido em escala, e a colheita também.",
  },  {
    slug: "museu-abre-as-portas-a-noite",
    title: "Museu abre as portas à noite",
    excerpt: "Uma vez por mês, o acervo fica aberto até as 22h, com visitas guiadas e música.",
    capa: "luz",
    tema: "cultura",
    dias: 18,
    body: "Na última sexta-feira de cada mês, o museu fica aberto até as 22h. As visitas guiadas saem a cada meia hora e a entrada é gratuita.",
  },
  {
    slug: "bicicletas-compartilhadas-chegam-ao-centro",
    title: "Bicicletas compartilhadas chegam ao centro",
    excerpt: "Vinte estações e trezentas bicicletas para trajetos curtos.",
    capa: "cidade",
    tema: "cidade",
    dias: 21,
    body: "O sistema funciona pelo celular: basta desbloquear a bicicleta na estação e devolver em qualquer outra.",
  },
  {
    slug: "um-aplicativo-para-trocar-livros",
    title: "Um aplicativo para trocar livros",
    excerpt: "Leitores do bairro criaram uma rede de trocas que já passou de mil livros.",
    capa: "livros",
    tema: "tecnologia",
    dias: 24,
    body: "Cada pessoa cadastra os livros que quer passar adiante e marca os que procura. O aplicativo sugere trocas entre vizinhos.",
  },
];

type ItemDemo = { title: string; subtitle?: string; date?: string; image?: string; body?: string; slug?: string; extra?: Record<string, unknown> };
type PaginaDemo = { slug: string; tipo: string; modelo: string; title: string; lead?: string; body?: string; foto?: string; menu: boolean; itens?: ItemDemo[] };

const PAGINAS: PaginaDemo[] = [
  { slug: "noticias", tipo: "noticias", modelo: "grade", title: "Notícias", lead: "Todas as matérias, da mais nova à mais antiga.", menu: true },
  {
    slug: "portfolio",
    tipo: "portfolio",
    modelo: "grade",
    title: "Portfólio",
    lead: "Alguns trabalhos de exemplo, cada um com página própria.",
    menu: true,
    itens: [
      { title: "Identidade visual da feira", subtitle: "Cliente: Associação do Bairro", date: "2026", image: "cidade", slug: "identidade-da-feira", body: "Logotipo, cartazes e sinalização para a feira de sábado." },
      { title: "Guia de leitura", subtitle: "Projeto próprio", date: "2025", image: "livros", slug: "guia-de-leitura", body: "Um guia ilustrado com indicações de leitura para todas as idades." },
      { title: "Painel de dados do mar", subtitle: "Cliente: Laboratório costeiro", date: "2025", image: "mar", slug: "painel-do-mar", body: "Visualização das medidas de temperatura da água, atualizada a cada hora." },
    ],
  },
  {
    slug: "loja",
    tipo: "produtos",
    modelo: "grade",
    title: "Loja",
    lead: "Uma vitrine de exemplo com preço e botão de compra.",
    menu: true,
    itens: [
      { title: "Caderno de campo", subtitle: "Capa dura, 120 folhas", image: "produto-1", slug: "caderno-de-campo", body: "Papel pólen e elástico para fechar.", extra: { preco: "R$ 49,00", botao: { rotulo: "Comprar", link: "https://exemplo.com.br/comprar" } } },
      { title: "Luminária de mesa", subtitle: "Luz quente, braço articulado", image: "produto-2", slug: "luminaria-de-mesa", body: "Lâmpada de LED inclusa.", extra: { preco: "R$ 189,00", botao: { rotulo: "Comprar", link: "https://exemplo.com.br/comprar" } } },
      { title: "Caneca esmaltada", subtitle: "350 ml", image: "produto-3", slug: "caneca-esmaltada", body: "Feita à mão; cada peça é única.", extra: { preco: "R$ 65,00", botao: { rotulo: "Comprar", link: "https://exemplo.com.br/comprar" } } },
    ],
  },
  {
    slug: "sobre",
    tipo: "texto",
    modelo: "sobre",
    title: "Sobre",
    lead: "Um site de exemplo para mostrar o que o Wolf Press faz.",
    foto: "equipe",
    menu: true,
    body: "Este texto fica na página Sobre. Troque-o pela apresentação do seu site, da sua empresa ou do seu trabalho.\n\n## O que fazemos\n\nContamos histórias da cidade, da cultura e da tecnologia, com matérias curtas e imagens.\n\n## Como trabalhamos\n\nCom calma, ouvindo as pessoas e conferindo as informações antes de publicar.",
  },
  {
    slug: "perguntas",
    tipo: "perguntas",
    modelo: "sanfona",
    title: "Perguntas frequentes",
    lead: "Respostas rápidas para as dúvidas mais comuns.",
    menu: true,
    itens: [
      { title: "Posso trocar as cores do site?", body: "Sim. Em Aparência → Personalizar você escolhe as cores, as fontes e as imagens, ou ativa um tema pronto." },
      { title: "O site funciona em outros idiomas?", body: "Sim. O que você escreve em português é traduzido automaticamente para inglês, italiano e espanhol." },
      { title: "Como apago este conteúdo de exemplo?", body: "Apague as matérias e as páginas pelo painel. Elas vão para a Lixeira e podem ser restauradas por 30 dias." },
      { title: "Preciso saber programar?", body: "Não. Tudo é feito pelo painel, como num editor de texto." },
    ],
  },
  { slug: "contato", tipo: "contato", modelo: "formulario", title: "Contato", body: "Escreva pelo formulário abaixo. Respondemos em até dois dias úteis.", menu: true },
];

/** Carrega a demonstração. Quem chama confere antes que o site está vazio (siteVazio). */
export async function carregarDemo(env: Pick<Env, "DB" | "MEDIA">): Promise<void> {
  const db = env.DB;
  const quando = agora();
  // 1. imagens: arquivo no R2 e linha na Mídia
  const midia: Record<string, string> = {};
  const linhas: D1PreparedStatement[] = [];
  for (const [nome, b64] of Object.entries(IMAGENS_DEMO)) {
    const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    const id = crypto.randomUUID();
    midia[nome] = id;
    await env.MEDIA.put(id, bytes, { httpMetadata: { contentType: "image/webp" } });
    linhas.push(
      db.prepare("INSERT INTO media (id, mime, bytes, created_at, name, alt) VALUES (?, 'image/webp', ?, ?, ?, ?)").bind(id, bytes.byteLength, quando, `demo-${nome}.webp`, ALT[nome] ?? ""),
    );
  }
  const img = (nome?: string) => (nome ? (midia[nome] ?? null) : null);

  // 2. identidade do site
  const site = (await db.prepare("SELECT data FROM pages WHERE key = 'site'").first<{ data: string }>())?.data;
  const dadosSite = {
    ...(site ? (JSON.parse(site) as object) : {}),
    name: "Wolf Press Demo",
    tagline: "Um site de exemplo feito com o Wolf Press",
    intro: "Notícias, portfólio, loja e perguntas frequentes: um pouco de tudo o que o Wolf Press monta sem programar.",
  };
  linhas.push(
    db.prepare("INSERT INTO pages (key, data, updated_at) VALUES ('site', ?1, ?2) ON CONFLICT(key) DO UPDATE SET data = ?1, updated_at = ?2").bind(JSON.stringify(dadosSite), quando),
  );

  // 3. matérias
  const autor = (await db.prepare("SELECT id FROM authors WHERE is_default = 1").first<{ id: string }>())?.id ?? null;
  for (const m of MATERIAS) {
    const data = diasAtras(m.dias);
    linhas.push(
      db
        .prepare(
          "INSERT INTO posts (id, slug, title, excerpt, body, cover, published, published_at, created_at, updated_at, tema, author_id) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)",
        )
        .bind(crypto.randomUUID(), m.slug, m.title, m.excerpt, m.body, img(m.capa), data, data, data, m.tema, autor),
    );
  }

  // 4. páginas e itens
  const idDaPagina: Record<string, string> = {};
  for (const p of PAGINAS) {
    const id = crypto.randomUUID();
    idDaPagina[p.slug] = id;
    linhas.push(
      db
        .prepare("INSERT INTO paginas (id, slug, tipo, modelo, title, lead, body, foto, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(id, p.slug, p.tipo, p.modelo, p.title, p.lead ?? "", p.body ?? "", img(p.foto), quando, quando),
    );
    // Endereço antigo que levava a outro lugar esconderia a página nova (como no painel ao criar página).
    linhas.push(db.prepare("DELETE FROM redirecionamentos WHERE de = ?").bind(`/${p.slug}`));
    (p.itens ?? []).forEach((it, i) =>
      linhas.push(
        db
          .prepare(
            "INSERT INTO items (id, pagina_id, title, subtitle, date, image, body, sort, slug, extra, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .bind(crypto.randomUUID(), id, it.title, it.subtitle ?? "", it.date ?? "", img(it.image), it.body ?? "", (p.itens?.length ?? 0) - i, it.slug ?? "", JSON.stringify(it.extra ?? {}), quando, quando),
      ),
    );
  }

  // 5. categorias e menus (o rodapé leva a privacidade, se existir)
  const privacidade = (await db.prepare("SELECT id FROM paginas WHERE slug = 'privacidade'").first<{ id: string }>())?.id;
  const vazio = nomes("", "", "", "");
  const menus = {
    principal: [
      { tipo: "inicio", ref: "", rotulo: vazio, filhos: [] },
      ...PAGINAS.filter((p) => p.menu).map((p) => ({ tipo: "pagina", ref: idDaPagina[p.slug]!, rotulo: vazio, filhos: [] })),
    ],
    rodape: privacidade ? [{ tipo: "pagina", ref: privacidade, rotulo: vazio, filhos: [] }] : [],
  };
  for (const [key, data] of [["categorias", { lista: CATEGORIAS }], ["menus", menus]] as const)
    linhas.push(
      db.prepare("INSERT INTO config (key, data, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(key) DO UPDATE SET data = ?2, updated_at = ?3").bind(key, JSON.stringify(data), quando),
    );

  await db.batch(linhas);
}
