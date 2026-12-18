const paths = {
  pause: '<path stroke-width="4.2" d="M8 5v14M16 5v14"/>',
  camera:
    '<path d="M9 4h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3z"/><circle cx="12" cy="13" r="4"/>',
  photos:
    '<rect x="5.5" y="3" width="16" height="16" rx="3"/><path d="m6 15 5-5 4 4 2-2 4 4M2.5 6v13A3 3 0 0 0 6 22h12"/><circle cx="16" cy="8" r="1"/>',
  game: '<path d="M8 5h8c4 0 5 5 6 12 0 4-3 4-6-1H8c-3 5-6 5-6 1C3 10 4 5 8 5Z"/><path d="M6 11h4M8 9v4m7-1h.1M18 10h.1"/>',
  flag: '<path d="M5 21V4c6-5 9 4 15-1v11c-6 5-9-4-15 1"/>',
  box: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  swap: '<path d="M3 11c0-4.5 4-8 9-8s9 3.5 9 8a9 9 0 0 1-16 6M3 11l4-4M3 11 1 6"/><path d="M9 12h6m-3-3v6"/>',
  undo: '<path d="m9 4-6 6 6 6M3 10h11c5 0 7 3 7 6 0 2-1 4-3 5"/>',
  shake:
    '<rect x="6" y="6" width="12" height="12" rx="3" transform="rotate(15 12 12)"/><path d="M1.5 13V9m21 2v4M4 4l2-2m12 20 2-2"/>',
  eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3.3"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  back: '<path d="m14 4-8 8 8 8"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  yes: '<path d="m5 12 5 5 10-11"/>',
  share: '<path d="M12 15V3m-4 4 4-4 4 4M6 10H4v10h16V10h-2"/>',
  gift: '<path d="M3 9h18v4H3zM5 13v8h14v-8m-7-4v12M12 9C2-3 0 11 12 9ZM12 9C22-3 24 11 12 9Z"/>',
  aim: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  hand: '<path d="M9 14V7a1.5 1.5 0 0 1 3 0v5-1a1.5 1.5 0 0 1 3 0v2-1a1.5 1.5 0 0 1 3 0v2a1.5 1.5 0 0 1 3 0v3a5 5 0 0 1-5 5h-3a5 5 0 0 1-4-2l-4-5c-1-2 1-3 2-2l2 2M2 7h4m-2-2L2 7l2 2m11-2h5l-2-2m2 2-2 2"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6m0-10v.4"/>',
  star: '<path fill="currentColor" d="m12 2 3.2 6.4 7 1-5.1 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5.1-5 7-1z"/>',
  trophy: '<path d="M6 6H2q0 8 7 8M18 6h4q0 8-7 8M12 16v4m-5 1h10M6 3h12v4q0 9-6 9T6 7z"/>',
  play: '<path fill="currentColor" d="M6 3v18l15-9z"/>',
  home: '<path d="M2 11 12 2l10 9m-17-3v13h5v-7h4v7h5V8"/>',
  down: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 4V3H3v13h1"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
}
export const ico = (k) =>
  '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  (paths[k] || '') +
  '</svg>'
export const escapeText = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )
export const $ = (q) => document.querySelector(q)
export const $$ = (q) => [...document.querySelectorAll(q)]
export function hydrate(node = document) {
  node.querySelectorAll('[data-icon]').forEach((span) => (span.outerHTML = ico(span.dataset.icon)))
}
