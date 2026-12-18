<p align="center">
  <img src="docs/imagens/faixa.webp" alt="Wolf Press — o sistema de gestão de conteúdo de código aberto para sites editoriais" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licença GPL-3.0" src="https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-c4d428?style=flat-square&labelColor=3b3327"></a>
  <img alt="Feito para Cloudflare" src="https://img.shields.io/badge/roda%20na-Cloudflare-418e8e?style=flat-square&labelColor=3b3327">
  <img alt="Node.js em breve" src="https://img.shields.io/badge/Node.js-em%20breve-5a4e3c?style=flat-square&labelColor=3b3327">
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

> **Fase atual: pré-lançamento.** O Wolf Press nasceu como o sistema de um site real e está sendo separado dele. Por isso, uma instalação nova ainda traz o conteúdo de demonstração desse primeiro site, e a instalação ainda é feita por comandos. O instalador com assistente está a caminho (veja o [caminho do projeto](#caminho-do-projeto)).

Você precisa de [Node.js](https://nodejs.org) 22 ou mais novo, do [pnpm](https://pnpm.io) e de uma conta gratuita na [Cloudflare](https://dash.cloudflare.com/sign-up).

### No seu computador

```bash
git clone https://github.com/raulgreco/wolf-press.git
cd wolf-press
pnpm install
pnpm senha                                             # cria a senha do painel (fica em .dev.vars, fora do git)
echo "KEK=$(openssl rand -base64 32)" >> .dev.vars      # chave mestra que protege as chaves de IA
pnpm db:migrate                                        # cria o banco local
pnpm preview                                           # abre em http://localhost:8787
```

Entre em `http://localhost:8787/admin` com o e-mail de `ADMIN_EMAIL` (no `wrangler.jsonc`) e a senha criada acima.

### Na internet (Cloudflare)

```bash
pnpm wrangler d1 create wolf-press                     # copie o database_id para o wrangler.jsonc
pnpm wrangler r2 bucket create wolf-press-media
pnpm wrangler d1 migrations apply DB --remote
pnpm wrangler secret put ADMIN_PASSWORD_HASH           # cole o resultado de "pnpm senha"
openssl rand -base64 32 | pnpm wrangler secret put KEK # guarde uma cópia desta chave
pnpm deploy
```

Antes, troque no `wrangler.jsonc` o `ADMIN_EMAIL`, o `SITE_URL` e, se quiser avisos do formulário por e-mail, o `SMTP_HOST` e o `SMTP_USER` (a senha vai no segredo `SMTP_PASS`).

### Tradução automática

No painel, em **Configurações → IA e tradução**, cadastre uma chave de IA (Anthropic, OpenAI, Gemini, Groq, NVIDIA ou Z.ai). A cada matéria salva, as traduções são refeitas em segundo plano; o que falhar é tentado de novo a cada 10 minutos.

## Caminho do projeto

- [x] Painel no estilo WordPress, em 4 idiomas
- [x] Aparência, rodapé, autores, idiomas e e-mail pelo painel
- [x] Marca do painel: Wolf Press ou a do próprio site
- [x] Categorias, subcategorias e seções do site (menu, nomes, ordem) editáveis no painel
- [x] **Páginas com tipo** (só a inicial é fixa): notícias, texto, publicações, trajetória, palestras, portfólio em grade ou mosaico, galeria, vitrine de produtos com WhatsApp, repositório de materiais para baixar e contato
- [x] **Menus como no WordPress**, com submenus, e endereços que mudam sem quebrar links antigos
- [x] Equipe, serviços, planos e preços, perguntas frequentes, depoimentos, eventos, cursos, linha do tempo, institucional e clientes
- [x] Vídeos (YouTube e Vimeo), podcast, links, vagas, cardápio, glossário, documentos, unidades, página de apresentação e formulário próprio
- [ ] **Temas de aparência**: enviar, pré-visualizar e ativar, e importar cores e fontes de temas de blocos do WordPress
- [ ] Núcleo separado do conteúdo de demonstração
- [ ] Instalação em hospedagem com **Node.js** (como o "Setup Node.js App" do cPanel)
- [ ] **Assistente de instalação** no navegador e botão "Implantar na Cloudflare"
- [ ] **Versões e atualização pelo painel**, com pacotes assinados, cópia de segurança e volta automática
- [ ] **Conversor de temas do WordPress**: envie o zip e receba um tema do Wolf Press, com relatório do que não deu para converter
- [ ] Usuários com papéis, comentários, formulários, cópias de segurança e mais

## Como é feito

**Frente:** React Router e Tailwind CSS · **Servidor:** Hono · **Dados:** Cloudflare D1 (banco) e R2 (imagens) · **Testes:** Vitest no próprio ambiente da Cloudflare.

```text
app/         painel e site (React)
worker/      servidor e API (Hono)
migrations/  mudanças do banco, em ordem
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
