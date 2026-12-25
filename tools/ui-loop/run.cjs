const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { loadImage, createCanvas } = require('@napi-rs/canvas');
const pixelmatch = require('./vendor/pixelmatch.mjs').default;

const root = fs.realpathSync(path.resolve(__dirname, '../../dist'));
const origin = 'http://127.0.0.1:8765';
const repeat = Number(process.argv[2] ?? 3);
const localEditor = process.argv.includes('--local-editor');
const baseline = process.argv[3] === '--local-editor' ? undefined : process.argv[3];
assert(Number.isInteger(repeat) && repeat >= 2 && repeat <= 20, '반복 횟수 2~20');
const out = path.resolve(__dirname, '../../local/ui-loop', new Date().toISOString().replaceAll(':','-'));
fs.mkdirSync(out, { recursive: true });
console.log(out);

// Local server access is opt-in and read-only.
async function serve(route) {
  const url = new URL(route.request().url());
  if (url.origin === 'https://fonts.googleapis.com' && url.pathname === '/css2' && route.request().resourceType() === 'stylesheet')
    return route.fulfill({contentType:'text/css',body:'/* offline system fonts */'});
  if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
  if (localEditor) return route.continue();
  let file;
  try {
    file = fs.realpathSync(path.join(root, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
    if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) return route.abort();
  } catch { return route.fulfill({ status: 404, body: '' }); }
  return route.fulfill({ path: file });
}

async function exercise(page) {
  page.setDefaultTimeout(8000);
  await page.goto(origin);
  const canvas = page.locator('#newProject'), scene = page.locator('#startFigure');
  await canvas.waitFor();
  await scene.waitFor();
  const a = await canvas.boundingBox(), b = await scene.boundingBox();
  assert(a.y + a.height <= b.y, '시작 버튼 순서 또는 겹침');
  await scene.click();
  const dialog = page.locator('#startBackground');
  await dialog.waitFor();
  const cards = dialog.locator('.start-grid button');
  assert.deepEqual(await cards.locator('span').allTextContents(), ['회사','고등학교 교실','카페','호텔방','서담빌라 · 201호와 공동현관','서울 2호선 · 시청역 객실','해온누리 종합병원','SU 편의점','서담역 R15 · 사거리와 상점가']);
  await cards.evaluateAll(async buttons => {
    await Promise.all(buttons.map(button => button.querySelector('img').decode()));
    await document.fonts.ready;
  });
  for (const card of await cards.all()) {
    await card.click({trial:true});
    const r = await card.boundingBox(), v = page.viewportSize();
    assert(r.x >= 0 && r.y >= 0 && r.x+r.width <= v.width && r.y+r.height <= v.height, '카드 잘림');
  }
  await page.mouse.move(1,1);
  const shot = await dialog.screenshot({animations:'disabled'});
  await dialog.getByRole('button',{name:'닫기'}).click();
  await dialog.waitFor({state:'hidden'});
  await canvas.click();
  await page.locator('#newWebtoon[open]').waitFor();
  await page.keyboard.press('Escape');
  await scene.click({trial:true});
  return shot;
}

const scenarios = {
  1242: ['canvas','고등학교 교실','회사','서울 2호선 · 시청역 객실','해온누리 종합병원','SU 편의점','서담역 R15 · 사거리와 상점가'],
  932: ['canvas','호텔방','카페','서담빌라 · 201호와 공동현관','서울 2호선 · 시청역 객실','해온누리 종합병원','SU 편의점','서담역 R15 · 사거리와 상점가']
};

async function checkEditor(page, name, base) {
  if (name === 'canvas') {
    await page.locator('#newProject').click();
    await page.locator('#newWebtoonForm [type=submit]').click();
    await page.locator('#paper canvas').first().waitFor();
    await page.screenshot({path:base+'-canvas.png'});
    return;
  }
  await page.locator('#startFigure').click();
  const card = page.locator('#startBackground .start-grid button').filter({hasText:name});
  const id = await card.getAttribute('data-id');
  await card.click();
  await page.waitForFunction(id => document.querySelector('#scenePreset')?.value === id &&
    document.querySelector('#sceneView canvas')?.width > 0 &&
    !document.querySelector('#liveStatus').textContent.includes('불러오는 중'), id, {timeout:60000});
  await page.locator('#sceneView').screenshot({path:base+'-scene.png',timeout:30000});
}

async function compare(first, next, dest) {
  const [a,b] = await Promise.all([first,next].map(buf => loadImage(buf)));
  const {width:w,height:h} = a;
  assert(b.width === w && b.height === h, '화면 크기 변경');
  const ctx = createCanvas(w,h).getContext('2d');
  function pixels(img) {
    ctx.clearRect(0,0,w,h);
    ctx.drawImage(img,0,0);
    return ctx.getImageData(0,0,w,h).data;
  }
  const diff = ctx.createImageData(w,h);
  const count = pixelmatch(pixels(a),pixels(b),diff.data,w,h,{threshold:0.1,includeAA:true});
  if (count) {
    ctx.putImageData(diff,0,0);
    fs.writeFileSync(dest,ctx.canvas.toBuffer('image/png'));
  }
  return count;
}

async function main() {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  const results = [];
  try {
    for (const viewport of [{width:1242,height:1069},{width:932,height:949}]) {
      let first = baseline && fs.readFileSync(path.join(baseline,viewport.width+'-1.png'));
      for (let i=1; i<=repeat; i++) {
        const id = viewport.width+'-'+i, base = path.join(out,id);
        const errors = [], row = {id,viewport,errors,baseline:baseline || 'current run',browser:browser.version(),fonts:'system'};
        const context = await browser.newContext({viewport,serviceWorkers:'block',locale:'ko-KR'});
        try {
          await context.route('**/*',serve);
          await context.routeWebSocket('**/*', ws => ws.close());
          const page = await context.newPage();
          page.on('pageerror', e => errors.push(e.message));
          page.on('console', msg => { if(msg.type()==='error') errors.push(msg.text()); });
          page.on('response', r => { if(r.status()>=400) errors.push(r.status()+' '+r.url()); });
          page.on('requestfailed', r => errors.push(r.url()+' '+r.failure()?.errorText));
          const shot = await exercise(page);
          fs.writeFileSync(base+'.png',shot);
          if (first) {
            row.diffPixels = await compare(first,shot,base+'-diff.png');
            if (row.diffPixels) errors.push(row.diffPixels+' pixels changed');
          } else first = shot;
          if (localEditor) {
            const sequence = scenarios[viewport.width];
            row.editor = sequence[(i-1) % sequence.length];
            await checkEditor(page, row.editor, base);
          }
        } catch(e) {
          errors.push(e.stack);
          await context.pages()[0]?.screenshot({path:base+'-failure.png',timeout:3000}).catch(()=>{});
        } finally { await context.close(); }
        results.push(row);
        fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
        if (errors.length) process.exitCode = 1;
        console.log(id, errors.length ? errors.join('\n').slice(0,600) : 'PASS');
      }
    }
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
