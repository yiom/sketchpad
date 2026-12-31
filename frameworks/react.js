'use client';
// import SketchPad from 'sketchpad/react';
// <SketchPad value={drawing} onChange={(event) => setDrawing(event.currentTarget.value)} />
import { createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { createSketchPad } from './create-react.js';

export default createSketchPad({ createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef });
