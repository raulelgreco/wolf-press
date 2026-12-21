<p align="center">
  <img src="docs/imagens/faixa.webp" alt="Wolf Press — il sistema di gestione dei contenuti open source per siti editoriali" width="100%">
</p>

<p align="center">
  <a href="README.md">Português</a> · <a href="README.en.md">English</a> · <b>Italiano</b> · <a href="README.es.md">Español</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licenza GPL-3.0" src="https://img.shields.io/badge/licenza-GPL--3.0-c4d428?style=flat-square&labelColor=3b3327"></a>
  <img alt="Gira su Cloudflare" src="https://img.shields.io/badge/gira%20su-Cloudflare-418e8e?style=flat-square&labelColor=3b3327">
  <img alt="Anche su Node.js" src="https://img.shields.io/badge/anche%20su-Node.js-5a4e3c?style=flat-square&labelColor=3b3327">
</p>

<p align="center">
  <b>Scrivi in una lingua. Al resto pensa Wolf Press:</b><br>
  pubblica, traduce, ottimizza per Google e rende il sito veloce in tutto il mondo.
</p>

---

## Che cos'è

**Wolf Press** è un sistema per creare e gestire siti di contenuti (blog, riviste, portali, siti di docenti, ricercatori e studi professionali), con un pannello che ricorda quello di WordPress, ma leggero, sicuro e moderno.

- 🐺 **Pannello completo e familiare** — menu laterale, elenchi con filtri e azioni di gruppo, editor con riquadri laterali, aiuto in ogni schermata.
- 🌍 **Quattro lingue senza fatica** — scrivi in portoghese; l'intelligenza artificiale traduce in inglese, italiano e spagnolo, controllando che link e immagini restino uguali.
- 🔎 **Fatto per Google** — titolo, descrizione e immagine per pagina, punteggio SEO mentre scrivi, mappa del sito, dati strutturati e indirizzi propri per ogni lingua.
- 🎨 **A modo tuo** — colori, caratteri, logo, emblema, icona della scheda, mascotte e crediti del piè di pagina si cambiano dal pannello, con anteprima e avviso di contrasto.
- ⚡ **Veloce e sicuro** — il sito gira sulla rete di Cloudflare, con Content Security Policy, sessione sicura e punteggio 100 in accessibilità, buone pratiche e SEO.

## Per iniziare

Ci sono tre modi per avere un sito Wolf Press, tutti con la procedura guidata `/instalar` al primo accesso e aggiornamenti dal pannello con un clic:

