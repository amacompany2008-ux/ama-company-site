import pw from "file:///opt/npm-tools/node_modules/playwright/index.js";
const { chromium } = pw; const B = "http://localhost:8788"; const out = (...a) => console.log(...a);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", (e) => out("PAGEERR", e.message));
await p.goto(B + "/admin/"); await p.waitForSelector(".row");
await p.click('[data-tab="cats"]'); out("cats", await p.$$eval(".catrow", a => a.length));
await p.click("#newCat");
await p.click("#save"); await p.waitForTimeout(300); out("toast noname:", await p.$eval("#toast", e => e.textContent));
await p.fill('[data-cn="3"]', "ديكورات جدران"); await p.click('.catrow[data-ci="3"] [data-cc="amber"]');
await p.setInputFiles('[data-cup="3"]', "test.jpg"); await p.waitForTimeout(1200);
await p.screenshot({ path: "c-list.png", fullPage: true });
// add product in new cat
await p.click('[data-tab="products"]'); await p.click("#new"); await p.fill("#e-name", "لوح ديكور تجربة"); await p.selectOption("#e-cat", { label: "ديكورات جدران" });
await p.setInputFiles('[data-up="imgs"]', "test.jpg"); await p.waitForSelector('[data-list="imgs"] .im img'); await p.fill("#e-price","٨٠"); await p.click("#edDone");
out("err", await p.$eval("#edErr", e => e.textContent));
await p.click("#save"); await p.waitForTimeout(800); out("toast", await p.$eval("#toast", e => e.textContent));
// try deleting stone (has products)
await p.click('[data-tab="cats"]'); await p.click('.catrow[data-ci="2"] [data-ca="del"]'); out("del toast", await p.$eval("#toast", e => e.textContent));
const cat = await (await fetch(B + "/api/catalog")).json(); out(cat.cats.map(c => c.name + ":" + c.c + ":" + c.img));
const q = await b.newPage({ viewport: { width: 1280, height: 900 } }); q.on("pageerror", (e) => out("SITEERR", e.message));
await q.goto(B + "/"); await q.waitForSelector("#catGrid .bcat"); out("tiles", await q.$$eval("#catGrid .bcat", a => a.map(e => e.innerText.replace(/\n/g," "))));
await q.$eval("#catGrid", e => e.scrollIntoView()); await q.screenshot({ path: "c-site.png" });
await q.click('#catGrid .bcat[data-cat="' + cat.cats[3].id + '"]'); await q.waitForTimeout(500); out("filtered", await q.$$eval("#list .card-p h3", a => a.map(e => e.textContent)));
const m = await b.newPage({ viewport: { width: 390, height: 844 } }); await m.goto(B + "/"); await m.waitForSelector("#catGrid .bcat"); await m.$eval("#catGrid", e => e.scrollIntoView()); await m.screenshot({ path: "c-mob.png" });
await b.close();
