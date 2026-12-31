// import SketchPad from 'sketchpad/preact';
// <SketchPad value={drawing} onChange={(event) => setDrawing(event.currentTarget.value)} />
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'preact/compat';
import { createSketchPad } from './create-react.js';

export default createSketchPad({ createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef });
