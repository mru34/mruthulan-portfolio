// writes the PDF: node design/resume/make.mjs (from the repo folder)
import puppeteer from 'puppeteer-core'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--allow-file-access-from-files'] }), p = await b.newPage();
await p.goto(pathToFileURL(path.resolve('design/resume/resume.html')).href); await p.evaluate(() => document.fonts.ready);
console.log(await p.evaluate(() => { const e = document.body, last = e.lastElementChild.getBoundingClientRect().bottom, mm = 96 / 25.4; return `words end at ${(last / mm).toFixed(0)} of 297 mm; font ${document.fonts.check('12px "Instrument Sans"')}`; }));
await p.pdf({ path: 'design/resume/latest.pdf', preferCSSPageSize: true, printBackground: true, tagged: true }); await b.close();
