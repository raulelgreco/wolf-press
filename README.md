<p align="center">
  <img src="docs/imagens/faixa.webp" alt="Wolf Press — o sistema de gestão de conteúdo de código aberto para sites editoriais" width="100%">
</p>

<p align="center">
  <b>Português</b> · <a href="README.en.md">English</a> · <a href="README.it.md">Italiano</a> · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licença GPL-3.0" src="https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-c4d428?style=flat-square&labelColor=3b3327"></a>
  <img alt="Feito para Cloudflare" src="https://img.shields.io/badge/roda%20na-Cloudflare-418e8e?style=flat-square&labelColor=3b3327">
  <img alt="Também em Node.js" src="https://img.shields.io/badge/tamb%C3%A9m%20em-Node.js-5a4e3c?style=flat-square&labelColor=3b3327">
  <img alt="Idiomas" src="https://img.shields.io/badge/idiomas-PT%20%C2%B7%20EN%20%C2%B7%20IT%20%C2%B7%20ES-d8e472?style=flat-square&labelColor=3b3327">
</p>

<p align="center">
  <b>Escreva em português. O Wolf Press cuida do resto:</b><br>
  publica, traduz, otimiza para o Google e deixa o site rápido no mundo inteiro.
</p>

---

## O que é

O **Wolf Press** é um sistema para criar e cuidar de sites de conteúdo (blogs, revistas, portais, sites de professores, pesquisadores e escritórios), com um painel que lembra o do WordPress, mas leve, seguro e moderno.

- 🐺 **Painel completo e familiar** — menu lateral, telas de lista com filtros e ações em lote, editor com caixas laterais, ajuda em cada tela.
- 🌍 **Quatro idiomas sem esforço** — você escreve em português; a inteligência artificial traduz para inglês, italiano e espanhol, conferindo que links e imagens continuam iguais.
- 🔎 **Feito para o Google** — título, descrição e imagem por página, nota de SEO enquanto você escreve, mapa do site, dados estruturados e endereços próprios para cada idioma.
- 🎨 **Do seu jeito** — cores, fontes, logotipo, emblema, ícone da aba, mascote e o crédito do rodapé mudam pelo painel, com prévia ao vivo e aviso de contraste.
- ⚡ **Rápido e seguro** — o site roda na rede da Cloudflare, com proteção de conteúdo (CSP), sessão segura e nota 100 em acessibilidade, boas práticas e SEO.

## Veja por dentro

<table>
  <tr>
    <td width="50%"><img src="docs/imagens/painel.webp" alt="Início do painel: resumo do site, rascunho rápido, atividade e visitas da semana"></td>
    <td width="50%"><img src="docs/imagens/editor.webp" alt="Editor de matéria com caixas de publicação, tema e autor"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Início do painel</b> — resumo, rascunho rápido e visitas</sub></td>
    <td align="center"><sub><b>Editor</b> — texto, publicação agendada, tema, autor e SEO</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/imagens/materias.webp" alt="Lista de matérias com abas, filtros e ações em lote"></td>
    <td width="50%"><img src="docs/imagens/aparencia.webp" alt="Aparência: cores, identidade e fontes com prévia ao vivo"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Matérias</b> — abas, filtros, edição rápida e ações em lote</sub></td>
    <td align="center"><sub><b>Aparência</b> — cores, fontes e identidade com prévia</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/imagens/entrada.webp" alt="Tela de entrada do Wolf Press"></td>
    <td width="50%"><img src="docs/imagens/autores.webp" alt="Cadastro de autores"></td>
  </tr>
  <tr>
    <td align="center"><sub><b>Entrada</b> — com a marca do sistema ou a do site</sub></td>
    <td align="center"><sub><b>Autores</b> — quem assina cada matéria</sub></td>
  </tr>
</table>

## Tudo o que já vem pronto

| Conteúdo | Site | Painel |
|---|---|---|
| Matérias com rascunho, agendamento e capa | Página inicial com destaques e "Mais lidas" | Menu como o do WordPress, em 4 idiomas |
| Páginas fixas (Sobre, Contato, Privacidade) | Busca nas matérias | Opções de tela e ajuda em cada tela |
| Listas: publicações, atuação, palestras, projetos | Curtir e compartilhar | Ações em lote e edição rápida |
| Biblioteca de imagens com aviso de "em uso" | Formulário de contato com aviso por e-mail | Lixeira e histórico de versões |
| Autores com foto, apresentação e links | Barra de administração para quem está logado | Estatísticas de visitas, sem cookies |
| Temas e subtemas | Idiomas ligados e desligados pelo painel | Chaves de IA guardadas cifradas |

