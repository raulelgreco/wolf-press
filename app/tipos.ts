/**
 * Tipos de página (B4): o tipo diz quais campos os itens da página têm no painel e com que nome;
 * o modelo diz o desenho no site. Um tipo novo é só uma combinação de campos e modelos.
 * Leva 1: os tipos das páginas do primeiro site + portfólio, galeria, produtos, repositório e texto livre.
 */
export type Idioma = "pt" | "en" | "it" | "es";
export type Nomes = Record<Idioma, string>;
export type Campo = "subtitle" | "place" | "date" | "fim" | "url" | "image" | "galeria" | "arquivo" | "preco" | "botao" | "body" | "categoria" | "tipo";
export type TipoPagina = {
  id: string;
  nome: Nomes;
  descricao: Nomes;
  /** false = página sem itens (só texto). paginaPropria = cada item tem endereço /<página>/<item>. */
  itens: false | { nome: Nomes; campos: Partial<Record<Campo, Nomes>>; paginaPropria: boolean };
  modelos: { id: string; nome: Nomes }[];
};

const n = (pt: string, en: string, it: string, es: string): Nomes => ({ pt, en, it, es });

const M = {
  lista: n("Lista", "List", "Elenco", "Lista"),
  grade: n("Grade", "Grid", "Griglia", "Cuadrícula"),
  mosaico: n("Mosaico", "Masonry", "Mosaico", "Mosaico"),
};
const C = {
  texto: n("Texto", "Text", "Testo", "Texto"),
  imagem: n("Imagem", "Image", "Immagine", "Imagen"),
  link: n("Link", "Link", "Link", "Enlace"),
  categoria: n("Categoria", "Category", "Categoria", "Categoría"),
  data: n("Data", "Date", "Data", "Fecha"),
};

