// <sketch-pad>: a drawing field for HTML forms.
//
//   <sketch-pad name="drawing" required></sketch-pad>
//
// It behaves like a <textarea>, except that you draw in it. Its value is a JSON
// string, or '' when nothing is drawn:
//
//   {"version":1,"width":400,"height":300,
//    "strokes":[{"color":"#000","size":4,"points":"200 1500 0 12 -3 8 ..."}]}
//
// Points are x, y and milliseconds, over and over. Each is the difference from
// the point before, with x and y in tenths of a unit. That posts in a fraction
// of the space of nested arrays, which `value` also accepts: [[x, y, ms], ...].
//
// Finished strokes are never mutated. Undo only has to remember arrays, and
// anything derived from a stroke can be cached against it.

const PAUSE_BETWEEN_STROKES = 150;
const MIN_DISTANCE = 1.5; // CSS pixels; closer samples add data but no detail
const ERASER_SIZE = 12; // CSS pixels

// Importing this file on a server is harmless: there it defines nothing.
export class SketchPad extends (globalThis.HTMLElement ?? Object) {
  static formAssociated = true;
  static observedAttributes = ['value', 'width', 'height', 'required', 'readonly'];

  #internals = this.attachInternals();
  #canvas = document.createElement('canvas'); // finished strokes, painted once
  #overlay = document.createElement('canvas'); // the one stroke that is changing
  #sheet = new CSSStyleSheet();
  #resizeObserver = new ResizeObserver(() => this.#render());

