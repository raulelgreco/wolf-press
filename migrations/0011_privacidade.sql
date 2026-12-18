-- Página de Privacidade (LGPD). A tabela pages só aceitava site/sobre/contato: refeita com a chave nova.
CREATE TABLE pages_nova (
  key TEXT PRIMARY KEY CHECK (key IN ('site', 'sobre', 'contato', 'privacidade')),
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO pages_nova (key, data, updated_at) SELECT key, data, updated_at FROM pages;
DROP TABLE pages;
ALTER TABLE pages_nova RENAME TO pages;

INSERT INTO pages (key, data, updated_at) VALUES ('privacidade', json_object(
  'title', 'Privacidade',
  'body', 'Este site respeita a sua privacidade e segue a Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018). Aqui está, de forma simples, o que acontece com os seus dados.

## O que este site não faz

- Não usa cookies para quem visita.
- Não usa ferramentas de rastreamento, estatísticas de terceiros ou anúncios.
- Não vende nem compartilha os seus dados com ninguém.

## Formulário de contato

Quando você escreve pelo formulário, o site guarda o seu **nome**, o seu **e-mail** e a sua **mensagem**. Eles são usados só para ler e responder a sua mensagem. Ficam guardados até serem apagados, e você pode pedir a exclusão a qualquer momento.

## Segurança

Para impedir abusos (como tentativas repetidas de senha ou envio em massa de mensagens), o endereço de internet (IP) de quem envia o formulário ou tenta entrar no painel fica guardado por **até 1 dia** e depois é apagado sozinho.

## Idioma

O site pode abrir no idioma do seu país. Para isso, usa o país informado pela rede que entrega o site, sem guardar essa informação. Se você escolher um idioma, a escolha fica salva só no seu navegador.

## Onde o site funciona

O site funciona na Cloudflare, que entrega as páginas e protege contra ataques. Os dados do formulário ficam guardados no banco de dados do site, na mesma Cloudflare.

## Seus direitos

Você pode pedir para saber quais dados seus estão guardados, corrigir ou apagar esses dados. Basta escrever pelo formulário de contato.',
  'seo', json_object('title', '', 'description', 'Como este site trata os seus dados: sem cookies de rastreamento, sem anúncios e com os dados do formulário usados só para responder a você.', 'image', NULL, 'keyword', '', 'noindex', json('false'))
), '2026-12-02T00:00:00.000Z');