- **Cloudflare, senza Terminale:** il pulsante [Deploy to Cloudflare](#un-sito-nuovo-su-cloudflare).
- **Cloudflare, dal Terminale:** `pnpm instalar "Nome del sito"` (stessa sezione).
- **Hosting comune con Node.js** (come cPanel): [vedi sotto](#hosting-comune-con-nodejs-cpanel).

Un sito nuovo nasce vuoto e neutro; per vedere il sistema in funzione, carica il contenuto dimostrativo dal pannello.

### Sul tuo computer (per provare o sviluppare)

Servono [Node.js](https://nodejs.org) 22.13 o più recente e [pnpm](https://pnpm.io).

```bash
git clone https://github.com/raulelgreco/wolf-press.git
cd wolf-press
pnpm install
echo "KEK=$(openssl rand -base64 32)" >> .dev.vars              # chiave principale che protegge le chiavi di IA
echo "CODIGO_INSTALACAO=$(openssl rand -hex 8)" >> .dev.vars    # codice chiesto dalla procedura guidata
pnpm db:migrate                                                # crea il database locale
pnpm preview                                                   # si apre su http://localhost:8787
```

Apri `http://localhost:8787`: ti porta alla procedura `/instalar`. Usa il codice che sta in `.dev.vars` (fuori da git) e crea l'amministratore.

### Traduzione automatica

Nel pannello, in **Impostazioni → IA e traduzione**, inserisci una chiave di IA (Anthropic, OpenAI, Gemini, Groq, NVIDIA o Z.ai). A ogni articolo salvato le traduzioni vengono rifatte in background; ciò che fallisce viene ritentato ogni 10 minuti.

### Contenuto dimostrativo

In un sito nuovo, apri **Strumenti → Contenuto dimostrativo** nel pannello. Un clic carica il sito "Wolf Press Demo": nove articoli con categorie, notizie, portfolio, negozio, domande frequenti, chi siamo e contatti, con menu e immagini proprie (create per il progetto, libere da usare). Entra solo in un sito **vuoto**, così non si mescola mai con i tuoi contenuti.

### Parti proprie di un sito (estensioni)

Ciò che appartiene a un solo sito (una mascotte disegnata, la grafica di una pagina, nomi propri per le sezioni) sta in `extensoes/<nome>/`, fuori dal nucleo. Un'estensione può portare disegni di pagina, pagine dei singoli elementi e una home propria; i tipi di pagina propri vanno in `extensoes/tipos.ts`. Gli aggiornamenti sostituiscono il nucleo e conservano la cartella `extensoes/`.

## Un sito nuovo su Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/raulelgreco/wolf-press)

**Il modo più facile, senza Terminale:** clicca il pulsante qui sopra, entra in Cloudflare (e GitHub) e scegli il nome del sito. Crea una copia di Wolf Press sul tuo GitHub, il database, lo spazio per le immagini e la pubblicazione automatica. Per i segreti, scrivi:

- **KEK:** una frase lunga e casuale (32 caratteri o più); non serve ricordarla.
- **CODIGO_INSTALACAO:** un codice che inventi e conservi fino alla fine dell'installazione.

Alla fine, apri l'indirizzo del sito, vai su `/instalar`, digita il codice e segui i cinque passi.

**Dal Terminale:**

1. Copia Wolf Press in una cartella solo per il sito: `git clone https://github.com/raulelgreco/wolf-press.git mio-sito && cd mio-sito && pnpm install`.
2. Entra in Cloudflare: `npx wrangler login`.
3. Esegui `pnpm instalar "Nome del sito"` (con dominio proprio: `--dominio https://tuosito.it`; per vedere solo i passi: `--simular`). Chiede conferma, crea database e spazio immagini, pubblica il sito e salva i segreti.
4. Alla fine mostra l'indirizzo e un **codice di installazione**. Apri `indirizzo/instalar`, digita il codice e segui i passi.

**Aggiornamenti su Cloudflare:** in **Strumenti → Aggiornamenti**, collega una volta la copia del sito su GitHub (con una chiave fine-grained limitata a quel repository, Contents: lettura e scrittura). Da lì in poi, **Aggiorna ora** scrive la nuova versione firmata nella copia, senza toccare i file propri del sito, e Cloudflare la pubblica. **Torna** annulla l'ultimo aggiornamento.

## Hosting comune con Node.js (cPanel)

Wolf Press gira anche su qualsiasi hosting con **Node.js 22.13 o più recente** (il database è lo SQLite integrato in Node).

1. Scarica `wolf-press-X.Y.Z-node.zip` dalla [pagina delle versioni](https://github.com/raulelgreco/wolf-press/releases) e scompattalo sul server (ottieni `servidor.js`, `versoes/` e il resto).
2. In cPanel, in **Setup Node.js App**: versione 22.13 o più recente, file di avvio **`servidor.js`**.
3. Variabili d'ambiente: `SITE_URL` (es. `https://tuosito.it`) e, per gli avvisi via e-mail, `SMTP_HOST` e `SMTP_USER`.
4. Avvia l'app. Al primo avvio crea la cartella `dados/` con database, immagini, `segredos.json` (permessi 600) e `CODIGO-DE-INSTALACAO.txt`.
5. Apri l'indirizzo del sito: ti porta alla procedura `/instalar`. Usa il codice di `CODIGO-DE-INSTALACAO.txt`.
6. **Aggiornare:** nel pannello, Strumenti → Aggiornamenti → **Aggiorna ora**. Il sistema verifica la firma, copia il database in `dados/copias/`, installa la nuova versione in `versoes/` e riparte; se non parte, torna da solo alla precedente.

## Temi

In **Aspetto → Temi**. Un tema cambia solo **colori, caratteri e immagine di sfondo**; non porta mai codice né CSS. Tre temi pronti, anteprima prima di attivare, ritorno con un clic all'aspetto precedente, esportazione/importazione in `.zip`, colori e caratteri importati dai temi a blocchi di WordPress e oltre 1.900 caratteri di Google copiati nel sito stesso (i visitatori non caricano mai nulla da Google).

## Percorso del progetto

- [x] Pannello in stile WordPress in 4 lingue; pagine con tipo, menu, temi, contenuto dimostrativo ed estensioni
- [x] Installazione su hosting Node.js, procedura guidata e pulsante Deploy to Cloudflare
- [x] Versioni firmate e aggiornamenti dal pannello, con backup e ritorno automatico
- [ ] Convertitore completo dei temi WordPress (modelli di pagina e parti)
- [ ] Ruoli utente, commenti, backup e altro

## Come è fatto

**Interfaccia:** React Router e Tailwind CSS · **Server:** Hono · **Dati:** Cloudflare D1 e R2, oppure SQLite e una cartella su Node.js · **Test:** Vitest nell'ambiente di Cloudflare e su Node.js.

## Contribuire

Idee, segnalazioni di errori e miglioramenti sono benvenuti: apri una issue o una pull request. Le modifiche al database devono solo **aggiungere** (tabelle e colonne), così gli aggiornamenti non cancellano mai i contenuti di nessuno. Ogni nuovo testo del pannello deve esistere nelle quattro lingue (`app/admin/textos.ts`).

## Licenza

Wolf Press è software libero sotto la [GNU General Public License v3.0](LICENSE).

---

<p align="center">
  <img src="public/wolf-press-192.webp" alt="" width="72"><br>
  Creato da <b>Raul Greco Júnior</b>
</p>