export const TIPOS_PAGINA: TipoPagina[] = [
  {
    id: "noticias",
    nome: n("Notícias e blog", "News and blog", "Notizie e blog", "Noticias y blog"),
    descricao: n("Lista das matérias, de todas as categorias ou só de algumas.", "List of posts, from all categories or only some.", "Elenco degli articoli, di tutte le categorie o solo di alcune.", "Lista de entradas, de todas las categorías o solo de algunas."),
    itens: false,
    modelos: [
      { id: "reflexoes", nome: n("Lista com destaques", "List with highlights", "Elenco con evidenza", "Lista con destacados") },
      { id: "grade", nome: M.grade },
    ],
  },
  {
    id: "texto",
    nome: n("Texto livre", "Free text", "Testo libero", "Texto libre"),
    descricao: n("Texto com imagens: Sobre, Quem somos, Privacidade.", "Text with images: About, Who we are, Privacy.", "Testo con immagini: Chi sono, Chi siamo, Privacy.", "Texto con imágenes: Sobre mí, Quiénes somos, Privacidad."),
    itens: false,
    modelos: [
      { id: "simples", nome: n("Simples", "Simple", "Semplice", "Simple") },
      { id: "sobre", nome: n("Com foto ao lado", "With side photo", "Con foto a lato", "Con foto al lado") },
    ],
  },
  {
    id: "publicacoes",
    nome: n("Publicações acadêmicas", "Academic publications", "Pubblicazioni accademiche", "Publicaciones académicas"),
    descricao: n("Artigos, livros e capítulos, agrupados por tipo.", "Articles, books and chapters, grouped by type.", "Articoli, libri e capitoli, raggruppati per tipo.", "Artículos, libros y capítulos, agrupados por tipo."),
    itens: {
      nome: n("Publicação", "Publication", "Pubblicazione", "Publicación"),
      campos: {
        tipo: n("Tipo", "Type", "Tipo", "Tipo"),
        subtitle: n("Autores", "Authors", "Autori", "Autores"),
        place: n("Revista, evento, editora ou livro", "Journal, event, publisher or book", "Rivista, evento, editore o libro", "Revista, evento, editorial o libro"),
        date: n("Ano ou data", "Year or date", "Anno o data", "Año o fecha"),
        url: n("Link (DOI ou página)", "Link (DOI or page)", "Link (DOI o pagina)", "Enlace (DOI o página)"),
        image: n("Capa", "Cover", "Copertina", "Portada"),
        body: n("Resumo", "Abstract", "Sintesi", "Resumen"),
      },
      paginaPropria: false,
    },
    modelos: [{ id: "agrupada", nome: n("Agrupada por tipo", "Grouped by type", "Raggruppata per tipo", "Agrupada por tipo") }],
  },
  {
    id: "trajetoria",
    nome: n("Trajetória e atuação", "Career and work", "Percorso e attività", "Trayectoria y actuación"),
    descricao: n("Áreas de atuação em cartões e onde trabalha hoje.", "Areas of work as cards and where you work today.", "Aree di attività in schede e dove lavori oggi.", "Áreas de actuación en tarjetas y dónde trabajas hoy."),
    itens: {
      nome: n("Item", "Item", "Elemento", "Elemento"),
      campos: {
        tipo: n("Tipo", "Type", "Tipo", "Tipo"),
        subtitle: n("Função", "Role", "Ruolo", "Función"),
        date: n("Período", "Period", "Periodo", "Periodo"),
        url: n("Site da instituição", "Institution website", "Sito dell'istituzione", "Sitio de la institución"),
        image: n("Logotipo ou ilustração", "Logo or illustration", "Logo o illustrazione", "Logotipo o ilustración"),
        body: n("Texto do cartão", "Card text", "Testo della scheda", "Texto de la tarjeta"),
      },
      paginaPropria: false,
    },
    modelos: [{ id: "areas", nome: n("Áreas e trabalho", "Areas and work", "Aree e lavoro", "Áreas y trabajo") }],
  },
  {
    id: "palestras",
    nome: n("Palestras", "Talks", "Conferenze", "Conferencias"),
    descricao: n("Catálogo de palestras e as já realizadas.", "Catalogue of talks and past talks.", "Catalogo delle conferenze e quelle già tenute.", "Catálogo de conferencias y las ya realizadas."),
    itens: {
      nome: n("Palestra", "Talk", "Conferenza", "Conferencia"),
      campos: {
        tipo: n("Tipo", "Type", "Tipo", "Tipo"),
        subtitle: n("Evento (no catálogo: tema)", "Event (in the catalogue: topic)", "Evento (nel catalogo: tema)", "Evento (en el catálogo: tema)"),
        place: n("Local (no catálogo: área)", "Venue (in the catalogue: area)", "Luogo (nel catalogo: area)", "Lugar (en el catálogo: área)"),
        date: n("Data (no catálogo: duração)", "Date (in the catalogue: duration)", "Data (nel catalogo: durata)", "Fecha (en el catálogo: duración)"),
        url: n("Gravação ou slides", "Recording or slides", "Registrazione o slide", "Grabación o diapositivas"),
        image: C.imagem,
        body: C.texto,
      },
      paginaPropria: false,
    },
    modelos: [{ id: "catalogo", nome: n("Catálogo e realizadas", "Catalogue and past talks", "Catalogo e già tenute", "Catálogo y realizadas") }],
  },
  {
    id: "portfolio",
    nome: n("Portfólio", "Portfolio", "Portfolio", "Portafolio"),
    descricao: n("Trabalhos com foto e página própria.", "Work with photo and its own page.", "Lavori con foto e pagina propria.", "Trabajos con foto y página propia."),
    itens: {
      nome: n("Trabalho", "Work", "Lavoro", "Trabajo"),
      campos: {
        subtitle: n("Situação ou cliente", "Status or client", "Stato o cliente", "Estado o cliente"),
        date: n("Ano", "Year", "Anno", "Año"),
        image: C.imagem,
        galeria: n("Mais fotos", "More photos", "Altre foto", "Más fotos"),
        categoria: C.categoria,
        url: C.link,
        body: C.texto,
      },
      paginaPropria: true,
    },
    modelos: [
      { id: "projetos", nome: n("Cartões grandes", "Large cards", "Schede grandi", "Tarjetas grandes") },
      { id: "grade", nome: M.grade },
      { id: "mosaico", nome: M.mosaico },
    ],
  },
  {
    id: "galeria",
    nome: n("Galeria de fotos", "Photo gallery", "Galleria fotografica", "Galería de fotos"),
    descricao: n("Fotos que ampliam ao clicar.", "Photos that enlarge when clicked.", "Foto che si ingrandiscono al clic.", "Fotos que se amplían al hacer clic."),
    itens: { nome: n("Foto", "Photo", "Foto", "Foto"), campos: { image: C.imagem, subtitle: n("Legenda", "Caption", "Didascalia", "Leyenda"), categoria: C.categoria }, paginaPropria: false },
    modelos: [
      { id: "mosaico", nome: M.mosaico },
      { id: "grade", nome: M.grade },
    ],
  },
  {
    id: "produtos",
    nome: n("Produtos (vitrine)", "Products (showcase)", "Prodotti (vetrina)", "Productos (escaparate)"),
    descricao: n("Produtos ou serviços com preço e botão para WhatsApp ou link de compra.", "Products or services with price and a button to WhatsApp or a purchase link.", "Prodotti o servizi con prezzo e pulsante per WhatsApp o link d'acquisto.", "Productos o servicios con precio y botón a WhatsApp o enlace de compra."),
    itens: {
      nome: n("Produto", "Product", "Prodotto", "Producto"),
      campos: {
        subtitle: n("Resumo", "Summary", "Sintesi", "Resumen"),
        preco: n("Preço", "Price", "Prezzo", "Precio"),
        botao: n("Botão (WhatsApp ou link)", "Button (WhatsApp or link)", "Pulsante (WhatsApp o link)", "Botón (WhatsApp o enlace)"),
        image: C.imagem,
        galeria: n("Mais fotos", "More photos", "Altre foto", "Más fotos"),
        categoria: C.categoria,
        body: n("Descrição", "Description", "Descrizione", "Descripción"),
      },
      paginaPropria: true,
    },
    modelos: [
      { id: "grade", nome: M.grade },
      { id: "lista", nome: M.lista },
    ],
  },
  {
    id: "repositorio",
    nome: n("Repositório de materiais", "Materials repository", "Archivio di materiali", "Repositorio de materiales"),
    descricao: n("Arquivos para baixar, com filtro por categoria ou disciplina e busca.", "Files to download, with category or subject filter and search.", "File da scaricare, con filtro per categoria o materia e ricerca.", "Archivos para descargar, con filtro por categoría o asignatura y búsqueda."),
    itens: {
      nome: n("Material", "Material", "Materiale", "Material"),
      campos: {
        arquivo: n("Arquivo", "File", "File", "Archivo"),
        categoria: n("Categoria ou disciplina", "Category or subject", "Categoria o materia", "Categoría o asignatura"),
        subtitle: n("Autor ou turma", "Author or class", "Autore o classe", "Autor o grupo"),
        date: C.data,
        body: n("Descrição", "Description", "Descrizione", "Descripción"),
      },
      paginaPropria: false,
    },
    modelos: [{ id: "lista", nome: M.lista }],
  },
  {
    id: "contato",
    nome: n("Contato", "Contact", "Contatti", "Contacto"),
    descricao: n("Texto e formulário; as mensagens chegam em Mensagens.", "Text and form; messages arrive in Messages.", "Testo e modulo; i messaggi arrivano in Messaggi.", "Texto y formulario; los mensajes llegan a Mensajes."),
    itens: false,
    modelos: [{ id: "formulario", nome: n("Formulário", "Form", "Modulo", "Formulario") }],
  },
];

