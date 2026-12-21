<p align="center">
  <img src="docs/imagens/faixa.webp" alt="Wolf Press — el sistema de gestión de contenidos de código abierto para sitios editoriales" width="100%">
</p>

<p align="center">
  <a href="README.md">Português</a> · <a href="README.en.md">English</a> · <a href="README.it.md">Italiano</a> · <b>Español</b>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licencia GPL-3.0" src="https://img.shields.io/badge/licencia-GPL--3.0-c4d428?style=flat-square&labelColor=3b3327"></a>
  <img alt="Funciona en Cloudflare" src="https://img.shields.io/badge/funciona%20en-Cloudflare-418e8e?style=flat-square&labelColor=3b3327">
  <img alt="También en Node.js" src="https://img.shields.io/badge/tambi%C3%A9n%20en-Node.js-5a4e3c?style=flat-square&labelColor=3b3327">
</p>

<p align="center">
  <b>Escribe en un idioma. Wolf Press se encarga del resto:</b><br>
  publica, traduce, optimiza para Google y deja el sitio rápido en todo el mundo.
</p>

---

## Qué es

**Wolf Press** es un sistema para crear y cuidar sitios de contenido (blogs, revistas, portales, sitios de profesores, investigadores y despachos), con un panel que recuerda al de WordPress, pero ligero, seguro y moderno.

- 🐺 **Panel completo y familiar** — menú lateral, listas con filtros y acciones en lote, editor con cajas laterales, ayuda en cada pantalla.
- 🌍 **Cuatro idiomas sin esfuerzo** — escribes en portugués; la inteligencia artificial traduce al inglés, italiano y español, comprobando que enlaces e imágenes sigan iguales.
- 🔎 **Hecho para Google** — título, descripción e imagen por página, nota de SEO mientras escribes, mapa del sitio, datos estructurados y direcciones propias para cada idioma.
- 🎨 **A tu manera** — colores, fuentes, logotipo, emblema, icono de la pestaña, mascota y crédito del pie cambian desde el panel, con vista previa y aviso de contraste.
- ⚡ **Rápido y seguro** — el sitio funciona en la red de Cloudflare, con Content Security Policy, sesión segura y nota 100 en accesibilidad, buenas prácticas y SEO.

## Para empezar

Hay tres formas de tener un sitio Wolf Press, todas con el asistente `/instalar` en el primer acceso y actualizaciones desde el panel con un clic:

