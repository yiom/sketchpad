// Runs in real browsers. Once: npx playwright install chromium firefox webkit
// Then: npm test, or BROWSER=firefox npm test for just one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import * as playwright from 'playwright';
import { toSVG } from '../sketch-pad.js';

const element = readFileSync(new URL('../sketch-pad.js', import.meta.url), 'utf8');
const { valid: fixtures } = JSON.parse(readFileSync(new URL('../backends/fixtures.json', import.meta.url), 'utf8'));
const html = `<!doctype html>
<form method="post">
  <label for="pad">Drawing</label>
  <sketch-pad id="pad" name="drawing" width="600" height="300" color="#2546d8" required></sketch-pad>
  <button type="button" commandfor="pad" command="--undo">Undo</button>
  <button type="button" commandfor="pad" command="--redo">Redo</button>
  <button type="button" commandfor="pad" command="--clear">Clear</button>
  <button type="button" commandfor="pad" command="--eraser">Eraser</button>
  <button id="send">Send</button>
</form>
<script type="module" src="/sketch-pad.js"></script>`;

describe('toSVG', () => {
  test('renders drawings without a browser', () => {
    for (const { json, svg } of fixtures) assert.equal(toSVG(json), svg);
    assert.equal(toSVG(''), '');
  });

  test('throws when it is not given a drawing', () => {
    for (const value of ['nope', '7', '{}', '{"strokes":[{}]}']) assert.throws(() => toSVG(value));
  });

  test('cannot be made to output other markup', () => {
    const value = JSON.stringify({
      width: '"><script>', height: '"><script>',
      strokes: ['"><script>', 'url(https://example.com)'].map((color) => ({ color, size: '"><script>', points: '1 2 3' })),
    });
    const svg = toSVG(value, { label: '"><script>' });
    assert.doesNotMatch(svg, /<script|url\(/);
    assert.equal(svg.match(/stroke="#000" stroke-width="80"/g).length, 2);
  });
});

for (const engine of process.env.BROWSER ? [process.env.BROWSER] : ['chromium', 'firefox', 'webkit']) {
  describe(engine, () => {
    let browser, page, posted;

    before(async () => { browser = await playwright[engine].launch(); });
    after(() => browser?.close());
    beforeEach(async (t) => {
      page = await browser.newPage({ deviceScaleFactor: 2 });
      t.after?.(() => page.close());
      posted = null;
      await page.route('http://sketchpad.test/**', (route) => {
        if (route.request().url().endsWith('.js')) return route.fulfill({ contentType: 'text/javascript', body: element });
        posted = new URLSearchParams(route.request().postData() ?? '').get('drawing') ?? posted;
        return route.fulfill({ contentType: 'text/html', body: html });
      });
      await page.goto('http://sketchpad.test/');
      await page.waitForFunction(() => customElements.get('sketch-pad'));
    });

    const pad = (fn, argument) => page.$eval('#pad', fn, argument);
    const count = () => pad((element) => (element.value ? JSON.parse(element.value).strokes.length : 0));

    async function draw(y = 100) {
      const box = await page.locator('#pad').boundingBox();
      await page.mouse.move(box.x + 40, box.y + y);
      await page.mouse.down();
      for (let i = 1; i <= 15; i++) await page.mouse.move(box.x + 40 + i * 20, box.y + y + Math.sin(i / 2) * 20);
      await page.mouse.up();
    }

    test('an empty required pad blocks the form, and is focused', async () => {
      await page.click('#send');
      assert.equal(posted, null);
      assert.ok(await pad((element) => element.validity.valueMissing && document.activeElement === element));
    });

    test('a drawing is posted with the form', async () => {
      await draw();
      const value = await pad((element) => element.value);
      await Promise.all([page.waitForNavigation(), page.click('#send')]);
      assert.equal(posted, value);
    });

    test('each stroke fires input, then change', async () => {
      await page.evaluate(() => {
        window.events = [];
        for (const type of ['input', 'change']) document.addEventListener(type, () => window.events.push(type));
      });
      await draw();
      assert.deepEqual(await page.evaluate(() => window.events), ['input', 'change']);
    });

    test('buttons and keys undo, redo and clear', async () => {
      await draw(80);
      await draw(180);
      await page.click('text=Undo');
      assert.equal(await count(), 1);
      await page.click('text=Redo');
      assert.equal(await count(), 2);
      await page.click('text=Clear');
      assert.equal(await count(), 0);
      await page.focus('#pad');
      await page.keyboard.press('Control+z');
      assert.equal(await count(), 2);
      await page.keyboard.press('Control+Shift+z');
      assert.equal(await count(), 0);
    });

    test('Undo works right after a failed submit', async () => {
      await page.click('#send');
      await draw();
      await page.click('text=Undo');
      assert.equal(await count(), 0);
    });

    test('a new stroke discards what could be redone', async () => {
      await draw(80);
      await page.click('text=Undo');
      await draw(180);
      assert.equal(await pad((element) => element.redo()), false);
      assert.equal(await count(), 1);
    });

    test('the eraser removes the strokes it crosses, as one step', async () => {
      const box = await page.locator('#pad').boundingBox();
      const drag = async (x, from, to) => {
        await page.mouse.move(box.x + x, box.y + from);
        await page.mouse.down();
        await page.mouse.move(box.x + x, box.y + to); // in one jump, as a fast hand would
        await page.mouse.up();
      };
      for (const y of [60, 130, 250]) await draw(y);
      const value = await pad((element) => element.value);
      await page.click('text=Eraser');
      assert.ok(await pad((element) => element.eraser && element.matches(':state(eraser)')));

      await pad((element) => { element.changes = 0; element.addEventListener('change', () => element.changes++); });
      await drag(500, 20, 200);
      assert.equal(await pad((element) => element.value), value, 'nothing was there');
      assert.equal(await pad((element) => element.changes), 0);

      await drag(200, 20, 200);
      assert.equal(await count(), 1);
      assert.equal(await pad((element) => element.changes), 1);
      await page.click('text=Undo');
      assert.equal(await pad((element) => element.value), value);

      await page.click('text=Eraser');
      await draw(280);
      assert.equal(await count(), 4);
    });

    test('setting the value it already has keeps the history', async () => {
      await draw();
      assert.ok(await pad((element) => { element.value = element.value; return element.undo(); }));
    });

    test('a tap leaves a dot', async () => {
      const box = await page.locator('#pad').boundingBox();
      await page.mouse.click(box.x + 50, box.y + 50);
      assert.equal(await pad((element) => JSON.parse(element.value).strokes[0].points.split(' ').length), 3);
    });

    test('reset returns to the value attribute', async () => {
      await pad((element, json) => { element.defaultValue = json; }, fixtures[1].json);
      await draw();
      assert.equal(await count(), 3);
      await pad((element) => element.form.reset());
      assert.equal(await count(), 2);
    });

    test('a disabled fieldset disables it', async () => {
      const included = await pad((element) => {
        const fieldset = document.createElement('fieldset');
        element.form.append(fieldset);
        fieldset.append(element);
        fieldset.disabled = true;
        return element.matches(':disabled') && new FormData(element.form).has('drawing');
      });
      assert.equal(included, false);
      await draw();
      assert.equal(await count(), 0);
    });

    test('a readonly pad cannot be drawn on', async () => {
      await pad((element) => { element.readOnly = true; });
      await draw();
      assert.equal(await count(), 0);
      assert.equal(await pad((element) => element.willValidate), false);
    });

    test('values round-trip, and unusable ones are empty', async () => {
      for (const { json } of fixtures) {
        const known = JSON.stringify(JSON.parse(json), (key, value) => (key === 'later' ? undefined : value));
        const expected = JSON.parse(json).strokes.length ? known : '';
        const value = await pad((element, json) => { element.width = 400; element.value = json; return element.value; }, json);
        assert.equal(value, expected);
      }
      assert.equal(await pad((element) => { element.value = 'nope'; return element.value; }), '');
    });

    test('the SVG looks like the drawing', async () => {
      await draw();
      const different = await pad(async (element) => {
        const canvas = element.shadowRoot.querySelector('canvas');
        const image = new Image();
        image.src = URL.createObjectURL(new Blob([element.toSVG()], { type: 'image/svg+xml' }));
        await image.decode();
        await element.toBlob(); // paints now
        const copy = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d');
        copy.drawImage(image, 0, 0, canvas.width, canvas.height);
        const [a, b] = [copy, canvas.getContext('2d')].map((context) => context.getImageData(0, 0, canvas.width, canvas.height).data);
        return a.filter((value, i) => i % 4 === 3 && Math.abs(value - b[i]) > 128).length;
      });
      assert.ok(different < 20, `${different} pixels differ`);
    });

    test('being moved in the page does not interrupt a stroke', async () => {
      const move = () => pad((element) => element.form.append(element));
      await move();
      const box = await page.locator('#pad').boundingBox();
      await page.mouse.move(box.x + 40, box.y + 40);
      await page.mouse.down();
      await page.mouse.move(box.x + 100, box.y + 40);
      await move();
      await page.mouse.move(box.x + 160, box.y + 40);
      await page.mouse.move(box.x + 160, box.y - 5); // outside, so only capture can follow it
      await page.mouse.up();
      const points = await pad((element) => JSON.parse(element.value || '{"strokes":[{"points":""}]}').strokes[0].points);
      assert.equal(points.split(' ').length, 4 * 3);
    });

    test('an exported image can have a background', async () => {
      await draw();
      const corners = await pad(async (element) => {
        const picture = Object.assign(document.createElement('canvas'), { width: 1, height: 1 });
        const context = picture.getContext('2d');
        context.fillStyle = 'rgb(0, 128, 0)';
        context.fillRect(0, 0, 1, 1);
        return Promise.all([undefined, 'white', picture].map(async (background) => {
          const image = await createImageBitmap(await element.toBlob({ background }));
          const copy = new OffscreenCanvas(image.width, image.height).getContext('2d');
          copy.drawImage(image, 0, 0);
          return [...copy.getImageData(image.width - 1, image.height - 1, 1, 1).data].join();
        }));
      });
      assert.deepEqual(corners, ['0,0,0,0', '255,255,255,255', '0,128,0,255']);
    });

    test('an animated SVG draws itself, even as an image', async () => {
      const value = JSON.stringify({ version: 1, width: 300, height: 200, strokes: [
        { color: '#000', size: 6, points: '200 200 0 1000 0 200 1000 0 200' },
        { color: '#000', size: 6, points: '200 1000 0' },
        { color: '#000', size: 6, points: '200 1500 0 1000 0 200 1000 0 200' },
      ] });
      const show = async (options) => {
        await page.setContent(`<body style="margin:0"><img src="data:image/svg+xml,${encodeURIComponent(toSVG(value, options))}">`);
        await page.$eval('img', (image) => image.decode());
      };
      const picture = async () => (await page.screenshot()).toString('base64');
      await show();
      const finished = await picture();
      await show({ animated: true, speed: 0.5 });
      assert.notEqual(await picture(), finished);
      await page.waitForTimeout(3000);
      assert.equal(await picture(), finished);

      // Inline, because Playwright's setting does not reach inside images.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setContent(toSVG(value, { animated: true, speed: 0.01 }));
      const still = await picture();
      await page.setContent(toSVG(value));
      assert.equal(await picture(), still, 'is still for people who prefer less motion');
    });

    test('drawings from Sketchpad 0.1 load', async () => {
      const old = { strokes: [{ color: '#f00', size: 5, lines: [
        { start: { x: 1, y: 2 }, end: { x: 3, y: 4 } },
        { start: { x: 3, y: 4 }, end: { x: 5, y: 6 } },
      ] }] };
      const points = await pad((element, json) => {
        element.value = json;
        return JSON.parse(element.value).strokes[0].points;
      }, JSON.stringify(old));
      assert.equal(points, '10 20 0 20 20 10 20 20 10');
    });

    test('replay ends on exactly the same picture', async () => {
      await draw(80);
      await draw(180);
      const [during, same] = await pad(async (element) => {
        const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
        const picture = () => element.shadowRoot.querySelector('canvas').toDataURL();
        await wait(60);
        const before = picture();
        element.replay();
        await wait(20);
        const during = picture();
        await wait(1500);
        return [during !== before, picture() === before];
      });
      assert.ok(during, 'starts from a blank pad');
      assert.ok(same, 'finishes with the whole drawing');
    });

    test('the back button brings the drawing back', async () => {
      await draw();
      const value = await pad((element) => element.value);
      await page.goto('http://sketchpad.test/elsewhere');
      await page.goBack();
      await page.waitForFunction(() => document.querySelector('#pad').value !== '');
      assert.equal(await pad((element) => element.value), value);
    });
  });
}
