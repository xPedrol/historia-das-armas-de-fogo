// Junta src/ em um único index.html (CSS e JS inline). Uso: node build.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

/* ===== configure aqui ===== */
const SITE = {
  lang: 'pt-BR',
  title: 'Fogo — a história das armas de fogo',
  description: 'Setecentos anos de armas de fogo contados por uma pergunta: como acender a pólvora na hora certa? Uma prancha de museu interativa.',
  themeColor: '#EFE6D2',
  // par de fontes do Google Fonts (títulos + texto)
  fonts: 'https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;1,400&family=IM+Fell+English:ital@0;1&display=swap',
  favicon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='4' fill='#EFE6D2'/><path d='M16 4l2.6 7.4L26 9l-4.6 6.4L28 20l-7.8.4L20 28l-4-6.6L12 28l-.2-7.6L4 20l6.6-4.6L6 9l7.4 2.4z' fill='#A8321F'/></svg>`,
  three: '0.170.0', gsap: '3.12.5', lenis: '1.1.18',
};
/* ========================== */

const src = f => new URL(`./src/${f}`, import.meta.url);
const read = f => readFileSync(src(f), 'utf8');
const app = read('app.js');
const imports = app.split('\n').filter(l => l.startsWith('import ')).join('\n');
const appBody = app.split('\n').filter(l => !l.startsWith('import ')).join('\n');
const audio = existsSync(src('audio.js')) ? read('audio.js') : 'const TRACKS = []; async function synthTrack(){ return null; }';
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const html = `<!DOCTYPE html>
<html lang="${SITE.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(SITE.title)}</title>
<meta name="description" content="${esc(SITE.description)}">
<meta name="theme-color" content="${SITE.themeColor}">
<meta property="og:title" content="${esc(SITE.title)}">
<meta property="og:description" content="${esc(SITE.description)}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(SITE.favicon)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${SITE.fonts}" rel="stylesheet">
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@${SITE.three}/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@${SITE.three}/examples/jsm/"
} }
</script>
<script src="https://cdn.jsdelivr.net/npm/gsap@${SITE.gsap}/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@${SITE.gsap}/dist/ScrollTrigger.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/lenis@${SITE.lenis}/dist/lenis.min.js"></script>
<style>
${read('style.css')}
</style>
</head>
<body>
${read('body.html')}
<script type="module">
${imports}

${audio}

${appBody}
</script>
</body>
</html>
`;
writeFileSync(new URL('./index.html', import.meta.url), html);
console.log(`index.html: ${(html.length / 1024).toFixed(1)} KB`);
