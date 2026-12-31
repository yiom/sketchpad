// Writes fixtures.json: what every backend must accept, reject and render.
// It also copies the element into each package. Run it with: npm run build
import { copyFileSync, writeFileSync } from 'node:fs';

const here = (path) => new URL(path, import.meta.url);
const drawing = (...strokes) => JSON.stringify({ version: 1, width: 400, height: 300, strokes });
const stroke = (points, color = '#2546d8', size = 4) => ({ color, size, points });

// Coordinates are whole numbers, in twentieths of a unit, so that midpoints
// between samples stay exact and every language prints the same digits.
function svg(json) {
  const { width, height, strokes } = JSON.parse(json);
  const paths = strokes.map(({ color, size, points }) => {
    const n = points.split(' ').map(Number);
    let [x, y] = [0, 0];
    const p = [];
    for (let i = 0; i < n.length; i += 3) p.push([(x += n[i]) * 2, (y += n[i + 1]) * 2]);
    let d = `M${p[0].join(' ')}`;
    for (let i = 1; i < p.length - 1; i++) {
      d += `Q${p[i].join(' ')} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`;
    }
    d += `L${p.at(-1).join(' ')}`;
    return `<path d="${d}" stroke="${color}" stroke-width="${Math.round(size * 20)}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(width * 20)} ${Math.round(height * 20)}" ` +
    `width="${Math.round(width)}" height="${Math.round(height)}" fill="none" stroke-linecap="round" stroke-linejoin="round" ` +
    `role="img" aria-label="Drawing">${paths.join('')}</svg>`;
}

const valid = [
  drawing(stroke('200 1500 0 12 -3 8 15 20 9 -40 7 8')),
  drawing(stroke('100 100 0 50 50 10'), stroke('-20 -5 0 3 3 16 4 9 16', 'rgba(200, 40, 40, .4)', 2.5)),
  drawing(stroke('1000 1000 0', 'rebeccapurple', 12)),
  drawing(stroke('0 0 0 1 1 1', 'color(display-p3 1 0 0 / 50%)')),
  drawing(),
  // Fields a later version might add are kept, and otherwise ignored.
  JSON.stringify({ ...JSON.parse(drawing({ ...stroke('100 100 0 50 50 10'), later: [1] })), later: {} }),
];

const invalid = [
  'nope', '[]', '7', 'null', '{}', '{"width":400,"height":300}',
  drawing('x'),
  drawing(stroke('')), drawing(stroke('1 2')), drawing(stroke('1 2 x')), drawing(stroke('1  2 3')), drawing(stroke('1 2 3\n')),
  drawing(stroke('1 2 99999999')), drawing(stroke([[1, 2, 3]])),
  drawing(stroke('1 2 3', '"><script>alert(1)</script>')), drawing(stroke('1 2 3', 'url(https://example.com/x)')),
  drawing(stroke('1 2 3', '#000\n')), drawing(stroke('1 2 3', null)),
  drawing(stroke('1 2 3', '#000', '4')), drawing(stroke('1 2 3', '#000', 0)), drawing(stroke('1 2 3', '#000', true)),
  '{"version":1,"width":-1,"height":300,"strokes":[]}', '{"version":1,"width":"400","height":300,"strokes":[]}',
  '{"version":1,"width":1e9,"height":300,"strokes":[]}', '{"version":2,"width":400,"height":300,"strokes":[]}',
];

writeFileSync(here('fixtures.json'), JSON.stringify({ valid: valid.map((json) => ({ json, svg: svg(json) })), invalid }, null, 2) + '\n');

for (const path of [
  'rails/app/assets/javascripts/sketch-pad.js',
  'phoenix/priv/static/sketch-pad.js',
  'laravel/resources/dist/sketch-pad.js',
  'django/sketchpad/static/sketchpad/sketch-pad.js',
]) copyFileSync(here('../sketch-pad.js'), here(path));
