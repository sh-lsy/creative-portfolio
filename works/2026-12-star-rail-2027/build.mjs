// 零冗余二进制重编脚本：直接从当前 v3/index.html 复用内嵌的 3D 模型(GLB)、思源宋体与默认电影原声，
// 将你在 src/ 下修改后的代码重新打包为可离线双击打开的单个 v3/index.html！
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, 'src');
const outPath = path.join(__dirname, 'v3', 'index.html');

if (!fs.existsSync(outPath)) {
  throw new Error('找不到基准成品 v3/index.html，请确认仓库文件完整');
}
const existing = fs.readFileSync(outPath, 'utf8');

function extractBetween(re, label) {
  const m = existing.match(re);
  if (!m) throw new Error('未能从现有 v3/index.html 提取 ' + label);
  return m[1];
}

const assetsB64 = extractBetween(/<script id="gift-assets" type="application\/octet-stream">([\s\S]*?)<\/script>/, '3D 模型资产');
const bgmMatch = existing.match(/<script id="gift-default-bgm" type="text\/plain">([\s\S]*?)<\/script>/);
const bgmData = bgmMatch ? bgmMatch[1].trim() : '';
const fontMatch = existing.match(/(@font-face\{[\s\S]*?font-family:"V5Didone"[\s\S]*?\})/);
const fontCss = fontMatch ? fontMatch[1] : '';

const res = await build({
  entryPoints: [path.join(srcDir, 'core/main.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['es2019'],
  write: false,
  legalComments: 'none',
  logLevel: 'warning'
});

let core = res.outputFiles[0].text;
if (core.includes('<!--')) throw new Error('core bundle contains "<!--"');
core = core.replace(/<\/script/gi, '<\\/script');

let editor = fs.readFileSync(path.join(srcDir, 'editor.js'), 'utf8');
if (editor.includes('<!--')) throw new Error('editor script contains "<!--"');
editor = editor.replace(/<\/script/gi, '<\\/script');

let html = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');
const put = (tag, val) => {
  if (!html.includes(tag)) throw new Error('placeholder missing: ' + tag);
  html = html.replace(tag, () => val);
};

put('/*__CORE_BUNDLE__*/', core);
put('/*__EDITOR_SCRIPT__*/', editor);
put('/*__ASSETS_B64__*/', assetsB64);
put('/*__GIFT_DATA__*/', '');
if (html.includes('/*__FONT_CSS__*/')) html = html.replace('/*__FONT_CSS__*/', () => fontCss);
if (html.includes('/*__DEFAULT_BGM_DATA__*/')) html = html.replace('/*__DEFAULT_BGM_DATA__*/', () => bgmData);

fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${(fs.statSync(outPath).size / 1048576).toFixed(2)} MB)`);
