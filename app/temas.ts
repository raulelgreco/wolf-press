/**
 * Temas e subtemas fixos das matérias, já com os nomes nos 4 idiomas (não passam pela IA).
 * O banco guarda só as chaves (ex.: tema "filosofia", subtema "etica").
 * Para mudar um nome, basta editar aqui; para criar um subtema novo, adicione uma linha.
 */
import type { Lang } from "./i18n";

type Nomes = [chave: string, pt: string, en: string, it: string, es: string];

const LISTA: Record<string, { nome: Nomes; subtemas: Nomes[] }> = {
  filosofia: {
    nome: ["filosofia", "Filosofia", "Philosophy", "Filosofia", "Filosofía"],
    subtemas: [
      ["etica", "Ética", "Ethics", "Etica", "Ética"],
      ["politica", "Filosofia política", "Political philosophy", "Filosofia politica", "Filosofía política"],
      ["epistemologia", "Epistemologia", "Epistemology", "Epistemologia", "Epistemología"],
      ["metafisica", "Metafísica", "Metaphysics", "Metafisica", "Metafísica"],
      ["logica", "Lógica", "Logic", "Logica", "Lógica"],
      ["estetica", "Estética", "Aesthetics", "Estetica", "Estética"],
      ["mente", "Filosofia da mente", "Philosophy of mind", "Filosofia della mente", "Filosofía de la mente"],
      ["linguagem", "Filosofia da linguagem", "Philosophy of language", "Filosofia del linguaggio", "Filosofía del lenguaje"],
      ["ciencia", "Filosofia da ciência", "Philosophy of science", "Filosofia della scienza", "Filosofía de la ciencia"],
      ["antiga", "Filosofia antiga", "Ancient philosophy", "Filosofia antica", "Filosofía antigua"],
      ["moderna", "Filosofia moderna", "Modern philosophy", "Filosofia moderna", "Filosofía moderna"],
      ["contemporanea", "Filosofia contemporânea", "Contemporary philosophy", "Filosofia contemporanea", "Filosofía contemporánea"],
      ["existencialismo", "Existencialismo", "Existentialism", "Esistenzialismo", "Existencialismo"],
      ["fenomenologia", "Fenomenologia", "Phenomenology", "Fenomenologia", "Fenomenología"],
      ["educacao", "Filosofia da educação", "Philosophy of education", "Filosofia dell'educazione", "Filosofía de la educación"],
      ["ontologia", "Ontologia", "Ontology", "Ontologia", "Ontología"],
      ["escatologia", "Escatologia", "Eschatology", "Escatologia", "Escatología"],
      ["axiologia", "Axiologia", "Axiology", "Assiologia", "Axiología"],
      ["religiao", "Filosofia da religião", "Philosophy of religion", "Filosofia della religione", "Filosofía de la religión"],
      ["direito", "Filosofia do direito", "Philosophy of law", "Filosofia del diritto", "Filosofía del derecho"],
      ["historia", "Filosofia da história", "Philosophy of history", "Filosofia della storia", "Filosofía de la historia"],
      ["antropologia", "Antropologia filosófica", "Philosophical anthropology", "Antropologia filosofica", "Antropología filosófica"],
      ["cosmologia", "Cosmologia filosófica", "Philosophical cosmology", "Cosmologia filosofica", "Cosmología filosófica"],
      ["matematica", "Filosofia da matemática", "Philosophy of mathematics", "Filosofia della matematica", "Filosofía de las matemáticas"],
      ["tecnologia", "Filosofia da tecnologia", "Philosophy of technology", "Filosofia della tecnologia", "Filosofía de la tecnología"],
      ["cultura", "Filosofia da cultura", "Philosophy of culture", "Filosofia della cultura", "Filosofía de la cultura"],
      ["social", "Filosofia social", "Social philosophy", "Filosofia sociale", "Filosofía social"],
      ["arte", "Filosofia da arte", "Philosophy of art", "Filosofia dell'arte", "Filosofía del arte"],
      ["informacao", "Filosofia da informação", "Philosophy of information", "Filosofia dell'informazione", "Filosofía de la información"],
      ["ambiental", "Filosofia ambiental", "Environmental philosophy", "Filosofia ambientale", "Filosofía ambiental"],
      ["acao", "Filosofia da ação", "Philosophy of action", "Filosofia dell'azione", "Filosofía de la acción"],
      ["linguagem-analitica", "Filosofia da linguagem analítica", "Analytic philosophy of language", "Filosofia analitica del linguaggio", "Filosofía analítica del lenguaje"],
      ["hermeneutica", "Hermenêutica", "Hermeneutics", "Ermeneutica", "Hermenéutica"],
      ["pragmatismo", "Pragmatismo", "Pragmatism", "Pragmatismo", "Pragmatismo"],
      ["estoicismo", "Estoicismo", "Stoicism", "Stoicismo", "Estoicismo"],
      ["ceticismo", "Ceticismo", "Skepticism", "Scetticismo", "Escepticismo"],
      ["idealismo", "Idealismo", "Idealism", "Idealismo", "Idealismo"],
      ["materialismo", "Materialismo", "Materialism", "Materialismo", "Materialismo"],
      ["empirismo", "Empirismo", "Empiricism", "Empirismo", "Empirismo"],
      ["racionalismo", "Racionalismo", "Rationalism", "Razionalismo", "Racionalismo"],
      ["niilismo", "Niilismo", "Nihilism", "Nichilismo", "Nihilismo"],
    ],
  },
  tecnologia: {
    nome: ["tecnologia", "Tecnologia", "Technology", "Tecnologia", "Tecnología"],
    subtemas: [
      ["ia", "Inteligência artificial", "Artificial intelligence", "Intelligenza artificiale", "Inteligencia artificial"],
      ["etica-tec", "Ética da tecnologia", "Ethics of technology", "Etica della tecnologia", "Ética de la tecnología"],
      ["programacao", "Programação", "Programming", "Programmazione", "Programación"],
      ["dados", "Dados e privacidade", "Data and privacy", "Dati e privacy", "Datos y privacidad"],
      ["seguranca", "Segurança digital", "Cybersecurity", "Sicurezza informatica", "Ciberseguridad"],
      ["redes", "Internet e redes sociais", "Internet and social media", "Internet e social network", "Internet y redes sociales"],
      ["educacao-tec", "Tecnologia na educação", "Technology in education", "Tecnologia nell'istruzione", "Tecnología en la educación"],
      ["robotica", "Robótica", "Robotics", "Robotica", "Robótica"],
      ["nuvem", "Computação em nuvem", "Cloud computing", "Cloud computing", "Computación en la nube"],
      ["software-livre", "Software livre", "Free software", "Software libero", "Software libre"],
      ["criptografia", "Criptografia", "Cryptography", "Crittografia", "Criptografía"],
      ["realidade-virtual", "Realidade virtual", "Virtual reality", "Realtà virtuale", "Realidad virtual"],
      ["inovacao", "Inovação", "Innovation", "Innovazione", "Innovación"],
      ["sociedade-digital", "Sociedade digital", "Digital society", "Società digitale", "Sociedad digital"],
      ["trabalho", "Futuro do trabalho", "Future of work", "Futuro del lavoro", "Futuro del trabajo"],
      ["iot", "Internet das Coisas (IoT)", "Internet of Things (IoT)", "Internet delle cose (IoT)", "Internet de las cosas (IoT)"],
      ["blockchain", "Blockchain", "Blockchain", "Blockchain", "Blockchain"],
      ["big-data", "Big Data", "Big Data", "Big Data", "Big Data"],
      ["ciencia-dados", "Ciência de Dados", "Data Science", "Scienza dei dati", "Ciencia de Datos"],
      ["aprendizado-maquina", "Aprendizado de Máquina", "Machine Learning", "Apprendimento automatico", "Aprendizaje automático"],
      ["quantica", "Computação Quântica", "Quantum Computing", "Calcolo quantistico", "Computación cuántica"],
      ["sistemas-operacionais", "Sistemas Operacionais", "Operating Systems", "Sistemi operativi", "Sistemas operativos"],
      ["arquitetura", "Arquitetura de Computadores", "Computer Architecture", "Architettura dei calcolatori", "Arquitectura de computadoras"],
      ["redes-computadores", "Redes de Computadores", "Computer Networks", "Reti di calcolatori", "Redes de computadoras"],
      ["web", "Desenvolvimento Web", "Web Development", "Sviluppo web", "Desarrollo web"],
      ["mobile", "Desenvolvimento Mobile", "Mobile Development", "Sviluppo mobile", "Desarrollo móvil"],
      ["devops", "DevOps", "DevOps", "DevOps", "DevOps"],
      ["automacao", "Automação Industrial", "Industrial Automation", "Automazione industriale", "Automatización industrial"],
    ],
  },
};

const COLUNA: Record<Lang, 1 | 2 | 3 | 4> = { pt: 1, en: 2, it: 3, es: 4 };

/** Chaves válidas, usadas pela API para recusar valores inventados. */
export const CHAVES_TEMAS: Record<string, string[]> = Object.fromEntries(
  Object.entries(LISTA).map(([t, v]) => [t, v.subtemas.map((s) => s[0])]),
);

/** Lista para o seletor do painel (nomes em português). */
export const OPCOES_TEMAS = Object.entries(LISTA).map(([chave, v]) => ({
  chave,
  nome: v.nome[1],
  subtemas: v.subtemas.map((s) => ({ chave: s[0], nome: s[1] })).sort((a, b) => a.nome.localeCompare(b.nome, "pt")),
}));

/** Nomes do tema e do subtema no idioma pedido; null quando a matéria não tem tema. */
export function nomesTema(tema: string | null | undefined, subtema: string | null | undefined, lang: Lang) {
  const t = tema ? LISTA[tema] : undefined;
  if (!t) return null;
  const s = t.subtemas.find((x) => x[0] === subtema);
  return { tema: t.nome[COLUNA[lang]], subtema: s ? s[COLUNA[lang]] : null };
}
