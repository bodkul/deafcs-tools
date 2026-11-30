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
