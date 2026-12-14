/*!
 * Bookloop - vintage old-bookstore 3D intro (Three.js, no build step)
 *
 * Add ONE line inside <head> of your index.html (before your other scripts):
 *     <script src="bookloop-intro.js"></script>
 *
 * Plays once per browser tab (sessionStorage). Add ?intro=1 to the URL to replay.
 * Skips itself for: reduced-motion users, Data Saver / 2G, no WebGL, slow devices,
 * or if Three.js cannot be loaded. Visitors can always press Skip (or Esc).
 * Fires window event "bookloop:intro-end" when finished.
 */
(function () {
  'use strict';

  var CONFIG = {
    three: 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js',
    title: 'Bookloop',
    tagline: 'Old books. New readers.',
    playOnce: true,
    storageKey: 'bookloopIntroSeen',
    loadTimeoutMs: 9000
  };

  // Timeline (seconds)
  var T = {
    door0: 0.5, door1: 2.3,      // shop door swings open
    walk0: 1.0, walk1: 8.0,      // walk in and down the aisle
    cover0: 6.6, cover1: 8.2,    // the special book opens
    glow0: 7.0, glow1: 9.2,      // golden glow rises
    title: 8.0,                  // brand title fades in
    exit: 10.6                   // overlay dissolves into the website
  };

  var doc = document, html = doc.documentElement;
  var root, rafStop = null, finished = false, cancelled = false, prevOverflow = '';

  // ---------------------------------------------------------------- guards
  var qs = location.search || '';
  var force = /[?&]intro=1(&|$)/.test(qs);
  var seen = false;
  try { seen = sessionStorage.getItem(CONFIG.storageKey) === '1'; } catch (e) {}
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var conn = navigator.connection || {};
  var lowData = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');

  if (!force && (reduce || lowData || (CONFIG.playOnce && seen))) { announce(); return; }
  try { sessionStorage.setItem(CONFIG.storageKey, '1'); } catch (e) {}

  buildOverlay();
  loadThree().then(function (THREE) {
    if (cancelled) return;
    try { run(THREE); } catch (err) { console.warn('[bookloop-intro]', err); finish(true); }
  }).catch(function (err) { console.warn('[bookloop-intro] three.js failed to load', err); finish(true); });

  // ---------------------------------------------------------------- overlay
  function buildOverlay() {
    var css = [
      '#bl-intro{position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483000;background:#0b0603;overflow:hidden;opacity:1;transition:opacity 1.2s ease;font-family:"Playfair Display",Georgia,"Times New Roman",serif;-webkit-tap-highlight-color:transparent}',
      '#bl-intro.bl-out{opacity:0;pointer-events:none}',
      '#bl-intro canvas{position:absolute;top:0;left:0;width:100%;height:100%;display:block}',
      '#bl-intro .bl-fill{position:absolute;top:0;left:0;right:0;bottom:0;pointer-events:none}',
      '#bl-intro .bl-tint{background:rgba(150,95,35,.15)}',
      '#bl-intro .bl-vig{background:radial-gradient(ellipse at center,rgba(0,0,0,0) 42%,rgba(8,4,0,.78) 100%)}',
      '#bl-intro .bl-grain{top:-60px;left:-60px;right:-60px;bottom:-60px;opacity:.17;background-image:url("data:image/svg+xml;utf8,<svg xmlns=\'http://www.w3.org/2000/svg\' width=\'160\' height=\'160\'><filter id=\'n\'><feTurbulence type=\'fractalNoise\' baseFrequency=\'.85\' numOctaves=\'2\' stitchTiles=\'stitch\'/><feColorMatrix values=\'0 0 0 0 1  0 0 0 0 .86  0 0 0 0 .62  0 0 0 .9 0\'/></filter><rect width=\'100%\' height=\'100%\' filter=\'url(%23n)\'/></svg>");animation:bl-grain .9s steps(1) infinite}',
      '@keyframes bl-grain{0%{transform:translate(0,0)}25%{transform:translate(-34px,22px)}50%{transform:translate(24px,-40px)}75%{transform:translate(-12px,-24px)}100%{transform:translate(0,0)}}',
      '#bl-intro .bl-bar{position:absolute;left:0;right:0;height:0;background:#000;pointer-events:none}',
      '@media (min-aspect-ratio:3/2){#bl-intro .bl-bar{height:6vh}#bl-intro .bl-bar.b{bottom:0}#bl-intro .bl-bar.t{top:0}}',
      '#bl-intro .bl-fade{background:#0b0603;animation:bl-fadein 1.2s ease .1s forwards}',
      '@keyframes bl-fadein{to{opacity:0}}',
      '#bl-intro .bl-title{position:absolute;left:0;right:0;top:13%;text-align:center;color:#f1d79a;opacity:0;transform:translateY(12px);transition:opacity 1.4s ease,transform 1.4s ease;pointer-events:none;text-shadow:0 2px 28px rgba(0,0,0,.9)}',
      '#bl-intro .bl-title.bl-show{opacity:1;transform:none}',
      '#bl-intro .bl-title b{display:block;font-weight:700;font-size:clamp(38px,9vw,96px);letter-spacing:.14em;text-transform:uppercase;padding-left:.14em}',
      '#bl-intro .bl-title i{display:block;margin-top:.7em;font-style:normal;font-size:clamp(12px,2.3vw,22px);letter-spacing:.32em;text-transform:uppercase;color:#d6b97e;padding-left:.32em}',
      '#bl-intro .bl-load{position:absolute;left:0;right:0;top:50%;margin-top:-1em;text-align:center;color:#9c7f50;letter-spacing:.35em;text-transform:uppercase;font-size:12px;animation:bl-pulse 1.4s ease-in-out infinite;pointer-events:none}',
      '@keyframes bl-pulse{50%{opacity:.35}}',
      '#bl-intro .bl-skip{position:absolute;right:16px;bottom:16px;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));min-width:88px;min-height:44px;padding:0 20px;background:rgba(15,8,2,.55);color:#f1d79a;border:1px solid rgba(241,215,154,.55);border-radius:999px;font:600 13px/1 Georgia,serif;letter-spacing:.2em;text-transform:uppercase;cursor:pointer;-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}',
      '#bl-intro .bl-skip:hover,#bl-intro .bl-skip:focus-visible{background:rgba(241,215,154,.18);outline:none}'
    ].join('');
    var style = doc.createElement('style');
    style.id = 'bl-intro-css';
    style.appendChild(doc.createTextNode(css));
    (doc.head || html).appendChild(style);

    root = doc.createElement('div');
    root.id = 'bl-intro';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', CONFIG.title + ' intro animation');
    root.innerHTML =
      '<div class="bl-fill bl-tint"></div><div class="bl-fill bl-grain"></div><div class="bl-fill bl-vig"></div>' +
      '<div class="bl-bar t"></div><div class="bl-bar b"></div>' +
      '<div class="bl-title" aria-hidden="true"><b></b><i></i></div>' +
      '<div class="bl-fill bl-fade"></div>' +
      '<div class="bl-load">Opening the shop</div>' +
      '<button type="button" class="bl-skip" aria-label="Skip intro">Skip</button>';
    root.querySelector('.bl-title b').textContent = CONFIG.title;
    root.querySelector('.bl-title i').textContent = CONFIG.tagline;
    html.appendChild(root);

    prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';

    root.querySelector('.bl-skip').addEventListener('click', function () { finish(false); });
    root.querySelector('.bl-skip').addEventListener('touchend', function (e) { e.preventDefault(); finish(false); });
    doc.addEventListener('keydown', onKey);
    setTimeout(function () { if (!finished && !window.__blStarted) finish(true); }, CONFIG.loadTimeoutMs);
  }

  function onKey(e) { if (e.key === 'Escape' || e.key === 'Esc') finish(false); }

  function finish(instant) {
    if (finished) return;
    finished = true; cancelled = true;
    doc.removeEventListener('keydown', onKey);
    if (rafStop) { try { rafStop(); } catch (e) {} }
    html.style.overflow = prevOverflow;
    if (root) {
      if (instant) { remove(); }
      else { root.classList.add('bl-out'); setTimeout(remove, 1300); }
    }
    announce();
  }
  function remove() {
    if (root && root.parentNode) root.parentNode.removeChild(root);
    var s = doc.getElementById('bl-intro-css'); if (s && s.parentNode) s.parentNode.removeChild(s);
  }
  function announce() { try { window.dispatchEvent(new Event('bookloop:intro-end')); } catch (e) {} }

  function loadThree() {
    return import(/* webpackIgnore: true */ CONFIG.three);
  }

  // ---------------------------------------------------------------- helpers
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------------------------------------------------------------- scene
  function run(THREE) {
    var coarse = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
    var dpr = window.devicePixelRatio || 1;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !coarse && dpr < 2, powerPreference: 'high-performance' });
    } catch (e) { return finish(true); }
    window.__blStarted = true;

    var pixelRatio = Math.min(dpr, coarse ? 1.5 : 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    root.insertBefore(renderer.domElement, root.firstChild);
    var loadEl = root.querySelector('.bl-load'); if (loadEl) loadEl.style.display = 'none';
    renderer.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); finish(false); });

    var rand = mulberry32(20240713);
    function R(a, b) { return a + (b - a) * rand(); }
    var maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

    function canvasTex(w, h, draw, rep) {
      var c = doc.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); draw(g, w, h);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
      return t;
    }
    function noise(g, w, h, n, a) {
      for (var i = 0; i < n; i++) { g.fillStyle = 'rgba(' + (rand() < .5 ? '0,0,0,' : '255,230,180,') + (rand() * a) + ')'; g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
    }

    // ---- constants
    var HALF = 1.25, LEN = 20, H = 3.3, ROWS = 6, GAP = 0.5, ROW0 = 0.22;
    var WALL_Z = -24, BOOK_Z = -21.9, Z0 = 3.0, Z2 = -19.3;

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0d0805);
    scene.fog = new THREE.FogExp2(0x2b180a, 0.062);
    var camera = new THREE.PerspectiveCamera(60, 1, 0.08, 45);

    // ---- lights (kept to 5 point lights for mobile)
    scene.add(new THREE.HemisphereLight(0xffd9a0, 0x1a0e06, 0.55));
    var lamps = [-4, -11, -18];
    lamps.forEach(function (z) {
      var l = new THREE.PointLight(0xffb45e, 15, 0, 2); l.position.set(0, H - 0.75, z); scene.add(l);
    });
    var lantern = new THREE.PointLight(0xffb060, 9, 0, 2); lantern.position.set(1.5, 2.1, 0.9); scene.add(lantern);
    var bookLight = new THREE.PointLight(0xffd58a, 0, 0, 2); bookLight.position.set(0, 1.25, BOOK_Z); scene.add(bookLight);

    // ---- textures
    var glowTex = canvasTex(128, 128, function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    var shaftTex = canvasTex(64, 256, function (g, w, h) {
      var gv = g.createLinearGradient(0, 0, 0, h); gv.addColorStop(0, 'rgba(255,255,255,0)'); gv.addColorStop(.25, 'rgba(255,255,255,.9)'); gv.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gv; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-in';
      var gh = g.createLinearGradient(0, 0, w, 0); gh.addColorStop(0, 'rgba(0,0,0,0)'); gh.addColorStop(.5, 'rgba(0,0,0,1)'); gh.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gh; g.fillRect(0, 0, w, h);
    });
    var floorTex = canvasTex(256, 256, function (g, w, h) {
      var pw = w / 6;
      for (var i = 0; i < 6; i++) {
        var l = 20 + rand() * 9; g.fillStyle = 'hsl(' + (24 + rand() * 6) + ',45%,' + l + '%)'; g.fillRect(i * pw, 0, pw, h);
        for (var j = 0; j < 30; j++) { g.fillStyle = 'rgba(0,0,0,' + rand() * .12 + ')'; g.fillRect(i * pw + rand() * pw, rand() * h, 1, 20 + rand() * 60); }
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(i * pw, 0, 2, h);
      }
      noise(g, w, h, 500, .15);
    }, [3.5 / 1.0, 24 / 2]);
    var rugTex = canvasTex(128, 128, function (g, w, h) {
      g.fillStyle = '#5a1b19'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c59a4a'; g.fillRect(8, 0, 3, h); g.fillRect(w - 11, 0, 3, h);
      g.fillStyle = '#2b3b33'; g.fillRect(14, 0, 8, h); g.fillRect(w - 22, 0, 8, h);
      g.strokeStyle = '#c59a4a'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w / 2 + 28, h / 2); g.lineTo(w / 2, h - 14); g.lineTo(w / 2 - 28, h / 2); g.closePath(); g.stroke();
      g.fillStyle = '#c59a4a'; g.beginPath(); g.arc(w / 2, h / 2, 5, 0, 6.3); g.fill();
      noise(g, w, h, 600, .18);
    }, [1, 18 / 1.1]);
    function brickTex(rx, ry) {
      return canvasTex(128, 128, function (g, w, h) {
        g.fillStyle = '#1c0f09'; g.fillRect(0, 0, w, h);
        var bh = 16, bw = 32;
        for (var r = 0; r < h / bh; r++) for (var c = -1; c < w / bw + 1; c++) {
          var l = rand(); g.fillStyle = 'hsl(' + (10 + l * 10) + ',' + (38 + l * 14) + '%,' + (15 + l * 9) + '%)';
          g.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + 1, r * bh + 1, bw - 2, bh - 2);
        }
        noise(g, w, h, 300, .2);
      }, [rx, ry]);
    }
    var signTex = canvasTex(512, 128, function (g, w, h) {
      g.fillStyle = '#1b0f08'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a24a'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16);
      g.lineWidth = 1; g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = '#d9b560'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 62px Georgia,"Times New Roman",serif';
      if ('letterSpacing' in g) g.letterSpacing = '8px';
      g.fillText('BOOKLOOP', w / 2 + 4, h / 2 - 8);
      g.font = '15px Georgia,serif'; if ('letterSpacing' in g) g.letterSpacing = '6px';
      g.fillStyle = '#b8955a'; g.fillText('OLD & RARE BOOKS', w / 2 + 3, h - 28);
      noise(g, w, h, 300, .15);
    });
    var doorTex = canvasTex(256, 512, function (g, w, h) {
      g.fillStyle = '#17302a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#0f211c'; g.fillRect(18, 300, w - 36, 190); g.fillRect(18, 22, 0, 0);
      var gr = g.createLinearGradient(0, 30, 0, 270); gr.addColorStop(0, '#ffcf86'); gr.addColorStop(1, '#e8903a');
      g.fillStyle = gr; g.fillRect(28, 30, w - 56, 240);
      g.strokeStyle = '#0d1a16'; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, 30); g.lineTo(w / 2, 270); g.moveTo(28, 110); g.lineTo(w - 28, 110); g.moveTo(28, 190); g.lineTo(w - 28, 190); g.stroke();
      g.lineWidth = 12; g.strokeRect(24, 26, w - 48, 248);
      g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(w - 36, 300, 9, 0, 6.3); g.fill();
      noise(g, w, h, 500, .2);
    });
    var coverTex = canvasTex(256, 340, function (g, w, h) {
      g.fillStyle = '#6a1c19'; g.fillRect(0, 0, w, h); noise(g, w, h, 1500, .22);
      g.strokeStyle = '#d9b560'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 1.5; g.strokeRect(24, 24, w - 48, h - 48);
      g.fillStyle = '#d9b560'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 34px Georgia,serif'; if ('letterSpacing' in g) g.letterSpacing = '4px';
      g.fillText('BOOK', w / 2, h / 2 - 44); g.fillText('LOOP', w / 2, h / 2 + 4);
      g.beginPath(); g.arc(w / 2, h / 2 + 70, 12, 0, 6.3); g.stroke();
    });

    // spine pattern textures (3 variants = lots of variety, only 3 draw calls)
    function spineMap() {
      return canvasTex(32, 128, function (g, w, h) {
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
        var gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, 'rgba(0,0,0,.4)'); gr.addColorStop(.1, 'rgba(0,0,0,0)'); gr.addColorStop(.9, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        var gh = g.createLinearGradient(0, 0, w, 0);
        gh.addColorStop(0, 'rgba(0,0,0,.35)'); gh.addColorStop(.25, 'rgba(255,255,255,.18)'); gh.addColorStop(.75, 'rgba(0,0,0,0)'); gh.addColorStop(1, 'rgba(0,0,0,.3)');
        g.fillStyle = gh; g.fillRect(0, 0, w, h);
        noise(g, w, h, 120, .25);
      });
    }
    function bandMap(kind) {
      return canvasTex(32, 128, function (g, w, h) {
        g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
        g.fillStyle = '#b8903f';
        function line(y, t) { g.fillRect(3, y, w - 6, t); }
        if (kind === 0) { line(12, 3); line(18, 1.5); line(h - 18, 1.5); line(h - 14, 3); g.fillRect(6, 52, w - 12, 22); }
        else if (kind === 1) { g.fillStyle = '#c9b88c'; g.fillRect(4, 24, w - 8, 36); g.fillStyle = '#b8903f'; line(10, 3); line(h - 12, 3); line(86, 2); }
        else { line(10, 4); line(32, 2); line(52, 2); line(72, 2); line(92, 2); line(h - 12, 4); }
      });
    }

    // ---- shop front (exterior)
    var brickMat = function (rx, ry) { return new THREE.MeshLambertMaterial({ map: brickTex(rx, ry) }); };
    var plain = function (c) { return new THREE.MeshLambertMaterial({ color: c }); };
    function mesh(geo, mat, x, y, z, parent) { var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent || scene).add(m); return m; }
    var dark = plain(0x1a0f08);
    function wallBox(w, h, d, x, y, z, rx, ry) {
      var f = brickMat(rx, ry);
      return mesh(new THREE.BoxGeometry(w, h, d), [dark, dark, dark, dark, f, dark], x, y, z);
    }
    var DOOR_W = 1.6, DOOR_H = 2.3;
    wallBox(5.2, 4.4, 0.4, -(DOOR_W / 2 + 2.6), 2.2, -0.2, 6, 8);
    wallBox(5.2, 4.4, 0.4, (DOOR_W / 2 + 2.6), 2.2, -0.2, 6, 8);
    wallBox(DOOR_W, 4.4 - DOOR_H, 0.4, 0, DOOR_H + (4.4 - DOOR_H) / 2, -0.2, 2, 4);
    mesh(new THREE.BoxGeometry(2.6, 0.5, 0.08), [dark, dark, dark, dark, new THREE.MeshBasicMaterial({ map: signTex }), dark], 0, 2.78, 0.04);
    // ground outside
    mesh(new THREE.PlaneGeometry(16, 8), plain(0x1b130d), 0, 0, 4).rotation.x = -Math.PI / 2;
    // door (hinged on the left, swings into the shop)
    var doorPivot = new THREE.Group(); doorPivot.position.set(-DOOR_W / 2, 0, -0.02); scene.add(doorPivot);
    var doorMat = new THREE.MeshBasicMaterial({ map: doorTex });
    var edge = plain(0x10231e);
    var door = mesh(new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.05), [edge, edge, edge, edge, doorMat, doorMat], DOOR_W / 2, DOOR_H / 2, 0, doorPivot);
    // lantern next to the door
    var lanternMesh = mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 1.5, 2.1, 0.22);
    mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), dark, 1.5, 2.45, 0.22);
    // little step
    mesh(new THREE.BoxGeometry(2.2, 0.08, 0.5), plain(0x2a1d14), 0, 0.04, 0.35);

    // ---- interior shell
    var floor = mesh(new THREE.PlaneGeometry(3.5, 24.2), new THREE.MeshLambertMaterial({ map: floorTex }), 0, 0, -11.9);
    floor.rotation.x = -Math.PI / 2;
    var rug = mesh(new THREE.PlaneGeometry(1.1, 18), new THREE.MeshLambertMaterial({ map: rugTex }), 0, 0.006, -10.2);
    rug.rotation.x = -Math.PI / 2;
    var ceiling = mesh(new THREE.PlaneGeometry(3.5, 24.2), plain(0x1d1009), 0, H, -11.9);
    ceiling.rotation.x = Math.PI / 2;
    var dummy = new THREE.Object3D();
    var beamGeo = new THREE.BoxGeometry(1, 1, 1);
    var beams = new THREE.InstancedMesh(beamGeo, plain(0x26160c), 11);
    for (var b = 0; b < 11; b++) { dummy.position.set(0, H - 0.07, -b * 2.3 - 0.4); dummy.scale.set(3.5, 0.14, 0.2); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); beams.setMatrixAt(b, dummy.matrix); }
    scene.add(beams);
    // end wall + nook walls + window
    mesh(new THREE.PlaneGeometry(3.5, H), plain(0x2d1b0e), 0, H / 2, WALL_Z);
    [-1, 1].forEach(function (s) { var w = mesh(new THREE.PlaneGeometry(4.2, H), plain(0x2a190d), s * HALF, H / 2, -22); w.rotation.y = -s * Math.PI / 2; });
    var windowMat = new THREE.MeshBasicMaterial({ color: 0xffe2a6, fog: false });
    mesh(new THREE.PlaneGeometry(1.5, 1.9), windowMat, 0, 2.0, WALL_Z + 0.02);
    var mull = new THREE.MeshBasicMaterial({ color: 0x20120a, fog: false });
    mesh(new THREE.BoxGeometry(0.06, 1.9, 0.03), mull, 0, 2.0, WALL_Z + 0.04);
    mesh(new THREE.BoxGeometry(1.5, 0.06, 0.03), mull, 0, 2.15, WALL_Z + 0.04);
    mesh(new THREE.BoxGeometry(1.5, 0.06, 0.03), mull, 0, 1.6, WALL_Z + 0.04);
    function frame(x, y, w, h) { mesh(new THREE.BoxGeometry(w, h, 0.08), plain(0x3a2312), x, y, WALL_Z + 0.04); }
    frame(0, 3.0, 1.8, 0.12); frame(0, 1.02, 1.8, 0.12); frame(-0.81, 2.0, 0.12, 2.1); frame(0.81, 2.0, 0.12, 2.1);

    // ---- bookshelves
    var woodDark = plain(0x2a170b);
    var planks = new THREE.InstancedMesh(beamGeo, woodDark, 2 * (ROWS + 1)), pi = 0;
    [-1, 1].forEach(function (s) {
      for (var r = 0; r <= ROWS; r++) { dummy.position.set(s * (HALF + 0.25), ROW0 + r * GAP - 0.02, -LEN / 2); dummy.scale.set(0.5, 0.04, LEN); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); planks.setMatrixAt(pi++, dummy.matrix); }
      mesh(new THREE.BoxGeometry(0.05, H, LEN + 0.6), plain(0x1c0f07), s * (HALF + 0.525), H / 2, -LEN / 2);
      mesh(new THREE.BoxGeometry(0.5, ROW0 - 0.04, LEN), plain(0x1c0f07), s * (HALF + 0.25), (ROW0 - 0.04) / 2, -LEN / 2);
    });
    scene.add(planks);
    var posts = new THREE.InstancedMesh(beamGeo, woodDark, 2 * 9), qi = 0;
    [-1, 1].forEach(function (s) { for (var k = 0; k < 9; k++) { dummy.position.set(s * (HALF - 0.005), H / 2, -k * 2.5 - 0.3); dummy.scale.set(0.05, H, 0.1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); posts.setMatrixAt(qi++, dummy.matrix); } });
    scene.add(posts);

    // books -> 3 instanced meshes
    var palette = [0x5b1f1a, 0x4a2c17, 0x24402e, 0x1f2a44, 0xa8772b, 0xc9b48a, 0x8b6a42, 0x6e2230, 0x2b4a4a, 0x7a3b1e, 0x3b2a4a, 0x9a8a5a, 0x40291c, 0x2c3a1f];
    var books = [];
    [-1, 1].forEach(function (s) {
      for (var r = 0; r < ROWS; r++) {
        var z = -0.3, top = ROW0 + r * GAP;
        while (z > -LEN + 0.15) {
          var t = R(0.032, 0.088), h = R(0.24, 0.42), d = R(0.2, 0.3), lean = 0;
          if (rand() < 0.03) z -= R(0.08, 0.2);
          if (rand() < 0.02) lean = (rand() < .5 ? -1 : 1) * R(0.12, 0.3);
          if (z - t < -LEN + 0.1) break;
          var col = new THREE.Color(palette[(rand() * palette.length) | 0]);
          col.offsetHSL(R(-0.02, 0.02), R(-0.12, 0.08), R(-0.07, 0.05));
          var pull = R(0, 0.035);
          books.push({ x: s * (HALF - pull + d / 2 - 0.0) - s * d, s: s, d: d, t: t, h: h, z: z - t / 2, y: top + h / 2 + Math.abs(Math.sin(lean)) * t * 0.5, lean: lean, col: col, v: (rand() * 3) | 0, pull: pull });
          z -= t;
        }
      }
    });
    // x center: spine plane at |x| = HALF - pull, book extends outward by d
    books.forEach(function (bk) { bk.x = bk.s * (HALF - bk.pull + bk.d / 2); });
    var boxGeo = new THREE.BoxGeometry(1, 1, 1);
    for (var v = 0; v < 3; v++) {
      var group = books.filter(function (bk) { return bk.v === v; });
      var mat = new THREE.MeshLambertMaterial({ map: spineMap(), emissive: 0xffffff, emissiveMap: bandMap(v), emissiveIntensity: 0.5 });
      var im = new THREE.InstancedMesh(boxGeo, mat, group.length);
      group.forEach(function (bk, i) {
        dummy.position.set(bk.x, bk.y, bk.z); dummy.scale.set(bk.d, bk.h, bk.t); dummy.rotation.set(bk.lean, 0, 0); dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, bk.col);
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      scene.add(im);
    }

    // ---- hanging lamps (+ halo)
    function haloSprite(x, y, z, size, color, op) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      sp.scale.set(size, size, 1); sp.position.set(x, y, z); scene.add(sp); return sp;
    }
    lamps.concat([-22]).forEach(function (z) {
      mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 5), dark, 0, H - 0.25, z);
      mesh(new THREE.ConeGeometry(0.2, 0.2, 18, 1, true), new THREE.MeshLambertMaterial({ color: 0x1d3a2c, side: THREE.DoubleSide }), 0, H - 0.6, z);
      mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), 0, H - 0.66, z);
      haloSprite(0, H - 0.68, z, 1.7, 0xffb55a, 0.75);
    });
    haloSprite(1.5, 2.1, 0.22, 1.3, 0xffb55a, 0.8);
    haloSprite(0, 2.0, WALL_Z + 0.3, 5.5, 0xffd9a0, 0.65);

    // ---- window light shafts
    var shafts = [];
    [[-0.45, 0.20, 0.13], [0.05, 0.26, 0.17], [0.5, 0.16, 0.12]].forEach(function (c) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 3.4), new THREE.MeshBasicMaterial({ map: shaftTex, color: 0xffd596, transparent: true, opacity: c[2], blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.position.set(c[0], 1.55, -22.8); m.rotation.z = c[1]; scene.add(m); shafts.push(m);
    });

    // ---- reading table + the special book
    var tableMat = plain(0x3b2312);
    mesh(new THREE.BoxGeometry(1.5, 0.07, 0.95), tableMat, 0, 0.8, BOOK_Z);
    [[-0.68, -0.4], [0.68, -0.4], [-0.68, 0.4], [0.68, 0.4]].forEach(function (p) { mesh(new THREE.BoxGeometry(0.07, 0.8, 0.07), tableMat, p[0], 0.4, BOOK_Z + p[1]); });
    mesh(new THREE.BoxGeometry(0.9, 0.012, 0.5), plain(0x6b4a1a), 0.45, 0.841, BOOK_Z + 0.05); // a few stacked old books beside it
    mesh(new THREE.BoxGeometry(0.7, 0.05, 0.4), plain(0x27402f), 0.5, 0.867, BOOK_Z + 0.02);
    mesh(new THREE.BoxGeometry(0.62, 0.04, 0.36), plain(0x6e2230), 0.5, 0.912, BOOK_Z + 0.03);

    var bookG = new THREE.Group(); bookG.position.set(-0.28, 0.835, BOOK_Z); scene.add(bookG);
    var BW = 0.34, BL = 0.46, leather = new THREE.MeshLambertMaterial({ color: 0x6a1c19 });
    mesh(new THREE.BoxGeometry(BW + 0.02, 0.012, BL + 0.02), leather, 0, 0.006, 0, bookG);
    mesh(new THREE.BoxGeometry(BW, 0.04, BL), new THREE.MeshLambertMaterial({ color: 0xe6d3a2, emissive: 0x6a4a12, emissiveIntensity: 0.0 }), 0, 0.032, 0, bookG);
    var pageMat = bookG.children[1].material;
    var coverPivot = new THREE.Group(); coverPivot.position.set(-BW / 2 - 0.01, 0.058, 0); bookG.add(coverPivot);
    var endpaper = new THREE.MeshLambertMaterial({ color: 0xd9c493 });
    var coverMesh = mesh(new THREE.BoxGeometry(BW + 0.02, 0.012, BL + 0.02), [leather, leather, new THREE.MeshLambertMaterial({ map: coverTex }), endpaper, leather, leather], (BW + 0.02) / 2, 0, 0, coverPivot);
    var bookGlow = haloSprite(-0.2, 0.95, BOOK_Z, 2.0, 0xffd58a, 0);

    // ---- dust motes + sparkles from the book
    var DUST = coarse ? 140 : 240;
    var dustGeo = new THREE.BufferGeometry(), dp = new Float32Array(DUST * 3), dv = [];
    for (var i = 0; i < DUST; i++) { dp[i * 3] = R(-1.2, 1.2); dp[i * 3 + 1] = R(0.2, 3.1); dp[i * 3 + 2] = R(-22, 3); dv.push(R(-0.02, 0.03)); }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: glowTex, size: 0.06, color: 0xffdca0, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
    dust.frustumCulled = false; scene.add(dust);
    var SPK = 70, spkGeo = new THREE.BufferGeometry(), sp0 = new Float32Array(SPK * 3), spv = [];
    for (var j = 0; j < SPK; j++) { sp0[j * 3] = -0.28 + R(-0.22, 0.22); sp0[j * 3 + 1] = 0.88; sp0[j * 3 + 2] = BOOK_Z + R(-0.2, 0.2); spv.push([R(-0.03, 0.03), R(0.1, 0.34), R(-0.02, 0.02), R(0, 1)]); }
    spkGeo.setAttribute('position', new THREE.BufferAttribute(sp0, 3));
    var spkMat = new THREE.PointsMaterial({ map: glowTex, size: 0.085, color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    var sparks = new THREE.Points(spkGeo, spkMat); sparks.frustumCulled = false; scene.add(sparks);

    // ---- sizing
    function resize() {
      var w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      var a = w / h; camera.aspect = a;
      camera.fov = a >= 1.3 ? 58 : a >= 0.9 ? 68 : 86;
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);

    // ---- the timeline (pure function of time)
    var titleEl = root.querySelector('.bl-title'), titleShown = false;
    var STEP = 1.9;
    var tmpTarget = new THREE.Vector3();

    function update(t) {
      if (!tmpTarget || typeof tmpTarget.set !== 'function') {
        tmpTarget = new THREE.Vector3();
        }

        if (doorPivot && doorPivot.rotation) {
          var d = smooth((t - T.door0) / (T.door1 - T.door0));
          doorPivot.rotation.y = d * 1.75;
        }
            
      var d = smooth((t - T.door0) / (T.door1 - T.door0));
      doorPivot.rotation.y = d * 1.75;

      var u = clamp01((t - T.walk0) / (T.walk1 - T.walk0));
      var e = 0.5 - 0.5 * Math.cos(Math.PI * u);
      var pre = 0.3 * (1 - clamp01(t / T.walk0));
      var z = Z0 + pre + (Z2 - Z0) * e;
      var speed = Math.sin(Math.PI * u) * 0.5 * Math.PI * (Z0 - Z2) / (T.walk1 - T.walk0);
      var amp = clamp01(speed / 3.2);
      var phase = (Z0 - z) / STEP * Math.PI * 2;
      var k = smooth((u - 0.55) / 0.45);

      camera.position.set(Math.sin(t * 0.7) * 0.05 * amp + Math.cos(phase * 0.5) * 0.02 * amp, lerp(1.62, 1.42, k) + Math.sin(phase) * 0.024 * amp, z);
      tmpTarget.set(Math.sin(t * 0.5) * 0.35 * (1 - k), lerp(1.5, 0.95, k), lerp(z - 7, BOOK_Z, k));
      camera.lookAt(tmpTarget);
      camera.rotateZ(Math.cos(phase * 0.5) * 0.007 * amp);

      var c = smooth((t - T.cover0) / (T.cover1 - T.cover0));

      if (coverPivot && coverPivot.rotation) {
        coverPivot.rotation.z = c * 3.3;
      }
      var gl = smooth((t - T.glow0) / (T.glow1 - T.glow0));
      bookLight.intensity = gl * 7;
      if (bookGlow && bookGlow.material) {
        bookGlow.material.opacity = gl * 0.9;
        }
      pageMat.emissiveIntensity = gl * 0.55;
      spkMat.opacity = gl * 0.95;
      shafts.forEach(function (s, i) { s.material.opacity = [0.13, 0.17, 0.12][i] * (0.85 + 0.15 * Math.sin(t * 0.9 + i * 2)); });
      lantern.intensity = 9 + Math.sin(t * 11) * 0.25 + Math.sin(t * 27) * 0.15;

      // dust drift
      var p = dustGeo.attributes.position.array;
      for (var i2 = 0; i2 < DUST; i2++) {
        p[i2 * 3 + 1] += dv[i2] * 0.016; p[i2 * 3] += Math.sin(t * 0.4 + i2) * 0.0006;
        if (p[i2 * 3 + 1] > 3.1) p[i2 * 3 + 1] = 0.2; if (p[i2 * 3 + 1] < 0.2) p[i2 * 3 + 1] = 3.1;
      }
      dustGeo.attributes.position.needsUpdate = true;
      // sparkles rise from the open book
      if (gl > 0) {
        var sp = spkGeo.attributes.position.array, tt = Math.max(0, t - T.glow0);
        for (var j2 = 0; j2 < SPK; j2++) {
          var q = spv[j2], life = (tt * 0.45 + q[3]) % 1;
          sp[j2 * 3] = sp0[j2 * 3] + q[0] * life * 3; sp[j2 * 3 + 1] = 0.9 + q[1] * life * 2.6; sp[j2 * 3 + 2] = sp0[j2 * 3 + 2] + q[2] * life * 3;
        }
        spkGeo.attributes.position.needsUpdate = true;
      }
      if (!titleShown && t >= T.title) { titleShown = true; titleEl.classList.add('bl-show'); }
    }

    // ---- main loop with adaptive quality
    var t = 0, last = 0, frames = 0, sum = 0, started = false, paused = false, seeking = false;
    function frame(now) {
      if (finished) return;
      if (!last) last = now;
      var dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (!seeking && !paused) t += dt;
      if (started) {
        frames++; sum += (now - (frame._p || now)); frame._p = now;
        if (frames === 24 && sum / 23 > 36 && pixelRatio > 1) { pixelRatio = 1; renderer.setPixelRatio(1); resize(); }
        if (frames === 90 && sum / 89 > 80) return finish(false);
      } else { started = true; frame._p = now; t = 0; }
      update(t);
      renderer.render(scene, camera);
      if (t >= T.exit) finish(false);
    }
    renderer.setAnimationLoop(frame);
    rafStop = function () { renderer.setAnimationLoop(null); setTimeout(function () { renderer.dispose(); scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }, 1400); };
    doc.addEventListener('visibilitychange', function () { paused = doc.hidden; last = 0; });

    // debug hook (used for testing): jump to any moment
    window.__bookloopIntro = { seek: function (s) { seeking = true; t = s; titleShown = false; titleEl.classList.remove('bl-show'); update(s); if (s >= T.title) { titleShown = true; titleEl.classList.add('bl-show'); } renderer.render(scene, camera); } };
  }
})();