  #strokes = [];
  #past = [];
  #future = [];
  #edited = false; // once true, the `value` attribute is only the reset value
  #current = null; // while the pointer is down: { pointerId, startedAt, stroke }
                   // or, when erasing, { pointerId, kept, last }
  #eraser = false;
  #replaying = null;
  #frame = 0;
  #painted = null; // the strokes now on #canvas, or null to start over

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.adoptedStyleSheets = [this.#sheet];
    root.append(this.#canvas, this.#overlay);
    this.#overlay.width = 0; // takes no memory until something is drawn on it

    this.#internals.role = 'img';
    this.#internals.ariaRoleDescription = 'drawing field';

    this.#overlay.addEventListener('pointerdown', (event) => this.#startStroke(event));
    this.#overlay.addEventListener('pointermove', (event) => this.#extendStroke(event));
    this.#overlay.addEventListener('pointerup', (event) => this.#finishStroke(event));
    this.#overlay.addEventListener('pointercancel', () => this.#abandonStroke());
    this.addEventListener('keydown', (event) => this.#onKeyDown(event));
    this.addEventListener('command', (event) => this.#onCommand(event.command));

    this.#layout();
    this.#sync();
  }

  // --- Lifecycle -----------------------------------------------------------

  connectedCallback() {
    if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
    this.#resizeObserver.observe(this.#canvas);
    if (this.#current) this.#overlay.setPointerCapture(this.#current.pointerId);
  }

  // Frameworks move elements by taking them out and putting them straight back,
  // perhaps in the middle of a stroke. So first see whether this one returns.
  disconnectedCallback() {
    this.#resizeObserver.disconnect();
    queueMicrotask(() => {
      if (this.isConnected) return;
      this.#abandonStroke();
      this.#replaying = null;
    });
  }

  attributeChangedCallback(name) {
    if (name === 'value' && !this.#edited) this.#load(this.defaultValue);
    if (name === 'readonly') this.#abandonStroke();
    if (name === 'value' || name === 'required') this.#sync();
    else this.#layout();
  }

  formDisabledCallback() {
    this.#abandonStroke();
    this.#layout();
  }

  formResetCallback() {
    this.#edited = false;
    this.#load(this.defaultValue);
  }

  // Called after a reload or back/forward, with the state given to setFormValue.
  formStateRestoreCallback(state) {
    this.value = state;
  }

  // --- Field API, named after what native inputs use -----------------------

  get value() {
    if (!this.#strokes.length) return '';
    const { width, height } = this;
    return `{"version":1,"width":${width},"height":${height},"strokes":[${this.#strokes.map(serialize)}]}`;
  }
  set value(value) {
    this.#edited = true;
    // Frameworks hand every change straight back; that must not lose the history.
    if ((value ?? '') !== this.value) this.#load(value);
  }

  get defaultValue() { return this.getAttribute('value') ?? ''; }
  set defaultValue(value) { this.setAttribute('value', value); }

  get name() { return this.getAttribute('name') ?? ''; }
  set name(value) { this.setAttribute('name', value); }

  get required() { return this.hasAttribute('required'); }
  set required(value) { this.toggleAttribute('required', Boolean(value)); }

  get readOnly() { return this.hasAttribute('readonly'); }
  set readOnly(value) { this.toggleAttribute('readonly', Boolean(value)); }

  get disabled() { return this.hasAttribute('disabled'); }
  set disabled(value) { this.toggleAttribute('disabled', Boolean(value)); }

  get type() { return 'sketch-pad'; }
  get form() { return this.#internals.form; }
  get labels() { return this.#internals.labels; }
  get validity() { return this.#internals.validity; }
  get validationMessage() { return this.#internals.validationMessage; }
  get willValidate() { return this.#internals.willValidate; }
  checkValidity() { return this.#internals.checkValidity(); }
  reportValidity() { return this.#internals.reportValidity(); }

  // --- Drawing API ---------------------------------------------------------

  get width() { return positive(this.getAttribute('width'), 400); }
  set width(value) { this.setAttribute('width', value); }

  get height() { return positive(this.getAttribute('height'), 300); }
  set height(value) { this.setAttribute('height', value); }

  get color() { return this.getAttribute('color') || '#000000'; }
  set color(value) { this.setAttribute('color', value); }

  get penSize() { return positive(this.getAttribute('pen-size'), 4); }
  set penSize(value) { this.setAttribute('pen-size', value); }

  // Whether the pointer erases, a whole stroke at a time, instead of drawing.
  // Style it with :state(eraser). It is not an attribute, because frameworks
  // that own the page's HTML would take it away again.
  get eraser() { return this.#eraser; }
  set eraser(value) {
    this.#eraser = Boolean(value);
    this.#internals.states[this.#eraser ? 'add' : 'delete']('eraser');
  }

  // Each returns whether anything changed. Like setting `value` on an input,
  // calling them from code does not fire events.
  undo() {
    if (!this.#past.length) return false;
    this.#future.push(this.#strokes);
    this.#show(this.#past.pop());
    return true;
  }

  redo() {
    if (!this.#future.length) return false;
    this.#past.push(this.#strokes);
    this.#show(this.#future.pop());
    return true;
  }

  clear() {
    if (!this.#strokes.length) return false;
    this.#commit([]);
    return true;
  }

  // Redraws the sketch at the speed it was drawn. Not called animate(), which
  // every element already has.
  replay({ speed = 1 } = {}) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.#abandonStroke();
    this.#replaying = { startedAt: performance.now(), speed };
    this.#requestRender();
  }

  // `background` is a color, or an <img> or canvas to stretch behind the drawing.
  // A CSS background on the pad shows there too, but is not part of any export.
  toBlob({ type = 'image/png', quality, background } = {}) {
    this.#replaying = null;
    this.#render();
    const { width, height } = this.#canvas;
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d');
    if (typeof background === 'string') {
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
    } else if (background) {
      context.drawImage(background, 0, 0, width, height);
    }
    context.drawImage(this.#canvas, 0, 0);
    return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  }

  toSVG(options) { return toSVG(this.value, options); }

  // --- User input ----------------------------------------------------------

  get #editable() { return !this.readOnly && !this.matches(':disabled'); }

  #startStroke(event) {
    const eraserTip = event.button === 5; // the other end of some pens
    if (!this.#editable || this.#current || !event.isPrimary || (event.button && !eraserTip)) return;
    // Firefox leaves its validation bubble open, covering whatever is below the
    // pad, until the field loses focus. This same press then focuses it again.
    if (!this.validity.valid) this.blur();
    this.#replaying = null;
    this.#overlay.setPointerCapture(event.pointerId);
    this.#current = { pointerId: event.pointerId, startedAt: event.timeStamp };
    if (this.eraser || eraserTip) this.#current.kept = this.#strokes;
    else this.#current.stroke = { color: this.color, size: this.penSize, points: [] };
    this.#follow([event]);
  }

  #extendStroke(event) {
    if (event.pointerId !== this.#current?.pointerId) return;
    // Browsers batch fast movement into one event; this recovers every sample.
    const samples = event.getCoalescedEvents?.() ?? [];
    this.#follow(samples.length ? samples : [event]);
  }

  #finishStroke(event) {
    if (event.pointerId !== this.#current?.pointerId) return;
    this.#follow([event], 0); // end exactly where the pointer did
    const { stroke, kept } = this.#current;
    this.#current = null;
    if (kept === this.#strokes) return; // nothing was erased
    this.#commit(kept ?? [...this.#strokes, stroke]);
    this.#announceEdit();
  }

  #abandonStroke() {
    this.#current = null;
    this.#requestRender();
  }

  #follow(samples, minDistance = MIN_DISTANCE) {
    const { stroke, startedAt } = this.#current;
    const box = this.#overlay.getBoundingClientRect();
    const scaleX = this.width / box.width;
    const scaleY = this.height / box.height;
    for (const { clientX, clientY, timeStamp } of samples) {
      const x = round((clientX - box.left) * scaleX);
      const y = round((clientY - box.top) * scaleY);
      if (!stroke) {
        this.#erase([x, y], ERASER_SIZE / 2 * scaleX);
        continue;
      }
      const last = stroke.points.at(-1);
      if (last) {
        const distance = Math.hypot((x - last[0]) / scaleX, (y - last[1]) / scaleY);
        if (distance === 0 || distance < minDistance) continue;
      }
      stroke.points.push([x, y, Math.max(0, Math.round(timeStamp - startedAt))]);
    }
    this.#requestRender();
  }

  // Removes every stroke between the last position and this one.
  #erase(position, radius) {
    const { kept, last = position } = this.#current;
    const left = kept.filter(({ points, size }) => !touches(points, last, position, radius + size / 2));
    if (left.length < kept.length) this.#current.kept = left;
    this.#current.last = position;
  }

  #onKeyDown(event) {
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    const command = key === 'z' ? (event.shiftKey ? '--redo' : '--undo') : key === 'y' ? '--redo' : null;
    if (!command) return;
    event.preventDefault();
    this.#onCommand(command);
  }

  // <button type="button" commandfor="pad" command="--undo">
  #onCommand(command) {
    if (command === '--replay') return this.replay();
    if (command === '--eraser') return void (this.eraser = !this.eraser);
    if (!this.#editable || this.#current) return;
    const changed =
      command === '--undo' ? this.undo() :
      command === '--redo' ? this.redo() :
      command === '--clear' ? this.clear() : false;
    if (changed) this.#announceEdit();
  }

  #announceEdit() {
    this.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // --- State ---------------------------------------------------------------

  #load(value) {
    this.#past = [];
    this.#future = [];
    this.#replace(parse(value));
  }

  #commit(strokes) {
    this.#past.push(this.#strokes);
    this.#future = [];
    this.#show(strokes);
  }

  #show(strokes) {
    this.#edited = true;
    this.#replace(strokes);
  }

  #replace(strokes) {
    this.#strokes = strokes;
    this.#current = null;
    this.#replaying = null;
    this.#sync();
    this.#requestRender();
  }

  // Tells the form, and assistive technology, what the field now contains.
  #sync() {
    const count = this.#strokes.length;
    const { value } = this;
    this.#internals.setFormValue(value, value);
    this.#internals.ariaDescription = count ? `${count} stroke${count === 1 ? '' : 's'}` : 'Empty';
    if (this.required && !count) {
      this.#internals.setValidity({ valueMissing: true }, 'Please draw something.');
    } else {
      this.#internals.setValidity({});
    }
  }

  // --- Rendering -----------------------------------------------------------

  // `width` and `height` are the drawing's own units. CSS can display it at any
  // size, and `touch-action` lets the page scroll over a pad you can't draw on.
  #layout() {
    this.#sheet.replaceSync(`
      :host { display: inline-block; position: relative; width: ${this.width}px; max-width: 100%; border: 1px solid #8888; }
      :host([hidden]) { display: none; }
      :host(:disabled) { opacity: 0.5; }
      canvas {
        display: block; width: 100%; aspect-ratio: ${this.width} / ${this.height};
      }
      canvas + canvas {
        position: absolute; inset: 0; height: 100%;
        cursor: ${this.#editable ? 'crosshair' : 'default'};
        touch-action: ${this.#editable ? 'none' : 'auto'};
      }
      :host(:state(eraser)) canvas + canvas { cursor: ${this.#editable ? 'cell' : 'default'}; }
    `);
    this.#painted = null;
    this.#requestRender();
  }

  #requestRender() {
    this.#frame ||= requestAnimationFrame(() => this.#render());
  }

  #render() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    const { finished, changing } = this.#scene();

    // Usually all that is new is one stroke at the end, or nothing at all.
    if (this.#fit(this.#canvas)) this.#painted = null;
    const context = this.#context(this.#canvas);
    if (!this.#painted?.every((stroke, i) => stroke === finished[i])) {
      context.clearRect(0, 0, this.width, this.height);
      this.#painted = [];
    }
    for (const stroke of finished.slice(this.#painted.length)) paint(context, stroke);
    this.#painted = finished;

    if (changing) this.#fit(this.#overlay);
    if (this.#overlay.width) {
      const overlay = this.#context(this.#overlay);
      overlay.clearRect(0, 0, this.width, this.height);
      if (changing) paint(overlay, changing);
    }

    if (this.#replaying) this.#requestRender();
  }

  // Matches a canvas to the screen's real pixels. Resizing one also clears it.
  #fit(canvas) {
    const width = Math.round((this.#canvas.clientWidth || this.width) * devicePixelRatio);
    const height = Math.round((this.#canvas.clientHeight || this.height) * devicePixelRatio);
    if (canvas.width === width && canvas.height === height) return false;
    canvas.width = width;
    canvas.height = height;
    return true;
  }

  #context(canvas) {
    const context = canvas.getContext('2d');
    context.setTransform(canvas.width / this.width, 0, 0, canvas.height / this.height, 0, 0);
    context.lineCap = context.lineJoin = 'round';
    return context;
  }

  // What to show now: strokes that are complete, and the one that is not.
  #scene() {
    const strokes = this.#strokes;
    if (!this.#replaying) return { finished: this.#current?.kept ?? strokes, changing: this.#current?.stroke };

    const { startedAt, speed } = this.#replaying;
    let remaining = (performance.now() - startedAt) * speed;
    for (const [i, stroke] of strokes.entries()) {
      const duration = stroke.points.at(-1)[2];
      if (remaining < duration) {
        const points = stroke.points.filter(([, , time]) => time <= remaining);
        return { finished: strokes.slice(0, i), changing: points.length ? { ...stroke, points } : null };
      }
      remaining -= duration + PAUSE_BETWEEN_STROKES;
    }
    this.#replaying = null;
    return { finished: strokes };
  }
}

function paint(context, { color, size, points }) {
  const path = new Path2D();
  trace(points, path);
  context.strokeStyle = color;
  context.lineWidth = size;
  context.stroke(path);
}

// Curves through the midpoints between samples, using the samples as controls.
function trace(points, path) {
  const [x, y] = points[0];
  path.moveTo(x, y);
  for (let i = 1; i < points.length - 1; i++) {
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    path.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
  }
  const [endX, endY] = points.at(-1);
  path.lineTo(points.length === 1 ? endX + 0.01 : endX, endY); // a tap is a dot
}

// Whether a stroke comes within `distance` of the segment from b1 to b2. Unless
// two segments cross, they are closest at the end of one of them.
function touches(points, b1, b2, distance) {
  const [left, right] = [Math.min(b1[0], b2[0]) - distance, Math.max(b1[0], b2[0]) + distance];
  const [top, bottom] = [Math.min(b1[1], b2[1]) - distance, Math.max(b1[1], b2[1]) + distance];
  for (let i = 0; i < points.length; i++) {
    const a1 = points[i];
    const a2 = points[i + 1] ?? a1;
    if ((a1[0] < left && a2[0] < left) || (a1[0] > right && a2[0] > right)) continue; // most are nowhere near
    if ((a1[1] < top && a2[1] < top) || (a1[1] > bottom && a2[1] > bottom)) continue;
    if (cross(a1, a2, b1, b2)) return true;
    if (Math.min(gap(a1, b1, b2), gap(a2, b1, b2), gap(b1, a1, a2), gap(b2, a1, a2)) <= distance) return true;
  }
  return false;
}

// Which side of the line through a and b the point is on: its sign says.
const side = (a, b, [x, y]) => (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
const cross = (a1, a2, b1, b2) => side(a1, a2, b1) * side(a1, a2, b2) < 0 && side(b1, b2, a1) * side(b1, b2, a2) < 0;

// How far a point is from the segment between a and b.
function gap([x, y], [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(ax + along * dx - x, ay + along * dy - y);
}

// --- SVG -------------------------------------------------------------------

const COLOR = /^(?:#[0-9a-f]{3,8}|[a-z]{1,30}|(?:rgb|hsl)a?\([\w .,%/+-]*\)|(?:hwb|lab|lch|oklab|oklch|color)\([\w .,%/+-]*\))$/i;

// Turns a value into an <svg>, on a server as well as in a page. An empty value
// is an empty string, and anything that is not a drawing throws.
//
// Numbers are in twentieths of a unit. Midpoints are then whole, so every
// language in backends/ can print exactly the same thing.
//
// `animated` makes one that draws itself, as replay() would, without scripts:
// it also works as the src of an <img>.
export function toSVG(value, { label = 'Drawing', animated = false, speed = 1 } = {}) {
  if (!value) return '';
  const { width, height, strokes } = JSON.parse(value);
  const units = (...numbers) => numbers.map((number) => Math.round(number * 20)).join(' ');
  let begin = 0;
  const paths = readStrokes(strokes).map(({ color, size, points }) => {
    let d = '';
    trace(points, {
      moveTo: (...to) => { d += `M${units(...to)}`; },
      quadraticCurveTo: (cx, cy, x, y) => { d += `Q${units(cx, cy)} ${units(x, y)}`; },
      lineTo: (...to) => { d += `L${units(...to)}`; },
    });
    const path = `<path d="${d}" stroke="${COLOR.test(color) ? color : '#000'}" stroke-width="${units(size)}"`;
    if (!animated) return `${path}/>`;
    const style = drawing(points, begin, speed);
    begin += (points.at(-1)[2] + PAUSE_BETWEEN_STROKES) / speed;
    return `${path} pathLength="1" style="animation:${style}"/>`;
  });
  const [w, h] = [positive(width, 400), positive(height, 300)];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${units(w, h)}" width="${Math.round(w)}" height="${Math.round(h)}" ` +
    `fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${escape(label)}">` +
    `${animated ? KEYFRAMES : ''}${paths.join('')}</svg>`;
}

// A path waits its turn, hidden, and is then revealed as one dash growing to its
// full length, which `pathLength` makes 1. After that only the plain path is
// left, which is also all there is for people who prefer less motion.
const KEYFRAMES = '<style>@media (prefers-reduced-motion:no-preference){' +
  '@keyframes sketch-pad-wait{from,to{visibility:hidden}}' +
  '@keyframes sketch-pad-draw{from{stroke-dasharray:1 2;stroke-dashoffset:1}to{stroke-dasharray:1 2;stroke-dashoffset:0}}}</style>';

function drawing(points, begin, speed) {
  const seconds = (ms) => `${+(ms / 1000).toFixed(3)}s`;
  const wait = `sketch-pad-wait ${seconds(begin)}`;
  const duration = points.at(-1)[2];
  if (!(duration > 0)) return wait; // a dot simply appears

  // How far along the path each sample is, and when: the pace it was drawn at.
  let length = 0;
  const lengths = points.map(([x, y], i) => (length += i && Math.hypot(x - points[i - 1][0], y - points[i - 1][1])));
  const pace = points.map(([, , time], i) => `${+(lengths[i] / length).toFixed(3)} ${+((time / duration) * 100).toFixed(1)}%`);
  return `${wait},sketch-pad-draw ${seconds(duration / speed)} linear(${pace}) ${seconds(begin)}`;
}

function escape(text) {
  return String(text).replace(/[&<>"]/g, (character) => `&#${character.charCodeAt()};`);
}

// --- Values ----------------------------------------------------------------

// Like a native input, an unusable value becomes an empty one.
function parse(value) {
  if (!value) return [];
  try {
    return readStrokes(JSON.parse(value).strokes);
  } catch {
    console.warn('<sketch-pad>: ignored a value that is not a drawing');
    return [];
  }
}

const serialized = new WeakMap();

function serialize(stroke) {
  let json = serialized.get(stroke);
  if (!json) {
    let last = [0, 0, 0];
    const points = stroke.points.map(([x, y, time]) => {
      const point = [Math.round(x * 10), Math.round(y * 10), Math.round(time)];
      const step = point.map((number, i) => number - last[i]);
      last = point;
      return step.join(' ');
    });
    json = JSON.stringify({ ...stroke, points: points.join(' ') });
    serialized.set(stroke, json);
  }
  return json;
}

function unpack(text) {
  const numbers = text.split(' ').map(Number);
  const points = [];
  let [x, y, time] = [0, 0, 0];
  for (let i = 0; i < numbers.length; i += 3) {
    x += numbers[i];
    y += numbers[i + 1];
    time += numbers[i + 2];
    points.push([x / 10, y / 10, time]);
  }
  return points;
}

function readStrokes(strokes) {
  return strokes.map(readStroke).filter((stroke) => stroke.points.length);
}

function readStroke({ color, size, points, lines }) {
  // Sketchpad 0.1 stored { start, end } pairs and played them 10 ms apart.
  points ??= lines.flatMap(({ start, end }, i) => (i ? [end] : [start, end])).map(({ x, y }, i) => [x, y, i * 10]);
  if (typeof points === 'string') points = unpack(points);
  if (!points.every((point) => point.length === 3 && point.every(Number.isFinite))) throw new TypeError();
  return { color: String(color), size: positive(size, 4), points };
}

function positive(value, fallback) {
  const number = Number(value);
  return number > 0 && Number.isFinite(number) ? number : fallback;
}

function round(number) {
  return Math.round(number * 10) / 10;
}

if (globalThis.customElements && !customElements.get('sketch-pad')) {
  customElements.define('sketch-pad', SketchPad);
}
