// The React and Preact components are the same code with different hooks.
import '../sketch-pad.js';

export function createSketchPad({ createElement, forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef }) {
  // React 18 warns about layout effects while rendering on a server.
  const useElementEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

  return forwardRef(function SketchPad(props, ref) {
    const { value, defaultValue, onChange, onInput, penSize, readOnly, required, disabled, className, ...rest } = props;
    const element = useRef(null);
    const handlers = useRef({});
    useImperativeHandle(ref, () => element.current, []);

    useElementEffect(() => {
      const initial = value ?? defaultValue;
      if (initial != null) element.current.defaultValue = initial;
      const onEvent = (event) => handlers.current[event.type]?.(event);
      element.current.addEventListener('input', onEvent);
      element.current.addEventListener('change', onEvent);
      const current = element.current;
      return () => {
        current.removeEventListener('input', onEvent);
        current.removeEventListener('change', onEvent);
      };
    }, []);

    useElementEffect(() => {
      handlers.current = { input: onInput, change: onChange };
    });

    useElementEffect(() => {
      if (value != null) element.current.value = value;
    }, [value]);

    // 'true' reads as true both as an attribute (React 18) and a property (19).
    return createElement('sketch-pad', {
      tabIndex: 0, // the element would add this itself, and hydration would complain
      ...rest,
      ref: element,
      class: className,
      'pen-size': penSize,
      readonly: readOnly ? 'true' : undefined,
      required: required ? 'true' : undefined,
      disabled: disabled ? 'true' : undefined,
    });
  });
}
