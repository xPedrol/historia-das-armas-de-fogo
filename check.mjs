// Verifica a sintaxe do <script type="module"> do index.html. Uso: node check.mjs
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const m = html.match(/<script type="module">([\s\S]*)<\/script>/);
if (!m) { console.error('script module não encontrado'); process.exit(1); }
const out = join(tmpdir(), `site-check-${process.pid}.mjs`);
writeFileSync(out, m[1].replace(/^import .*$/mg, ''));
try { execFileSync(process.execPath, ['--check', out], { stdio: 'inherit' }); console.log('SINTAXE OK'); }
catch { process.exitCode = 1; }
finally { rmSync(out, { force: true }); }
if (/window\.__dbg/.test(html)) console.warn('aviso: objeto de depuração window.__dbg ainda presente');