- **Cloudflare, sin Terminal:** el botón [Deploy to Cloudflare](#un-sitio-nuevo-en-cloudflare).
- **Cloudflare, desde el Terminal:** `pnpm instalar "Nombre del sitio"` (misma sección).
- **Alojamiento común con Node.js** (como cPanel): [ver abajo](#alojamiento-común-con-nodejs-cpanel).

Un sitio nuevo nace vacío y neutro; para ver el sistema funcionando, carga el contenido de demostración desde el panel.

### En tu ordenador (para probar o desarrollar)

Necesitas [Node.js](https://nodejs.org) 22.13 o más nuevo y [pnpm](https://pnpm.io).

```bash
git clone https://github.com/raulelgreco/wolf-press.git
cd wolf-press
pnpm install
echo "KEK=$(openssl rand -base64 32)" >> .dev.vars              # clave maestra que protege las claves de IA
echo "CODIGO_INSTALACAO=$(openssl rand -hex 8)" >> .dev.vars    # código que pide el asistente
pnpm db:migrate                                                # crea la base de datos local
pnpm preview                                                   # se abre en http://localhost:8787
```

Abre `http://localhost:8787`: te lleva al asistente `/instalar`. Usa el código que está en `.dev.vars` (fuera de git) y crea el administrador.

### Traducción automática

En el panel, en **Ajustes → IA y traducción**, registra una clave de IA (Anthropic, OpenAI, Gemini, Groq, NVIDIA o Z.ai). Cada vez que se guarda una entrada, las traducciones se rehacen en segundo plano; lo que falla se reintenta cada 10 minutos.

### Contenido de demostración

En un sitio nuevo, abre **Herramientas → Demostración** en el panel. Un clic carga el sitio "Wolf Press Demo": nueve entradas con categorías, noticias, portafolio, tienda, preguntas frecuentes, sobre mí y contacto, con menús e imágenes propias (hechas para el proyecto, libres de usar). Solo entra en un sitio **vacío**, para no mezclarse nunca con tu contenido.

### Piezas propias de un sitio (extensiones)

Lo que es de un solo sitio (una mascota dibujada, el arte de una página, nombres propios para las secciones) va en `extensoes/<nombre>/`, fuera del núcleo. Una extensión puede traer diseños de página, páginas de cada elemento y una portada propia; los tipos de página propios van en `extensoes/tipos.ts`. Las actualizaciones cambian el núcleo y conservan la carpeta `extensoes/`.

## Un sitio nuevo en Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/raulelgreco/wolf-press)

**La forma más fácil, sin Terminal:** haz clic en el botón de arriba, entra en Cloudflare (y GitHub) y elige el nombre del sitio. Crea una copia de Wolf Press en tu GitHub, la base de datos, el espacio de imágenes y la publicación automática. En los secretos, escribe:

- **KEK:** una frase larga y aleatoria (32 caracteres o más); no hace falta recordarla.
- **CODIGO_INSTALACAO:** un código que inventas y guardas hasta terminar la instalación.

Al terminar, abre la dirección del sitio, ve a `/instalar`, escribe el código y sigue los cinco pasos.

**Desde el Terminal:**

1. Copia Wolf Press en una carpeta solo para el sitio: `git clone https://github.com/raulelgreco/wolf-press.git mi-sitio && cd mi-sitio && pnpm install`.
2. Entra en Cloudflare: `npx wrangler login`.
3. Ejecuta `pnpm instalar "Nombre del sitio"` (con dominio propio: `--dominio https://tusitio.com`; para ver solo los pasos: `--simular`). Pide confirmación, crea la base de datos y el espacio de imágenes, publica el sitio y guarda los secretos.
4. Al final muestra la dirección y un **código de instalación**. Abre `dirección/instalar`, escribe el código y sigue los pasos.

**Actualizaciones en Cloudflare:** en **Herramientas → Actualizaciones**, conecta una vez la copia del sitio en GitHub (con una clave fine-grained limitada a ese repositorio, Contents: lectura y escritura). Desde entonces, **Actualizar ahora** escribe la nueva versión firmada en la copia, sin tocar los archivos propios del sitio, y Cloudflare la publica. **Volver** deshace la última actualización.

## Alojamiento común con Node.js (cPanel)

Wolf Press también funciona en cualquier alojamiento con **Node.js 22.13 o más nuevo** (la base de datos es el SQLite incluido en Node).

1. Descarga `wolf-press-X.Y.Z-node.zip` de la [página de versiones](https://github.com/raulelgreco/wolf-press/releases) y descomprímelo en el servidor (quedan `servidor.js`, `versoes/` y el resto).
2. En cPanel, en **Setup Node.js App**: versión 22.13 o más nueva, archivo de inicio **`servidor.js`**.
3. Variables de entorno: `SITE_URL` (p. ej. `https://tusitio.com`) y, para los avisos por correo, `SMTP_HOST` y `SMTP_USER`.
4. Inicia la aplicación. En el primer inicio crea la carpeta `dados/` con la base de datos, las imágenes, `segredos.json` (permisos 600) y `CODIGO-DE-INSTALACAO.txt`.
5. Abre la dirección del sitio: te lleva al asistente `/instalar`. Usa el código de `CODIGO-DE-INSTALACAO.txt`.
6. **Actualizar:** en el panel, Herramientas → Actualizaciones → **Actualizar ahora**. El sistema verifica la firma, copia la base de datos en `dados/copias/`, instala la nueva versión en `versoes/` y reinicia; si no arranca, vuelve sola a la anterior.

## Temas

En **Apariencia → Temas**. Un tema cambia solo **colores, fuentes e imagen de fondo**; nunca trae código ni CSS. Tres temas listos, vista previa antes de activar, vuelta con un clic al aspecto anterior, exportar/importar en `.zip`, colores y fuentes importados de temas de bloques de WordPress y más de 1.900 fuentes de Google copiadas al propio sitio (los visitantes nunca cargan nada de Google).

## Hoja de ruta

- [x] Panel al estilo WordPress en 4 idiomas; páginas con tipo, menús, temas, contenido de demostración y extensiones
- [x] Instalación en alojamiento Node.js, asistente de instalación y botón Deploy to Cloudflare
- [x] Versiones firmadas y actualizaciones desde el panel, con copia de seguridad y vuelta automática
- [ ] Conversor completo de temas de WordPress (plantillas de página y partes)
- [ ] Roles de usuario, comentarios, copias de seguridad y más

## Cómo está hecho

**Interfaz:** React Router y Tailwind CSS · **Servidor:** Hono · **Datos:** Cloudflare D1 y R2, o SQLite y una carpeta en Node.js · **Pruebas:** Vitest en el entorno de Cloudflare y en Node.js.

## Contribuir

Ideas, avisos de errores y mejoras son bienvenidos: abre una issue o una pull request. Los cambios en la base de datos solo deben **añadir** (tablas y columnas), para que las actualizaciones nunca borren el contenido de nadie. Todo texto nuevo del panel debe existir en los cuatro idiomas (`app/admin/textos.ts`).

## Licencia

Wolf Press es software libre bajo la [GNU General Public License v3.0](LICENSE).

---

<p align="center">
  <img src="public/wolf-press-192.webp" alt="" width="72"><br>
  Creado por <b>Raul Greco Júnior</b>
</p>
