import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
await p.goto('file:///workspace/access_review/video/poster.html'); await new Promise(r => setTimeout(r, 800));
await p.screenshot({ path: '/workspace/access_review/video/plumbline_demo_poster.png' }); await b.close();