/** Páginas criadas pela migração 0020 a partir das seções antigas (as telas antigas do painel gravam por kind). */
export const PAGINA_DO_KIND = {
  artigo: "00000000-0000-4000-8000-000000000103",
  atuacao: "00000000-0000-4000-8000-000000000104",
  palestra: "00000000-0000-4000-8000-000000000105",
  projeto: "00000000-0000-4000-8000-000000000106",
} as const;

/** Campos dos itens de um tipo, na ordem do registro, com o rótulo no idioma pedido (vazio se o tipo não tem itens). */
export function camposDoItem(tipo: string, idioma: Idioma): { campo: Campo; rotulo: string }[] {
  const t = tipoDe(tipo);
  if (!t || !t.itens) return [];
  return (Object.entries(t.itens.campos) as [Campo, Nomes][]).map(([campo, nomes]) => ({ campo, rotulo: nomes[idioma] || nomes.pt }));
}

export const tipoDe = (id: string) => TIPOS_PAGINA.find((t) => t.id === id);

/** Link do botão de produto: número (WhatsApp) → wa.me; https mantém; qualquer outra coisa → "" (botão some). */
export function linkDoBotao(link: string): string {
  const s = link.trim();
  if (/^https:\/\/[^\s]+$/i.test(s)) return s;
  const digitos = s.replace(/[\s()+.-]/g, "");
  return /^\d{10,15}$/.test(digitos) ? `https://wa.me/${digitos}` : "";
}
