import TAILWIND from './tailwind.css?inline';

// The <style> of a feature, added once (by id) while the feature has something on the page, and
// removed by its restore(). A feature adds it before it marks or adds anything else, so restore()
// can tell by the style alone that there is nothing to undo.
export function ensureStyle(id: string, css: string) {
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
}

// The tools: classes of what the features add (tailwind.css), for all of them. Added by a feature
// before its first element, and left on the page: it styles only tools: classes, which are only on
// our elements. Also registers Tailwind's @property variables for the document, which a shadow
// root can't do (the toasts in common.ts).
export const TAILWIND_CSS = TAILWIND;
export const ensureTailwind = () => ensureStyle('deafcs-tools-tailwind', TAILWIND);
