// Wheelie City: draws tools/ads.html to a picture.   node tools/ads.mjs <folder with puppeteer-core in its node_modules> <out.png>   (then save it as wheelie-city/assets/street/ads.webp)
import { pathToFileURL } from 'url'; import path from 'path'; import { createRequire } from 'module';
const M = await import(pathToFileURL(createRequire(path.join(path.resolve(process.argv[2]), "x.js")).resolve("puppeteer-core")).href), P = M.default || M;
const b = await P.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, defaultViewport: { width: 2048, height: 2048 } }), p = await b.newPage();
await p.goto(pathToFileURL(path.join(import.meta.dirname, 'ads.html')).href); await p.screenshot({ path: process.argv[3] }); await b.close();
