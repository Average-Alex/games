// Wheelie City: collect everything people say in the game (every string inside a say(...) or a *_LINES / CURSES / MEGA_ list).
//   node tools/voice_lines.mjs > lines.json      then tools/build_voices.py records them
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const D = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'wheelie-city'), out = new Set(), strs = (t) => { for (const m of t.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) { const s = (m[1] ?? m[2]).replace(/\\(.)/g, '$1'); if (s.length > 2 && /[A-Z@#]/.test(s[0]) || /[!?.]$/.test(s)) out.add(s); } };
for (const f of fs.readdirSync(D)) if (f.endsWith('.js') && f !== 'voice.js') {
  const s = fs.readFileSync(path.join(D, f), 'utf8');
  for (const m of s.matchAll(/const (?:[A-Z_]*LINES|CURSES\w*|MEGA_\w+|PED_(?:CURSES|DODGE|HURT|SCREAM)) = ([[{][\s\S]*?[\]}]);/g)) strs(m[1]);
  for (const m of s.matchAll(/\bsay\(/g)) { let i = m.index + 4, d = 1, q = ''; const a = i; for (; d && i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = ''; } else if (c === "'" || c === '"') q = c; else if (c === '(') d++; else if (c === ')') d--; } strs(s.slice(a, i).replace(/ixWorker\('\w+'\)/g, '')); }
}
console.log(JSON.stringify([...out].sort()));
