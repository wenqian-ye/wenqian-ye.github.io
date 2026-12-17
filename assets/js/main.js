/* Publication filter, no dependencies.
   Markup:
     <div class="tabs"> <button class="tab-btn" data-target="pub-safety">Label</button> ... </div>
     <div id="pub-list"> <div class="year-head">2026</div> <div class="paper" data-tags="selected safety"> ... </div>
   "pub-all" shows every paper; "pub-X" shows papers tagged X. Year headings with no visible paper are hidden.
   Supports deep-linking via #pub-X in the URL. */
(function () {
  var bar = document.querySelector(".tabs");
  var list = document.getElementById("pub-list");
  if (!bar || !list) return;
  var btns = Array.prototype.slice.call(bar.querySelectorAll(".tab-btn"));
  var items = Array.prototype.slice.call(list.children);

  function show(target) {
    var tag = target.replace("pub-", "");
    btns.forEach(function (b) {
      var on = b.getAttribute("data-target") === target;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var head = null, any = false;
    items.forEach(function (el) {
      if (el.classList.contains("year-head")) {
        if (head) head.hidden = !any;
        head = el; any = false;
        return;
      }
      var on = tag === "all" || (" " + (el.getAttribute("data-tags") || "") + " ").indexOf(" " + tag + " ") >= 0;
      el.hidden = !on;
      any = any || on;
    });
    if (head) head.hidden = !any;
  }

  btns.forEach(function (b) {
    b.addEventListener("click", function () {
      show(b.getAttribute("data-target"));
      history.replaceState(null, "", "#" + b.getAttribute("data-target"));
    });
  });
  var hash = window.location.hash.replace("#", "");
  show(btns.some(function (b) { return b.getAttribute("data-target") === hash; }) ? hash : "pub-all");
})();

/* Live counts. assets/data/stats.json is refreshed daily by the Pages deploy workflow (.github/scripts/fetch_stats.py).
   [data-stat="scholar.citations"] shows that number plus data-suffix; [data-hf="org/name"] shows dataset downloads;
   a .paper[data-scholar] with at least MIN_CITES citations gets a "Cited by N" link to Google Scholar.
   The totals and downloads already sit in the HTML; the "Cited by" links appear only after the fetch succeeds. */
(function () {
  var MIN_CITES = 100;
  if (!window.fetch || !document.querySelector("[data-stat], [data-hf], .paper[data-scholar]")) return;
  var each = function (sel, f) { Array.prototype.forEach.call(document.querySelectorAll(sel), f); };
  var fmt = function (n) { return n.toLocaleString("en-US"); };
  fetch("/assets/data/stats.json", { cache: "no-cache" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d) return;
      each("[data-stat]", function (el) {
        var v = el.getAttribute("data-stat").split(".").reduce(function (o, k) { return o && o[k]; }, d);
        if (typeof v === "number") el.textContent = fmt(v) + (el.getAttribute("data-suffix") || "");
      });
      each("[data-hf]", function (el) {
        var h = d.hf && d.hf[el.getAttribute("data-hf")];
        if (h && typeof h.downloads === "number") el.textContent = fmt(h.downloads) + " downloads";
      });
      var papers = (d.scholar && d.scholar.papers) || {};
      each(".paper[data-scholar]", function (el) {
        var p = papers[el.getAttribute("data-scholar")];
        if (!p || p.citations < MIN_CITES) return;
        var row = el.querySelector(".paper-links");
        if (!row) { row = document.createElement("div"); row.className = "paper-links"; el.appendChild(row); }
        var a = document.createElement("a");
        a.href = p.cites ? "https://scholar.google.com/scholar?cites=" + p.cites : "https://scholar.google.com/citations?user=g0xeSH8AAAAJ";
        a.target = "_blank";
        a.className = "cites";
        a.textContent = "Cited by " + fmt(p.citations);
        row.appendChild(a);
      });
    })
    .catch(function () {});
})();

/* Research pyramid: the layers rise from the base when the figure scrolls into view. */
(function () {
  var pyr = document.querySelector(".pyr");
  if (!pyr || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  pyr.classList.add("pre");
  new IntersectionObserver(function (entries, io) {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    requestAnimationFrame(function () { pyr.classList.add("in"); });
    setTimeout(function () { pyr.classList.remove("pre", "in"); }, 1400);
  }, { rootMargin: "0px 0px -12% 0px" }).observe(pyr);
})();

/* Tooltips: any element with data-tip shows its text above itself on hover or keyboard focus. */
(function () {
  if (!window.matchMedia("(hover: hover)").matches) return;
  var tip = null;
  function hide() { if (tip) tip.hidden = true; }
  function show(e) {
    var el = e.target.closest && e.target.closest("[data-tip]");
    if (!el) return;
    if (!tip) {
      tip = document.createElement("div");
      tip.className = "tip";
      tip.setAttribute("role", "tooltip");
      document.body.appendChild(tip);
    }
    tip.textContent = el.getAttribute("data-tip");
    tip.hidden = false;
    var r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    var x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), document.documentElement.clientWidth - w - 8);
    var y = r.top - h - 8 < 72 ? r.bottom + 8 : r.top - h - 8;
    tip.style.left = x + window.scrollX + "px";
    tip.style.top = y + window.scrollY + "px";
  }
  document.addEventListener("mouseover", show);
  document.addEventListener("focusin", show);
  document.addEventListener("mouseout", function (e) { if (e.target.closest && e.target.closest("[data-tip]")) hide(); });
  document.addEventListener("focusout", hide);
  window.addEventListener("scroll", hide, { passive: true });
})();
