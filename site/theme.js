// The homepage's Dark and Light buttons under the themes picture, and the theme they pick
// carried to the other page. Nothing needs this: without it there are no buttons and every page
// follows the system theme.
//
// Nothing is stored. A choice travels between the site's pages in their links (?theme=dark),
// so clicking through doesn't flash back to the system theme. The head script in each page
// applies it before anything is drawn; this file takes it back out of the address bar, so a
// refresh or a copied link follows the system again.
(function () {
  var root = document.documentElement;
  var DARK = "(prefers-color-scheme: dark)";
  var system = matchMedia(DARK);
  var choice = root.dataset.theme === "light" || root.dataset.theme === "dark" ? root.dataset.theme : "system";

  // Screenshots pick dark or light with <source media="(prefers-color-scheme: dark)">, which
  // follows the system, not the page, so those media queries are rewritten too.
  var sources = [].slice.call(document.querySelectorAll("source[media*='prefers-color-scheme: dark']"));
  sources.forEach(function (s) { s.dataset.media = s.media; });
  var metas = [].slice.call(document.querySelectorAll("meta[name='theme-color']"));
  metas.forEach(function (m) { m.dataset.content = m.content; });
  // Links to the site's own pages, which carry the choice. Same-page anchors need nothing.
  var links = [].slice.call(document.querySelectorAll("a[href]")).filter(function (a) {
    var h = a.getAttribute("href");
    return /^(index|roadmap)\.html/.test(h);
  });
  links.forEach(function (a) { a.dataset.href = a.getAttribute("href"); });

  var sets = [].slice.call(document.querySelectorAll("[data-theme-set]"));

  function shown() {
    return choice === "system" ? (system.matches ? "dark" : "light") : choice;
  }

  function apply(next) {
    choice = next;
    if (choice === "system") {
      delete root.dataset.theme;
      sources.forEach(function (s) { s.media = s.dataset.media; });
      metas.forEach(function (m) { m.content = m.dataset.content; });
    } else {
      root.dataset.theme = choice;
      // Dark: the dark sources always apply (their other conditions, like a width, still hold).
      // Light: they never do, so each picture falls through to its light one.
      sources.forEach(function (s) { s.media = choice === "dark" ? s.dataset.media.replace(DARK, "(min-width: 0px)") : "not all"; });
      var colour = choice === "dark" ? "#0c0d0f" : "#f7f7f5";
      metas.forEach(function (m) { m.content = colour; });
    }
    links.forEach(function (a) {
      var h = a.dataset.href;
      if (choice === "system") { a.setAttribute("href", h); return; }
      var at = h.indexOf("#");
      var page = at < 0 ? h : h.slice(0, at);
      var hash = at < 0 ? "" : h.slice(at);
      a.setAttribute("href", page + "?theme=" + choice + hash);
    });
    mark();
  }

  function mark() {
    sets.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.themeSet === shown())); });
  }

  sets.forEach(function (b) { b.addEventListener("click", function () { apply(b.dataset.themeSet); }); });
  // While following the system, keep the Dark and Light buttons in step with it.
  system.addEventListener("change", function () { if (choice === "system") mark(); });

  // The address goes back to plain once the choice is read.
  if (/[?&]theme=/.test(location.search) && history.replaceState) {
    history.replaceState(null, "", location.pathname + location.hash);
  }

  apply(choice);
  [].forEach.call(document.querySelectorAll("[data-theme-ui]"), function (el) { el.hidden = false; });
})();
