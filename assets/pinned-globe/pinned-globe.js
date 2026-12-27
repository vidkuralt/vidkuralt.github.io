/* The Pinned Globe: draws places.json on a globe. No map service, no tracking, no tiles.
   places.json is refreshed daily by scripts/update_pinned_globe.py */
(function () {
  "use strict";

  var COLOR = { sea: "#eceef5", land: "#cdd0d8", visited: "#31316b", open: "#4f50a3", border: "#ffffff", pin: "#ffc53d", picked: "#e5383b" };
  var HOME = { lon: 14.5, lat: 46, k: 1 };
  var MAX_K = 600;
  var RAD = Math.PI / 180;

  var root = document.getElementById("pinned-globe");
  var canvas = document.getElementById("pg-canvas");
  var list = document.getElementById("pg-list");
  var sum = document.getElementById("pg-sum");
  var ctx = canvas.getContext("2d");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  var projection = globeLib.geoOrthographic().clipAngle(90);
  var path = globeLib.geoPath(projection, ctx);

  var view = { lon: HOME.lon, lat: HOME.lat, k: HOME.k };
  var width = 0, height = 0, base = 1;
  var shapes = [], places = [], visited = {}, open = null, picked = null, hovered = null;
  var frame = 0, flight = 0;

  // ---------- drawing ----------
  function redraw() {
    if (!frame) frame = requestAnimationFrame(function () { frame = 0; draw(); });
  }

  function apply() {
    view.k = Math.max(0.8, Math.min(MAX_K, view.k));
    view.lat = Math.max(-89, Math.min(89, view.lat));
    view.lon = ((view.lon + 540) % 360) - 180;
    projection.rotate([-view.lon, -view.lat]).scale(base * view.k).translate([width / 2, height / 2])
      .clipExtent([[-20, -20], [width + 20, height + 20]]);
  }

  function draw() {
    if (!width) return;
    apply();
    var R = base * view.k, half = Math.hypot(width, height) / 2;
    var reach = R > half ? Math.asin(half / R) : Math.PI / 2;
    var centre = [view.lon, view.lat];

    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, R, 0, 2 * Math.PI);
    ctx.fillStyle = COLOR.sea;
    ctx.fill();

    ctx.lineJoin = "round";
    ctx.strokeStyle = COLOR.border;
    ctx.lineWidth = view.k < 4 ? 0.6 : 1.2;
    shapes.forEach(function (s) {
      if (globeLib.geoDistance(centre, s.centre) > reach + s.radius) return;
      ctx.beginPath();
      path(s.shape);
      ctx.fillStyle = !visited[s.name] ? COLOR.land : s.name === open ? COLOR.open : COLOR.visited;
      ctx.fill();
      ctx.stroke();
    });

    var size = Math.min(5.5, 1.9 + Math.log(view.k + 0.2) * 0.85);
    var shown = [];
    places.forEach(function (p) {
      p.xy = null;
      if (globeLib.geoDistance(centre, [p.lon, p.lat]) > reach) return;
      p.xy = projection([p.lon, p.lat]);
      if (p.xy) shown.push(p);
    });
    ctx.lineWidth = view.k < 4 ? 0.5 : 1.2;
    ctx.strokeStyle = COLOR.visited;
    ctx.fillStyle = COLOR.pin;
    shown.forEach(function (p) { dot(p, size); });
    if (picked && picked.xy) {
      ctx.fillStyle = COLOR.picked;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      dot(picked, size + 2.5);
    }
    label(shown, size);
  }

  function dot(p, r) {
    ctx.beginPath();
    ctx.arc(p.xy[0], p.xy[1], r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }

  // Names appear when zoomed in, as many as fit without overlapping
  function label(shown, size) {
    var taken = [];
    function put(p, strong) {
      ctx.font = (strong ? "bold 15px " : "13px ") + '-apple-system, "Segoe UI", Roboto, Arial, sans-serif';
      var w = ctx.measureText(p.name).width, gap = size + (strong ? 7 : 4);
      var spots = [[p.xy[0] + gap, p.xy[1]], [p.xy[0] - gap - w, p.xy[1]], [p.xy[0] - w / 2, p.xy[1] - gap - 7], [p.xy[0] - w / 2, p.xy[1] + gap + 7]];
      for (var i = 0; i < spots.length; i++) {
        var x = spots[i][0], y = spots[i][1];
        var box = [x - 3, y - 9, x + w + 3, y + 9];
        var clear = box[0] > 0 && box[2] < width && box[1] > 0 && box[3] < height &&
          !taken.some(function (t) { return box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]; });
        if (!clear && !(strong && i === spots.length - 1)) continue;
        taken.push(box);
        ctx.lineWidth = 4;
        ctx.strokeStyle = COLOR.visited;
        ctx.strokeText(p.name, x, y);
        ctx.fillStyle = "#fff";
        ctx.fillText(p.name, x, y);
        return;
      }
    }
    ctx.textBaseline = "middle";
    if (picked && picked.xy) put(picked, true);
    if (hovered && hovered !== picked && hovered.xy) put(hovered, true);
    if (view.k < 5) return;
    shown.forEach(function (p) { taken.push([p.xy[0] - size, p.xy[1] - size, p.xy[0] + size, p.xy[1] + size]); });
    shown.forEach(function (p) { if (p !== picked && p !== hovered) put(p, false); });
  }

  // ---------- moving around ----------
  function fly(to) {
    cancelAnimationFrame(flight);
    var from = { lon: view.lon, lat: view.lat, k: view.k };
    var turn = ((to.lon - from.lon + 540) % 360) - 180;
    var a = Math.log(from.k), b = Math.log(to.k);
    var far = globeLib.geoDistance([from.lon, from.lat], [to.lon, to.lat]);
    // Pull back on the way when the two spots are too far apart to see at once
    var dip = Math.max(0, Math.min(a, b) - Math.log(Math.max(1, 0.8 / (far + 0.001))));
    var time = calm.matches ? 0 : 600 + Math.min(900, dip * 200 + far * 300), start = null;
    function step(now) {
      if (start === null) start = now;
      var t = time ? Math.min(1, (now - start) / time) : 1;
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
      view.lon = from.lon + turn * e;
      view.lat = from.lat + (to.lat - from.lat) * e;
      view.k = Math.exp(a + (b - a) * e - dip * Math.sin(Math.PI * e));
      redraw();
      if (t < 1) flight = requestAnimationFrame(step);
    }
    flight = requestAnimationFrame(step);
  }

  function fit(group) {
    var lons = group.map(function (p) { return p.lon; }), lats = group.map(function (p) { return p.lat; });
    var w = Math.min.apply(0, lons), e = Math.max.apply(0, lons), s = Math.min.apply(0, lats), n = Math.max.apply(0, lats);
    var lat = (s + n) / 2;
    var wide = Math.max(1.5, e - w) * RAD * Math.cos(lat * RAD), tall = Math.max(1.5, n - s) * RAD;
    fly({ lon: (w + e) / 2, lat: lat, k: 0.8 * Math.min(width / wide, height / tall) / base });
  }

  // Zoom while keeping the spot under the pointer where it is
  function zoom(factor, x, y) {
    cancelAnimationFrame(flight);
    var before = view.k * factor > 1.5 && projection.invert([x, y]);
    view.k *= factor;
    apply();
    var after = before && projection.invert([x, y]);
    if (after && !isNaN(before[0]) && !isNaN(after[0])) {
      view.lon += ((before[0] - after[0] + 540) % 360) - 180;
      view.lat += before[1] - after[1];
    }
    redraw();
  }

  function pan(dx, dy) {
    var deg = 1 / RAD / (base * view.k);
    view.lon -= dx * deg / Math.max(0.3, Math.cos(view.lat * RAD));
    view.lat += dy * deg;
    redraw();
  }

  function nearest(x, y, limit) {
    var best = null;
    places.forEach(function (p) {
      if (!p.xy) return;
      var d = Math.hypot(p.xy[0] - x, p.xy[1] - y);
      if (d < limit) { limit = d; best = p; }
    });
    return best;
  }

  function pick(p, move) {
    picked = p;
    list.querySelectorAll("li button").forEach(function (b) {
      var on = !!p && b.place === p;
      b.setAttribute("aria-current", on);
      if (on) {
        b.closest("details").open = true;
        // Scroll only the list itself, never the page
        if (list.scrollHeight > list.clientHeight) list.scrollTop += b.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2;
      }
    });
    if (p && move) fly({ lon: p.lon, lat: p.lat, k: Math.max(view.k, 40) });
    redraw();
  }

  var fingers = {}, moved = 0, spread = 0;
  function at(e) {
    var r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  canvas.addEventListener("pointerdown", function (e) {
    cancelAnimationFrame(flight);
    canvas.setPointerCapture(e.pointerId);
    if (!Object.keys(fingers).length) moved = 0;
    fingers[e.pointerId] = at(e);
    spread = 0;
    canvas.classList.add("is-dragging");
  });

  canvas.addEventListener("pointermove", function (e) {
    var xy = at(e), old = fingers[e.pointerId], ids = Object.keys(fingers);
    if (!old) {
      var over = nearest(xy[0], xy[1], 14);
      canvas.classList.toggle("is-over", !!over);
      if (over !== hovered) { hovered = over; redraw(); }
      return;
    }
    moved += Math.hypot(xy[0] - old[0], xy[1] - old[1]);
    fingers[e.pointerId] = xy;
    pan((xy[0] - old[0]) / ids.length, (xy[1] - old[1]) / ids.length);
    if (ids.length === 2) {
      var a = fingers[ids[0]], b = fingers[ids[1]], now = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (spread) zoom(now / spread, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      spread = now;
    }
  });

  function lift(e) {
    if (!fingers[e.pointerId]) return;
    var xy = at(e);
    delete fingers[e.pointerId];
    spread = 0;
    if (Object.keys(fingers).length) return;
    canvas.classList.remove("is-dragging");
    if (e.type === "pointerup" && moved < 6) pick(nearest(xy[0], xy[1], e.pointerType === "mouse" ? 14 : 26), false);
  }
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener("pointerleave", function () { if (hovered) { hovered = null; redraw(); } });

  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    var xy = at(e), lines = e.deltaMode === 1 ? 30 : 1;
    zoom(Math.exp(-Math.max(-150, Math.min(150, e.deltaY * lines)) * (e.ctrlKey ? 0.01 : 0.0025)), xy[0], xy[1]);
  }, { passive: false });

  canvas.addEventListener("keydown", function (e) {
    var move = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (move) pan(move[0], move[1]);
    else if (e.key === "+" || e.key === "=") zoom(1.5, width / 2, height / 2);
    else if (e.key === "-") zoom(1 / 1.5, width / 2, height / 2);
    else return;
    e.preventDefault();
  });

  function step(factor) {
    return function () { fly({ lon: view.lon, lat: view.lat, k: Math.max(0.8, Math.min(MAX_K, view.k * factor)) }); };
  }
  document.getElementById("pg-in").onclick = step(2.2);
  document.getElementById("pg-out").onclick = step(1 / 2.2);
  document.getElementById("pg-reset").onclick = function () { 
    pick(null);
    list.querySelectorAll("details[open]").forEach(function (d) { d.open = false; });
    fly(HOME);
  };

  // ---------- list ----------
  function show(data) {
    var groups = {};
    places = data;
    visited = {};
    open = picked = hovered = null;
    places.forEach(function (p) {
      visited[p.country] = true;
      (groups[p.country] = groups[p.country] || []).push(p);
    });
    var names = Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length || a.localeCompare(b); });
    sum.textContent = places.length + " places in " + names.length + " countries.";
    list.textContent = "";
    names.forEach(function (name) {
      var box = document.createElement("details"), head = document.createElement("summary");
      var count = document.createElement("span"), ul = document.createElement("ul");
      box.name = "pg-country"; // opening one country closes the other
      head.textContent = name;
      count.className = "pg__count";
      count.textContent = groups[name].length;
      head.appendChild(count);
      box.addEventListener("toggle", function () {
        if (box.open) open = name;
        else if (open === name) open = null;
        redraw();
      });
      head.addEventListener("click", function () { if (!box.open) fit(groups[name]); });
      groups[name].sort(function (a, b) { return a.name.localeCompare(b.name, "sl"); }).forEach(function (p) {
        var li = document.createElement("li"), b = document.createElement("button");
        b.type = "button";
        b.textContent = p.name;
        b.place = p;
        b.onclick = function () { pick(p, true); };
        li.appendChild(b);
        ul.appendChild(li);
      });
      box.appendChild(head);
      box.appendChild(ul);
      list.appendChild(box);
    });
    redraw();
  }

  function load(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(r.status + " " + url);
      return r.json();
    });
  }

  function resize() {
    var r = canvas.parentNode.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    width = r.width;
    height = r.height;
    base = Math.min(width, height) / 2 - 2;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }
  new ResizeObserver(resize).observe(canvas.parentNode);

  Promise.all([load(root.dataset.assets + "world.json"), load(root.dataset.assets + "places.json")]).then(function (got) {
    shapes = globeLib.feature(got[0], got[0].objects.countries).features.filter(function (f) { return f.geometry; }).map(function (f) {
      var centre = globeLib.geoCentroid(f), radius = 0;
      var polygons = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      polygons.forEach(function (p) {
        p[0].forEach(function (c) { radius = Math.max(radius, globeLib.geoDistance(centre, c)); });
      });
      return { name: f.properties.name, shape: f, centre: centre, radius: radius };
    });
    show(got[1]);
    // The daily update lands in the repository before GitHub rebuilds the site, so ask there too
    load(root.dataset.live).then(function (live) {
      if (live.length && JSON.stringify(live) !== JSON.stringify(got[1])) show(live);
    }).catch(function () { /* the copy on this site is good enough */ });
  }).catch(function (e) {
    sum.textContent = "The places did not load. Reload the page to try again.";
    console.error(e);
  });
})();
