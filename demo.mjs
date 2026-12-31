// Demo: node demo.mjs, then open http://localhost:8123
// The page contains no script of its own; it only loads the element.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { toSVG } from './sketch-pad.js';

const port = Number(process.env.PORT) || 8123;
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const page = (body) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>sketch-pad demo</title>
<script type="module" src="/sketch-pad.js"></script>
<style>
  body { font: 1rem/1.5 system-ui; max-width: 40rem; margin: 2rem auto; padding: 0 1rem; }
  label { display: block; }
  sketch-pad, img { background: #fff; border-radius: 6px; max-width: 100%; }
  pre { white-space: pre-wrap; overflow-wrap: anywhere; max-height: 12rem; overflow: auto; }
</style>
${body}
</html>`;

const form = page(`
<h1>Draw something</h1>
<form method="post" action="/">
  <p><label for="pad">Your drawing</label>
  <sketch-pad id="pad" name="drawing" width="600" height="360" color="#2546d8" required></sketch-pad></p>
  <p>
    <button type="button" commandfor="pad" command="--undo">Undo</button>
    <button type="button" commandfor="pad" command="--redo">Redo</button>
    <button type="button" commandfor="pad" command="--eraser">Pen / eraser</button>
    <button type="button" commandfor="pad" command="--clear">Clear</button>
    <button type="button" commandfor="pad" command="--replay">Replay</button>
  </p>
  <p><button type="reset">Reset</button> <button>Send</button></p>
</form>`);

// The server draws it back: an image that replays the drawing, with no script.
const result = (drawing) => page(`
<h1>The server received</h1>
<img alt="Your drawing" src="data:image/svg+xml,${encodeURIComponent(toSVG(drawing, { animated: true }))}">
<p><a href="/">Draw another</a></p>
<p>${drawing.length} characters</p>
<pre>${escape(drawing)}</pre>`);

createServer(async (request, response) => {
  if (request.url === '/sketch-pad.js') {
    response.setHeader('content-type', 'text/javascript');
    return response.end(await readFile(new URL('./sketch-pad.js', import.meta.url)));
  }
  response.setHeader('content-type', 'text/html; charset=utf-8');
  if (request.method !== 'POST') return response.end(form);
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const drawing = new URLSearchParams(Buffer.concat(chunks).toString()).get('drawing') ?? '';
  try {
    response.end(result(drawing));
  } catch {
    response.statusCode = 400;
    response.end(page('<p>That is not a drawing.</p>'));
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
