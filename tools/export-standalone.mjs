import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const destination = path.resolve(process.argv[2] || path.join(root, 'exports', 'long-feud-demo.html'));
const result = await build({
  absWorkingDir: root,
  entryPoints: ['public/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: ['es2022'],
  minify: true,
  legalComments: 'inline',
});
let html = await readFile(path.join(root, 'public/index.html'), 'utf8');
const css = await readFile(path.join(root, 'public/styles.css'), 'utf8');
const licence = await readFile(path.join(root, 'public/vendor/THREE-LICENSE.txt'), 'utf8');
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// The separate concept page is available in the hosted project, not in one exported file.
html = html.replace(/<a class="concept-link"[^>]*>[\s\S]*?<\/a>\s*/, '');
html = html.replace(/<link\s+rel="stylesheet"\s+href="\.\/styles\.css"\s*\/?\s*>/, () => '<style>' + css + '</style>');
html = html.replace(/<script\s+type="module"\s+src="\.\/main\.js"><\/script>/, () => '<script>' + script + '</script>');
html = html.replace('</head>', () => '<!-- Three.js licence\n' + licence + '\n-->\n</head>');
if (html.includes('src="./main.js"') || html.includes('href="./styles.css"')) {
  throw new Error('Export failed: local module or style reference remains.');
}
await mkdir(path.dirname(destination), { recursive: true });
await writeFile(destination, html);
console.log(destination);