## Começar agora

Há três jeitos de ter um site Wolf Press, todos com o assistente `/instalar` no primeiro acesso e atualização pelo painel depois:

- **Cloudflare, sem Terminal:** o botão [Implantar na Cloudflare](#instalar-um-site-novo-na-cloudflare).
- **Cloudflare, pelo Terminal:** `pnpm instalar "Nome do site"` (mesma seção).
- **Hospedagem comum com Node.js** (como o cPanel): [veja abaixo](#hospedagem-comum-com-nodejs-cpanel).

Uma instalação nova nasce vazia e neutra; para ver o sistema funcionando, carregue o conteúdo de demonstração pelo painel (veja abaixo).

### No seu computador (para testar ou desenvolver)

Você precisa de [Node.js](https://nodejs.org) 22.13 ou mais novo e do [pnpm](https://pnpm.io).

```bash
git clone https://github.com/raulelgreco/wolf-press.git
cd wolf-press
pnpm install
echo "KEK=$(openssl rand -base64 32)" >> .dev.vars              # chave mestra que protege as chaves de IA
echo "CODIGO_INSTALACAO=$(openssl rand -hex 8)" >> .dev.vars    # código pedido pelo assistente
pnpm db:migrate                                                # cria o banco local
pnpm preview                                                   # abre em http://localhost:8787
```

Abra `http://localhost:8787`: ele leva ao assistente `/instalar`. Use o código que está no `.dev.vars` (fora do git) e crie o administrador. Depois, a senha se troca no painel, em **Usuários → Seu perfil**.

### Tradução automática

No painel, em **Configurações → IA e tradução**, cadastre uma chave de IA (Anthropic, OpenAI, Gemini, Groq, NVIDIA ou Z.ai). A cada matéria salva, as traduções são refeitas em segundo plano; o que falhar é tentado de novo a cada 10 minutos.

### Conteúdo de demonstração

Num site novo, entre no painel e abra **Ferramentas → Demonstração**. Um clique carrega o site "Wolf Press Demo": nove matérias com categorias, notícias, portfólio, loja, perguntas frequentes, sobre e contato, com menus e imagens próprias (feitas para o projeto, livres para usar). Depois é só editar ou apagar o que quiser.

A demonstração só entra num site **vazio**: se já houver matérias, páginas ou itens, ela se recusa a carregar, para nunca misturar com o seu conteúdo.

### Peças próprias de um site (extensões)

O que é de um site só (um mascote desenhado, a arte de uma página, nomes próprios para as seções) fica numa pasta `extensoes/<nome>/`, fora do núcleo. O arquivo `extensoes/<nome>/index.tsx` exporta o que a extensão traz (veja o tipo `Extensao` em `app/extensoes.ts`): emblema e mascote embutidos, arte do cartão do Sobre, textos que trocam os do sistema em cada idioma, desenhos de página (`modelos`), a página própria de cada item (`paginaDoItem`) e uma página inicial própria (`Inicio`). Tipos de página próprios (campos dos itens, modelos) ficam em `extensoes/tipos.ts`, que o servidor também lê. Sem nenhuma extensão, o Wolf Press funciona com os textos neutros dele. As atualizações trocam o núcleo e preservam a pasta `extensoes/`.

## Instalar um site novo na Cloudflare

[![Implantar na Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/raulelgreco/wolf-press)

**O jeito mais fácil, sem Terminal:** clique no botão acima, entre na sua conta da Cloudflare (e do GitHub) e escolha o nome do site. Ele cria uma cópia do Wolf Press no seu GitHub, o banco, o espaço de imagens e a publicação automática. Nos segredos, digite:

- **KEK:** uma frase longa e aleatória (32 caracteres ou mais); não precisa decorar.
- **CODIGO_INSTALACAO:** um código que você inventa e guarda até terminar a instalação.

Quando terminar, abra o endereço do site, vá para `/instalar`, digite o código e siga os cinco passos.

**Pelo Terminal (para quem prefere):**

1. Faça uma cópia do Wolf Press numa pasta só para o site: `git clone https://github.com/raulelgreco/wolf-press.git meu-site && cd meu-site && pnpm install`.
2. Entre na sua conta da Cloudflare: `npx wrangler login`.
3. Rode `pnpm instalar "Nome do site"` (com domínio próprio: `--dominio https://seusite.com.br`; para só ver os passos: `--simular`).
   Ele pede confirmação, cria o banco e o espaço de imagens, publica o site e grava os segredos, sem pedir senha.
4. No fim, ele mostra o endereço e um **código de instalação**. Abra `endereço/instalar`, digite o código e siga os cinco passos (nome do site, administrador, idiomas e cores).

## Hospedagem comum com Node.js (cPanel)

Além da Cloudflare, o Wolf Press roda em qualquer hospedagem com **Node.js 22.13 ou mais novo** (o banco é o SQLite embutido no Node).

1. Baixe o pacote `wolf-press-X.Y.Z-node.zip` da [página de versões](https://github.com/raulelgreco/wolf-press/releases) e descompacte na hospedagem (fica `servidor.js`, `versoes/` e o resto).
2. No cPanel, em **Setup Node.js App**: versão 22.13 ou mais nova, arquivo de partida **`servidor.js`**.
3. Variáveis de ambiente: `SITE_URL` (ex.: `https://seusite.com.br`) e, para os avisos por e-mail, `SMTP_HOST` e `SMTP_USER`.
4. Inicie o aplicativo. Na primeira partida ele cria a pasta `dados/` com o banco, as imagens, o `segredos.json` (permissão 600, com a chave que protege as chaves de IA) e o `CODIGO-DE-INSTALACAO.txt`. Senhas como `SMTP_PASS` vão no `segredos.json`, nunca no código.
5. Abra o endereço do site: ele leva ao assistente `/instalar`. Use o código do arquivo `CODIGO-DE-INSTALACAO.txt`.
6. **Atualizar:** no painel, Ferramentas → Atualizações → **Atualizar agora**. O sistema confere a assinatura, copia o banco em `dados/copias/`, instala a versão nova em `versoes/` e religa; se ela não ligar, volta sozinho para a anterior. Fora do cPanel, rode o `servidor.js` com um gerenciador que religa o processo (pm2 ou systemd).

Para testar no seu computador: `pnpm build && pnpm build:node && pnpm start` e abra `http://localhost:3000`.

## Versões (para quem mantém o Wolf Press)

Cada versão é publicada no GitHub com dois pacotes (Cloudflare e Node) e um `versao.json` **assinado**. O painel de cada site só instala versão cuja assinatura confere com uma das chaves de `worker/versoes.ts`.

- Uma vez só: `pnpm chave-assinatura` cria a chave (Ed25519), cifrada com a sua senha em `~/.wolf-press/chave-assinatura.json`, e põe a chave pública no código. Guarde o arquivo e a senha no seu gerenciador de senhas; nunca no repositório.
- A cada versão: `pnpm lancar 1.2.3` roda os testes, monta e assina os pacotes e, depois do seu "sim", marca a versão e publica no GitHub.
- Trocar a chave: lance uma versão (assinada pela chave antiga) que acrescenta a nova em `CHAVES_PUBLICAS`; numa versão seguinte, tire a antiga.
- Mudanças de banco são **só de acréscimo** (tabela ou coluna nova), nunca apagam dado.

## Temas

Em **Aparência → Temas** ficam os temas do site. Um tema troca só as **cores, as fontes e a imagem de fundo**; o logo, o ícone, o emblema e o mascote continuam os do site.

- **Três temas prontos**: Clássico, Moderno e Noturno, todos com contraste conferido para leitura.
- **Ver no site**: abre o site com o tema numa aba nova, só para quem está no painel. Os visitantes não veem nada.
- **Ativar** guarda o visual de antes como "Visual anterior" (os 3 últimos), para voltar com um clique.
- **Exportar** gera um `.zip` com `tema.json` e as imagens; **Enviar tema** aceita esse zip de volta.
- **Temas de blocos do WordPress**: envie o `.zip` do tema (ou só o `theme.json`). Vêm as cores da paleta, as fontes e a imagem de prévia, e aparece um relatório do que ficou de fora (modelos, partes, PHP).
- **Fontes do Google**: busque entre mais de 1.900 fontes em Personalizar. Ao escolher, os arquivos são copiados para o próprio site, e os visitantes nunca carregam nada do Google.

Formato do `tema.json`:

```json
{
  "formato": 1,
  "nome": "Meu tema",
  "autor": "Você",
  "versao": "1.0",
  "cores": { "papel": "#ffffff", "creme": "#eef1f5", "terra": "#3f4652", "terraEscura": "#111827",
             "mar": "#2563eb", "marEscuro": "#1d4ed8", "lima": "#5eead4", "limaClara": "#ccfbf1" },
  "fontes": { "titulos": "Space Grotesk", "texto": "Inter", "marca": "Space Grotesk" },
  "fundo": { "modo": "cobrir" }
}
```

O zip pode trazer também `previa.jpg` e `fundo.jpg` (ou `.png`, `.webp`, `.avif`). Um tema nunca traz código nem CSS.

## Caminho do projeto

- [x] Painel no estilo WordPress, em 4 idiomas
- [x] Aparência, rodapé, autores, idiomas e e-mail pelo painel
- [x] Marca do painel: Wolf Press ou a do próprio site
- [x] Categorias, subcategorias e seções do site (menu, nomes, ordem) editáveis no painel
- [x] **Páginas com tipo** (só a inicial é fixa): notícias, texto, publicações, trajetória, palestras, portfólio em grade ou mosaico, galeria, vitrine de produtos com WhatsApp, repositório de materiais para baixar e contato
- [x] **Menus como no WordPress**, com submenus, e endereços que mudam sem quebrar links antigos
- [x] Equipe, serviços, planos e preços, perguntas frequentes, depoimentos, eventos, cursos, linha do tempo, institucional e clientes
- [x] Vídeos (YouTube e Vimeo), podcast, links, vagas, cardápio, glossário, documentos, unidades, página de apresentação e formulário próprio
- [x] **Temas de aparência**: enviar, pré-visualizar e ativar, e importar cores e fontes de temas de blocos do WordPress; mais de 1.900 fontes do Google, copiadas para o próprio site
- [x] **Núcleo separado do conteúdo**: site novo nasce vazio, demonstração pelo painel e extensões para as peças próprias de cada site
- [x] Instalação em hospedagem com **Node.js** (como o "Setup Node.js App" do cPanel)
- [x] **Assistente de instalação** no navegador e botão "Implantar na Cloudflare"
- [x] **Versões e atualização pelo painel**, com pacotes assinados, cópia de segurança e volta automática
- [ ] **Conversor completo de temas do WordPress**: além de cores, fontes e imagens (já prontos), converter também modelos de página e partes
- [ ] Usuários com papéis, comentários, formulários, cópias de segurança e mais

## Como é feito

**Frente:** React Router e Tailwind CSS · **Servidor:** Hono · **Dados:** Cloudflare D1 (banco) e R2 (imagens), ou SQLite e uma pasta no Node.js · **Testes:** Vitest no próprio ambiente da Cloudflare e no Node.js.

```text
app/         painel e site (React)
worker/      servidor e API (Hono)
migrations/  mudanças do banco, em ordem
node/        o mesmo servidor rodando em Node.js (banco SQLite, imagens em pasta)
scripts/     instaladores, chave de assinatura e lançamento de versões
test/        testes da API, do SEO e das traduções
```

Comandos úteis: `pnpm test` (testes), `pnpm typecheck` (tipos), `pnpm dev` + `pnpm dev:api` (desenvolvimento com recarga).

## Contribuir

Ideias, avisos de erro e melhorias são bem-vindos: abra uma *issue* ou um *pull request*. Para mudanças no banco, crie uma migração nova em `migrations/` que só **acrescente** (tabelas e colunas), para que as atualizações nunca apaguem conteúdo de ninguém. Todo texto novo do painel precisa existir nos quatro idiomas (`app/admin/textos.ts`); o verificador de tipos avisa se faltar algum.

## Licença

O Wolf Press é software livre, distribuído sob a [GNU General Public License v3.0](LICENSE): você pode usar, estudar, modificar e distribuir; quem distribuir versões modificadas precisa manter o código aberto, sob a mesma licença.

---

<p align="center">
  <img src="public/wolf-press-192.webp" alt="" width="72"><br>
  Criado por <b>Raul Greco Júnior</b>
</p>
