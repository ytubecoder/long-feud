import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicRoot = path.join(root, 'public');
const destination = path.resolve(process.argv[2] || path.join(root, 'exports', 'long-feud-demo.html'));
const assetTypes = new Map([
  ['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'], ['.svg', 'image/svg+xml'], ['.avif', 'image/avif'],
  ['.wav', 'audio/wav'],
]);
const embeddedAssets = new Map();
async function embedAsset(url) {
  if (url.startsWith('data:')) return url;
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) {
    throw new Error(`Standalone assets must be local: ${url}`);
  }
  const filename = path.resolve(publicRoot, decodeURIComponent(url.split(/[?#]/)[0]));
  if (!filename.startsWith(publicRoot + path.sep)) throw new Error(`Asset is outside public/: ${url}`);
  const type = assetTypes.get(path.extname(filename).toLowerCase());
  if (!type) throw new Error(`Unsupported standalone asset: ${url}`);
  if (!embeddedAssets.has(filename)) {
    embeddedAssets.set(filename, readFile(filename).then(data => `data:${type};base64,${data.toString('base64')}`));
  }
  return embeddedAssets.get(filename);
}
async function replaceAsync(source, pattern, replace) {
  const matches = [...source.matchAll(pattern)];
  const replacements = await Promise.all(matches.map(replace));
  let result = '', cursor = 0;
  matches.forEach((match, index) => {
    result += source.slice(cursor, match.index) + replacements[index];
    cursor = match.index + match[0].length;
  });
  return result + source.slice(cursor);
}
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
  plugins: [{
    name: 'embed-local-audio',
    setup(builder) {
      builder.onLoad({filter: /[\\/]audio\.js$/}, async ({path: filename}) => {
        const source = await readFile(filename, 'utf8');
        const contents = await replaceAsync(source, /(['"])(\.\/audio\/(?:v1|equipment-v1)\/[^'"]+\.wav)\1/g, async match => JSON.stringify(await embedAsset(match[2])));
        return {contents, loader: 'js', resolveDir: path.dirname(filename)};
      });
    },
  }],
});
let html = await readFile(path.join(publicRoot, 'index.html'), 'utf8');
let css = await readFile(path.join(publicRoot, 'styles.css'), 'utf8');
const licence = await readFile(path.join(root, 'public/vendor/THREE-LICENSE.txt'), 'utf8');
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// The export contains the game and its artwork; separate site pages stay in public/.
html = html.replace(/<nav\b(?=[^>]*\bdata-site-nav\b)[^>]*>[\s\S]*?<\/nav>/gi, '');
html = html.replace(/<a\b(?=[^>]*\bdata-site-link\b)[^>]*>[\s\S]*?<\/a>/gi, '');
html = html.replace(/<a class="concept-link"[^>]*>[\s\S]*?<\/a>\s*/, '');
// Removing a site-only link may leave an indented empty line in the HTML shell.
html = html.replace(/^[\t ]+$/gm, '');
html = await replaceAsync(html, /<img\b[^>]*\bsrc=(["'])([^"']+)\1[^>]*>/gi, async match => {
  const data = await embedAsset(match[2]);
  return match[0].replace(`src=${match[1]}${match[2]}${match[1]}`, `src=${match[1]}${data}${match[1]}`);
});
css = await replaceAsync(css, /url\(\s*(["']?)([^"')]+)\1\s*\)/gi, async match => {
  const url = match[2].trim();
  return url.startsWith('#') ? match[0] : `url("${await embedAsset(url)}")`;
});
html = html.replace(/<link\s+rel="stylesheet"\s+href="\.\/styles\.css"\s*\/?\s*>/, () => '<style>' + css + '</style>');
html = html.replace(/<script\s+type="module"\s+src="\.\/main\.js"><\/script>/, () => '<script>' + script + '</script>');
html = html.replace('</head>', () => '<!-- Three.js licence\n' + licence + '\n-->\n</head>');
if (html.includes('src="./main.js"') || html.includes('href="./styles.css"')) {
  throw new Error('Export failed: local module or style reference remains.');
}
await mkdir(path.dirname(destination), { recursive: true });
await writeFile(destination, html);
console.log(destination);
