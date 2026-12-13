(function () {
  "use strict";

  var SVG = "http://www.w3.org/2000/svg";
  function el(tag, attrs, parent) {
    var n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function tabs(host, labels, onPick) {
    var buttons = labels.map(function (label, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.addEventListener("click", function () { pick(i); });
      host.appendChild(b);
      return b;
    });
    function pick(i) {
      buttons.forEach(function (b, j) { b.setAttribute("aria-pressed", String(i === j)); });
      onPick(i);
    }
    pick(0);
  }

  function results() {
    var host = document.getElementById("results-bars");
    if (!host) return;
    var rows = [
      ["ProofEvolve", [71.2, 53.3, 49.0, 57.8], true],
      ["LEAP", [64.7, 36.7, 50.0, 50.5]],
      ["Hilbert", [55.5, 33.3, 49.0, 45.9]],
      ["AxProver", [54.3, 10.0, 47.0, 37.1]],
      ["Aristotle", [45.0, 13.3, 40.0, 32.8]],
      ["ReAct", [35.0, 15.0, 27.0, 25.7]]
    ];
    var cells = rows.map(function (r) {
      var name = document.createElement("div");
      name.className = "name" + (r[2] ? " ours" : "");
      name.textContent = r[0];
      var track = document.createElement("div");
      track.className = "track" + (r[2] ? " ours" : "");
      track.innerHTML = '<div class="fill"></div><div class="val"></div>';
      host.appendChild(name);
      host.appendChild(track);
      return { fill: track.firstChild, val: track.lastChild, v: r[1] };
    });
    tabs(document.getElementById("results-tabs"), ["Average", "PutnamBench", "IMO-LeanProofBench", "CombiBench"], function (k) {
      var idx = [3, 0, 1, 2][k];
      cells.forEach(function (c) {
        var v = c.v[idx];
        c.fill.style.width = v + "%";
        c.val.style.left = v + "%";
        c.val.textContent = v.toFixed(1);
      });
    });
  }

  function closure() {
    var svg = document.getElementById("closure-svg");
    if (!svg) return;
    var N = {
      root: { label: "theorem", x: 360, y: 40 },
      a: { label: "lemma 1", x: 90, y: 182, leaf: true },
      b: { label: "lemma 2", x: 210, y: 182 },
      c: { label: "lemma 3", x: 330, y: 182, leaf: true },
      b1: { label: "lemma 2.1", x: 150, y: 306, leaf: true },
      b2: { label: "lemma 2.2", x: 270, y: 306, leaf: true },
      d: { label: "lemma 4", x: 480, y: 182, leaf: true },
      e: { label: "lemma 5", x: 600, y: 182, leaf: true }
    };
    Object.keys(N).forEach(function (k) { N[k].h = N[k].leaf ? 30 : 44; N[k].w = k === "root" ? 112 : 96; });
    var J = [
      { id: "r1", from: "root", to: ["a", "b", "c"], x: 210, y: 112, label: "route 1 (AND)", side: "end" },
      { id: "r2", from: "root", to: ["d", "e"], x: 540, y: 112, label: "route 2 (AND)", side: "start" },
      { id: "rb", from: "b", to: ["b1", "b2"], x: 210, y: 246, label: "AND", side: "end" }
    ];
    var proved = {};
    var edges = [], juncs = {}, nodes = {};
    J.forEach(function (j) {
      var f = N[j.from];
      edges.push({ j: j.id, path: el("path", { class: "edge", d: "M" + f.x + " " + (f.y + f.h / 2) + " L" + j.x + " " + j.y }, svg) });
      j.to.forEach(function (t) {
        edges.push({ j: j.id, path: el("path", { class: "edge", d: "M" + j.x + " " + j.y + " L" + N[t].x + " " + (N[t].y - N[t].h / 2) }, svg) });
      });
    });
    J.forEach(function (j) {
      juncs[j.id] = el("circle", { class: "junction", cx: j.x, cy: j.y, r: 5 }, svg);
      var t = el("text", { class: "route", x: j.x + (j.side === "end" ? -9 : 9), y: j.y - 5, "text-anchor": j.side }, svg);
      t.textContent = j.label;
    });
    var or = el("text", { class: "route", x: 424, y: 44 }, svg);
    or.textContent = "routes 1 and 2 are alternatives (OR)";
    Object.keys(N).forEach(function (k) {
      var n = N[k];
      var g = el("g", { class: "node" + (n.leaf ? " leaf" : ""), transform: "translate(" + (n.x - n.w / 2) + "," + (n.y - n.h / 2) + ")" }, svg);
      el("rect", { width: n.w, height: n.h, rx: 8 }, g);
      var t = el("text", { x: n.w / 2, y: n.leaf ? 15 : 15 }, g);
      t.textContent = n.label;
      var v = n.leaf ? null : el("text", { class: "val", x: n.w / 2, y: 32 }, g);
      nodes[k] = { g: g, v: v, t: t };
      if (n.leaf) {
        g.setAttribute("tabindex", "0");
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", n.label);
        var toggle = function () { proved[k] = !proved[k]; update(); };
        g.addEventListener("click", toggle);
        g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
      }
    });

    function closedSet() {
      var c = {};
      Object.keys(N).forEach(function (k) { if (N[k].leaf && proved[k]) c[k] = true; });
      var changed = true;
      while (changed) {
        changed = false;
        J.forEach(function (j) {
          if (!c[j.from] && j.to.every(function (t) { return c[t]; })) { c[j.from] = true; changed = true; }
        });
      }
      return c;
    }
    function rho(k, c) {
      if (c[k]) return 1;
      var out = J.filter(function (j) { return j.from === k; });
      if (!out.length) return 0;
      return Math.max.apply(null, out.map(function (j) {
        return j.to.reduce(function (s, t) { return s + rho(t, c); }, 0) / j.to.length;
      }));
    }
    function update() {
      var c = closedSet();
      Object.keys(N).forEach(function (k) {
        nodes[k].g.classList.toggle("closed", !!c[k]);
        nodes[k].t.textContent = (c[k] ? "✓ " : "") + N[k].label;
        if (N[k].leaf) nodes[k].g.setAttribute("aria-pressed", String(!!proved[k]));
        else nodes[k].v.textContent = "ρ = " + rho(k, c).toFixed(2);
      });
      J.forEach(function (j) {
        var done = !!c[j.from] && j.to.every(function (t) { return c[t]; });
        juncs[j.id].classList.toggle("done", done);
        edges.forEach(function (e) { if (e.j === j.id) e.path.classList.toggle("done", done); });
      });
      var r = rho("root", c);
      document.getElementById("closure-rho").textContent = r.toFixed(2);
      document.getElementById("closure-rho-bar").style.width = (100 * r) + "%";
      document.getElementById("closure-binary").textContent = c.root ? "1" : "0";
      document.getElementById("closure-binary-bar").style.width = c.root ? "100%" : "0";
    }
    document.getElementById("closure-reset").addEventListener("click", function () { proved = {}; update(); });
    update();
  }

  var KW = /\b(theorem|lemma|def|abbrev|structure|where|have|show|from|fun|by|let|in|at|with|match|if|then|else|calc|obtain|suffices|open)\b/g;
  var TAC = /\b(intro|intros|rintro|exact|exacts|apply|refine|rcases|cases|induction|simp|simpa|simp_all|omega|linarith|nlinarith|positivity|norm_num|ring|ring_nf|field_simp|constructor|use|exists|aesop|decide|rw|rwa|unfold|ext|funext|congr|gcongr|push_cast|interval_cases|by_contra|exfalso|contradiction|specialize|subst|nth_rewrite|filter_upwards|refine'|left|right|trivial|assumption|split_ifs|by_cases|tauto|norm_cast|zify|qify|push_neg|choose|lift|set|clear|revert|generalize|rfl)\b/g;
  function highlight(line) {
    var i = line.indexOf("--");
    var code = i >= 0 ? line.slice(0, i) : line, cm = i >= 0 ? line.slice(i) : "";
    code = esc(code).replace(KW, '<span class="kw">$1</span>').replace(TAC, '<span class="tac">$1</span>');
    return code + (cm ? '<span class="cm">' + esc(cm) + "</span>" : "");
  }
  function leanBlock(lines, cls) {
    var pre = document.createElement("pre");
    pre.className = "lean " + cls;
    pre.innerHTML = lines.map(function (l, i) {
      return '<span class="ln" data-n="' + (i + 1) + '">' + (highlight(l) || " ") + "</span>";
    }).join("");
    return pre;
  }

  function cases() {
    var host = document.getElementById("case-view");
    if (!host || !window.PE_CASES) return;
    var data = window.PE_CASES;
    tabs(document.getElementById("case-tabs"), data.map(function (c) { return c.id; }), function (k) {
      var c = data[k];
      host.innerHTML = "";
      var head = document.createElement("div");
      head.className = "case-head";
      head.innerHTML = '<div><span class="name">' + esc(c.id) + '</span><span class="tag">' + esc(c.bench + (c.split ? " · " + c.split : "")) +
        '</span></div><div class="check">✓ Checked by the Lean kernel · axioms: ' + esc(c.axioms.join(", ")) + "</div>";
      host.appendChild(head);
      host.insertAdjacentHTML("beforeend", '<div class="case-label">Problem</div><div class="case-problem">' + c.problem + "</div>");
      host.insertAdjacentHTML("beforeend", '<div class="case-label">Lean statement</div>');
      host.appendChild(leanBlock(c.statement.split("\n"), "statement"));
      if (c.defs) {
        var det = document.createElement("details");
        det.className = "defs";
        det.innerHTML = "<summary>Definitions used in the statement</summary>";
        det.appendChild(leanBlock(c.defs.split("\n"), "statement"));
        host.appendChild(det);
      }
      var grid = document.createElement("div");
      grid.className = "case-grid";
      var left = document.createElement("div");
      var right = document.createElement("div");
      left.innerHTML = '<div class="case-label">Subgoals</div>';
      right.innerHTML = '<div class="case-label">Proof</div>';
      var list = document.createElement("div");
      list.className = "subgoals";
      var pre = leanBlock(c.proof, "proof");
      var lines = pre.querySelectorAll(".ln");
      var top = Math.min.apply(null, c.outline.map(function (o) { return o.depth; }));
      var buttons = [];
      c.outline.filter(function (o) { return o.depth <= top + 2; }).forEach(function (o) {
        var b = document.createElement("button");
        b.type = "button";
        b.style.paddingLeft = (0.45 + (o.depth - top) * 0.45) + "rem";
        b.innerHTML = "<code>" + esc(o.name) + "</code>" + (o.stmt ? '<span class="stmt">' + esc(o.stmt) + "</span>" : "");
        b.addEventListener("click", function () {
          buttons.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
          lines.forEach(function (ln, i) { ln.classList.toggle("hl", i >= o.start && i <= o.end); });
          pre.scrollTop = Math.max(0, lines[o.start].offsetTop - 24);
        });
        buttons.push(b);
        list.appendChild(b);
      });
      left.appendChild(list);
      right.appendChild(pre);
      grid.appendChild(left);
      grid.appendChild(right);
      host.appendChild(grid);
    });
  }

  function copy() {
    document.querySelectorAll("button.copy[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () {
        var text = document.querySelector(b.getAttribute("data-copy")).textContent;
        var done = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy"; }, 1500); };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(done, function () {});
        } else {
          var area = document.createElement("textarea");
          area.value = text;
          document.body.appendChild(area);
          area.select();
          document.execCommand("copy");
          area.remove();
          done();
        }
      });
    });
  }

  function start() { results(); closure(); cases(); copy(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
