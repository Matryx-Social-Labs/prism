// Runs in <head> before first paint (app/layout.tsx). It marks the document as JS-capable (the `js` class gates
// anything that must never hide content from a crawler or a reader whose JS failed), restores the saved theme, and
// keeps the Design System v3 preview: ?ds=v3 turns it on for this browser, ?ds=v2 turns it off, and while it is on
// <html data-ds="v3"> lets @prism/tokens/tokens.css apply. Nothing links to it; the server never reads it, so every
// page stays as cacheable as before. With no saved theme the preview opens dark (v3's theme-less ground), unsaved.
export const PRE_PAINT = `(function(){var d=document.documentElement;d.classList.add("js");try{var t=localStorage.getItem("prism.theme");if(t)d.dataset.theme=t;var q=/[?&]ds=(v2|v3)(?:&|$)/.exec(location.search);if(q){if(q[1]==="v3")localStorage.setItem("prism.ds","v3");else localStorage.removeItem("prism.ds");}if(localStorage.getItem("prism.ds")==="v3"){d.dataset.ds="v3";if(!t)d.dataset.theme="dark";}}catch(e){}})();`;
