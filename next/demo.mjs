// Demo: node next/demo.mjs, then open http://localhost:8123
// The page contains no script of its own; it only loads the element.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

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
  sketch-pad { background: #fff; border-radius: 6px; }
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
    <button type="button" commandfor="pad" command="--clear">Clear</button>
    <button type="button" commandfor="pad" command="--animate">Animate</button>
  </p>
  <p><button type="reset">Reset</button> <button>Send</button></p>
</form>`);

const result = (drawing) => page(`
<h1>The server received</h1>
<sketch-pad id="pad" width="600" height="360" readonly aria-label="Submitted drawing" value="${escape(drawing)}"></sketch-pad>
<p><button type="button" commandfor="pad" command="--animate">Animate</button> <a href="/">Draw another</a></p>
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
  response.end(result(new URLSearchParams(Buffer.concat(chunks).toString()).get('drawing') ?? ''));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
