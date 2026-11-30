// The <style> of a feature, added once (by id) while the feature has something on the page, and
// removed by its restore().
export function ensureStyle(id: string, css: string) {
  if (document.getElementById(id)) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);
}
