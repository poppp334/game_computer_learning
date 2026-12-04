/* ============================================================================
 * Computer Adventure — world.js
 * ----------------------------------------------------------------------------
 * โลกแบบ top-down ที่วาดด้วย Canvas 2D ทั้งหมด
 *   • สร้างแผนที่แบบกำหนดเมล็ดได้ (ด่านเดิมได้แผนที่เดิม)
 *   • ตรวจการชนแบบกล่องที่เท้า + กล้องตามผู้เล่น
 *   • ตัวละครหุ่นยนต์ กล่องคำถาม และอุปกรณ์ตกแต่งวาดด้วยเวกเตอร์
 *   • รองรับคีย์บอร์ดและจอยสติ๊กสัมผัส
 * ========================================================================== */
(function (global) {
  'use strict';

  var CA = global.CA;
  var U = CA.util;
  var TILE = 64;

  function rr(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  /* ตั้งค่า "ลดการเคลื่อนไหว" ในหน้า Settings — ใช้อ่านสดทุกเฟรม */
  function calmMode() {
    return !!(global.document && global.document.documentElement.dataset.motion === 'reduced');
  }

  /* ------------------------------------------------------------ ชุดสีฉาก */
  var THEMES = {
    lab: {
      dark: { bg: '#070f1c', f1: '#0d1a2c', f2: '#0b1626', grid: 'rgba(125,211,252,.055)',
        wall: '#16283f', wallTop: '#213a58', wallSide: '#0d1a2a', prop: '#1b2f49', prop2: '#12233a',
        accent: '#7dd3fc', accent2: '#a78bfa', decor: 'rgba(125,211,252,.10)', glow: 'rgba(125,211,252,.55)' },
      light: { bg: '#e8f1fd', f1: '#f6faff', f2: '#eef5ff', grid: 'rgba(2,132,199,.07)',
        wall: '#cfe1f6', wallTop: '#e2eefc', wallSide: '#b6cfe8', prop: '#dbeafb', prop2: '#c9ddf4',
        accent: '#0284c7', accent2: '#7c3aed', decor: 'rgba(2,132,199,.10)', glow: 'rgba(2,132,199,.35)' }
    },
    circuit: {
      dark: { bg: '#0a0819', f1: '#141130', f2: '#110e28', grid: 'rgba(167,139,250,.06)',
        wall: '#241d4a', wallTop: '#332a63', wallSide: '#181237', prop: '#2a2153', prop2: '#1d1740',
        accent: '#a78bfa', accent2: '#7dd3fc', decor: 'rgba(167,139,250,.12)', glow: 'rgba(167,139,250,.55)' },
      light: { bg: '#f1edff', f1: '#faf8ff', f2: '#f4efff', grid: 'rgba(124,58,237,.07)',
        wall: '#ded4f7', wallTop: '#eee8ff', wallSide: '#c9baf0', prop: '#e8e0fb', prop2: '#d8ccf6',
        accent: '#7c3aed', accent2: '#0284c7', decor: 'rgba(124,58,237,.10)', glow: 'rgba(124,58,237,.35)' }
    },
    network: {
      dark: { bg: '#03121a', f1: '#082229', f2: '#071d23', grid: 'rgba(45,212,191,.06)',
        wall: '#0f3540', wallTop: '#18505f', wallSide: '#092730', prop: '#12414d', prop2: '#0c323c',
        accent: '#2dd4bf', accent2: '#7dd3fc', decor: 'rgba(45,212,191,.10)', glow: 'rgba(45,212,191,.5)' },
      light: { bg: '#e6fbf7', f1: '#f4fffd', f2: '#ebfdf9', grid: 'rgba(13,148,136,.07)',
        wall: '#c6efe8', wallTop: '#ddf8f3', wallSide: '#a9dfd7', prop: '#d7f7f1', prop2: '#c3eee7',
        accent: '#0d9488', accent2: '#0284c7', decor: 'rgba(13,148,136,.10)', glow: 'rgba(13,148,136,.32)' }
    },
    cloud: {
      dark: { bg: '#06121f', f1: '#0a1e33', f2: '#081a2c', grid: 'rgba(56,189,248,.06)',
        wall: '#123a5c', wallTop: '#1c527d', wallSide: '#0b2942', prop: '#164468', prop2: '#103653',
        accent: '#38bdf8', accent2: '#a78bfa', decor: 'rgba(56,189,248,.10)', glow: 'rgba(56,189,248,.5)' },
      light: { bg: '#e9f6ff', f1: '#f6fbff', f2: '#eef8ff', grid: 'rgba(2,132,199,.06)',
        wall: '#cbe7fa', wallTop: '#e0f2ff', wallSide: '#aed4ee', prop: '#dbeffc', prop2: '#c5e5f8',
        accent: '#0284c7', accent2: '#7c3aed', decor: 'rgba(2,132,199,.09)', glow: 'rgba(2,132,199,.3)' }
    },
    security: {
      dark: { bg: '#150912', f1: '#25101c', f2: '#200d18', grid: 'rgba(251,113,133,.06)',
        wall: '#3d1a2b', wallTop: '#56243b', wallSide: '#2a1120', prop: '#432034', prop2: '#331827',
        accent: '#fb7185', accent2: '#fbbf24', decor: 'rgba(251,113,133,.10)', glow: 'rgba(251,113,133,.5)' },
      light: { bg: '#fff0f4', f1: '#fff8fa', f2: '#fff1f5', grid: 'rgba(225,29,72,.06)',
        wall: '#f7ccd6', wallTop: '#ffe1e8', wallSide: '#eab3c0', prop: '#f9dbe3', prop2: '#f3c9d4',
        accent: '#e11d48', accent2: '#d97706', decor: 'rgba(225,29,72,.09)', glow: 'rgba(225,29,72,.3)' }
    },
    code: {
      dark: { bg: '#05130c', f1: '#0b2016', f2: '#091b12', grid: 'rgba(74,222,128,.06)',
        wall: '#143526', wallTop: '#1d4d37', wallSide: '#0d2519', prop: '#184029', prop2: '#11321f',
        accent: '#4ade80', accent2: '#7dd3fc', decor: 'rgba(74,222,128,.10)', glow: 'rgba(74,222,128,.5)' },
      light: { bg: '#ebfdf1', f1: '#f7fff9', f2: '#effef4', grid: 'rgba(22,163,74,.07)',
        wall: '#c8f0d7', wallTop: '#e0fbe9', wallSide: '#a9e0bd', prop: '#d9f7e4', prop2: '#c4f0d5',
        accent: '#16a34a', accent2: '#0284c7', decor: 'rgba(22,163,74,.09)', glow: 'rgba(22,163,74,.3)' }
    }
  };

  var PROP_KINDS = {
    lab: ['rack', 'desk', 'plant', 'crate'],
    circuit: ['chip', 'rack', 'crate', 'terminal'],
    network: ['router', 'rack', 'crate', 'plant'],
    cloud: ['rack', 'desk', 'plant', 'terminal'],
    security: ['lock', 'crate', 'rack', 'terminal'],
    code: ['terminal', 'desk', 'plant', 'chip']
  };

  function World(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.opts = options || {};
    this.dpr = 1;
    this.vw = 0;
    this.vh = 0;
    this.zoom = 1;
    this.themeName = 'lab';
    this.mode = 'dark';
    this.level = null;
    this.cols = 26;
    this.rows = 18;
    this.grid = [];
    this.props = [];
    this.chests = [];
    this.decor = [];
    this.particles = [];
    this.ambient = [];
    this.keys = Object.create(null);
    this.analog = { x: 0, y: 0 };
    this.player = { x: 0, y: 0, dir: 'down', moving: false, anim: 0, blink: 0, r: 15 };
    this.camera = { x: 0, y: 0 };
    this.shakeAmount = 0;
    this.frozen = false;
    this.enabled = false;
    this.onInteract = null;
    this._raf = null;
    this._last = 0;
    this._boundKeyDown = this._onKeyDown.bind(this);
    this._boundKeyUp = this._onKeyUp.bind(this);
    this._resizeObserver = null;
    this._vignette = null;
    this._bind();
  }

  World.prototype._bind = function () {
    global.addEventListener('keydown', this._boundKeyDown, { passive: false });
    global.addEventListener('keyup', this._boundKeyUp);
    if (global.ResizeObserver) {
      this._resizeObserver = new ResizeObserver(this.resize.bind(this));
      this._resizeObserver.observe(this.canvas);
    } else {
      global.addEventListener('resize', this.resize.bind(this));
    }
  };

  World.prototype._onKeyDown = function (e) {
    if (!this.enabled) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'e', 'enter', ' '].indexOf(key) !== -1) {
      if (key !== 'e' && key !== 'enter' && key !== ' ') e.preventDefault();
    }
    this.keys[key] = true;
    if ((key === 'e' || key === 'enter' || key === ' ') && !this.frozen && this.onInteract) {
      this.onInteract();
    }
  };

  World.prototype._onKeyUp = function (e) {
    this.keys[e.key.toLowerCase()] = false;
  };

  World.prototype.setTheme = function (name, mode) {
    this.themeName = THEMES[name] ? name : 'lab';
    this.mode = mode === 'light' ? 'light' : 'dark';
  };

  World.prototype.palette = function () {
    return THEMES[this.themeName][this.mode];
  };

  /* --------------------------------------------------------- สร้างแผนที่ */
  World.prototype.load = function (level, seed) {
    this.level = level;
    this.setTheme(level.theme, this.opts.mode ? this.opts.mode() : 'dark');
    var rng = U.mulberry32((seed || 1) + level.id * 7919);
    this.cols = 24 + (level.id % 3) * 2;
    this.rows = 16 + (level.id % 2) * 2;
    this.props = [];
    this.chests = [];
    this.decor = [];
    this.particles = [];
    this.ambient = [];
    this.keys = Object.create(null);
    this.analog.x = 0;
    this.analog.y = 0;
    this.frozen = false;

    var attempts = 0;
    do {
      this._generate(rng, level);
      attempts++;
    } while (!this._reachable() && attempts < 40);

    this.player.x = (this.cols / 2) * TILE + TILE / 2;
    this.player.y = (this.rows / 2) * TILE + TILE / 2;
    this.player.dir = 'down';
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    this._buildDecor(rng);
    this._buildAmbient(rng);
    this.resize();
    this.enabled = true;
  };

  World.prototype._generate = function (rng, level) {
    var cols = this.cols;
    var rows = this.rows;
    this.grid = new Array(cols * rows);
    var i;
    for (i = 0; i < this.grid.length; i++) this.grid[i] = 0;

    // กำแพงขอบ
    for (var x = 0; x < cols; x++) {
      this.grid[x] = 1;
      this.grid[(rows - 1) * cols + x] = 1;
    }
    for (var y = 0; y < rows; y++) {
      this.grid[y * cols] = 1;
      this.grid[y * cols + cols - 1] = 1;
    }

    var spawnX = Math.floor(cols / 2);
    var spawnY = Math.floor(rows / 2);
    var propCount = 16 + Math.floor(rng() * 10);
    this.props = [];

    for (i = 0; i < propCount; i++) {
      var px = 1 + Math.floor(rng() * (cols - 2));
      var py = 1 + Math.floor(rng() * (rows - 2));
      if (Math.abs(px - spawnX) <= 2 && Math.abs(py - spawnY) <= 2) continue;
      if (this.grid[py * cols + px] === 1) continue;
      // บางชิ้นกว้าง 2 ช่อง เพื่อให้แผนที่ดูมีสถาปัตยกรรม
      var wide = rng() < 0.22 && px < cols - 2;
      this.grid[py * cols + px] = 1;
      if (wide && this.grid[py * cols + px + 1] === 0) this.grid[py * cols + px + 1] = 1;
      this.props.push({
        x: px * TILE,
        y: py * TILE,
        w: wide ? TILE * 2 : TILE,
        kind: PROP_KINDS[this.themeName][Math.floor(rng() * 4)],
        seed: rng()
      });
    }

    // วางกล่องคำถาม
    var need = level.chests || 4;
    var placed = 0;
    var tries = 0;
    while (placed < need && tries < 500) {
      tries++;
      var cx = 1 + Math.floor(rng() * (cols - 2));
      var cy = 1 + Math.floor(rng() * (rows - 2));
      if (this.grid[cy * cols + cx] !== 0) continue;
      var wx = cx * TILE + TILE / 2;
      var wy = cy * TILE + TILE / 2;
      var distSpawn = Math.hypot(wx - (spawnX * TILE + TILE / 2), wy - (spawnY * TILE + TILE / 2));
      if (distSpawn < TILE * 3.2) continue;
      var tooClose = this.chests.some(function (c) {
        return Math.hypot(c.x - wx, c.y - wy) < TILE * 3;
      });
      if (tooClose) continue;
      this.chests.push({ id: placed, x: wx, y: wy, opened: false, phase: rng() * Math.PI * 2 });
      placed++;
    }
  };

  World.prototype._reachable = function () {
    if (!this.chests.length) return false;
    var cols = this.cols;
    var start = Math.floor(this.rows / 2) * cols + Math.floor(cols / 2);
    var seen = new Uint8Array(this.grid.length);
    var queue = [start];
    seen[start] = 1;
    while (queue.length) {
      var idx = queue.pop();
      var x = idx % cols;
      var y = (idx - x) / cols;
      var neighbors = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      for (var n = 0; n < 4; n++) {
        var nx = neighbors[n][0];
        var ny = neighbors[n][1];
        if (nx < 0 || ny < 0 || nx >= cols || ny >= this.rows) continue;
        var ni = ny * cols + nx;
        if (seen[ni] || this.grid[ni] === 1) continue;
        seen[ni] = 1;
        queue.push(ni);
      }
    }
    return this.chests.every(function (c) {
      var tx = Math.floor(c.x / TILE);
      var ty = Math.floor(c.y / TILE);
      return seen[ty * cols + tx] === 1;
    });
  };

  World.prototype._buildDecor = function (rng) {
    this.decor = [];
    for (var i = 0; i < 34; i++) {
      var horizontal = rng() > 0.5;
      var len = 40 + rng() * 90;
      var x = rng() * this.cols * TILE;
      var y = rng() * this.rows * TILE;
      this.decor.push({
        x: x, y: y,
        x2: x + (horizontal ? len : 0),
        y2: y + (horizontal ? 0 : len),
        dot: rng() > 0.5
      });
    }
  };

  World.prototype._buildAmbient = function (rng) {
    this.ambient = [];
    for (var i = 0; i < 30; i++) {
      this.ambient.push({
        x: rng() * this.cols * TILE,
        y: rng() * this.rows * TILE,
        r: 1 + rng() * 1.8,
        speed: 4 + rng() * 10,
        phase: rng() * Math.PI * 2
      });
    }
  };

  /* ------------------------------------------------------------ ขนาดจอ */
  World.prototype.resize = function () {
    if (!this.canvas) return;
    var rect = this.canvas.getBoundingClientRect();
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    this.vw = Math.max(1, rect.width);
    this.vh = Math.max(1, rect.height);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.vw * dpr);
    this.canvas.height = Math.round(this.vh * dpr);
    this.zoom = U.clamp(Math.min(this.vw / 900, this.vh / 600), 0.6, 1.18);
    if (this.vw < 620) this.zoom = Math.max(this.zoom, 0.66);

    var g = this.ctx.createRadialGradient(
      this.vw / 2, this.vh / 2, Math.min(this.vw, this.vh) * 0.35,
      this.vw / 2, this.vh / 2, Math.max(this.vw, this.vh) * 0.78
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, this.mode === 'light' ? 'rgba(15,23,42,0.10)' : 'rgba(0,0,0,0.45)');
    this._vignette = g;
  };

  /* ------------------------------------------------------------ อัปเดต */
  World.prototype.update = function (dt) {
    if (!this.enabled) return;
    var p = this.player;
    var inputX = 0;
    var inputY = 0;

    if (!this.frozen) {
      if (this.keys['arrowleft'] || this.keys['a']) inputX -= 1;
      if (this.keys['arrowright'] || this.keys['d']) inputX += 1;
      if (this.keys['arrowup'] || this.keys['w']) inputY -= 1;
      if (this.keys['arrowdown'] || this.keys['s']) inputY += 1;
      inputX += this.analog.x;
      inputY += this.analog.y;
    }

    var mag = Math.hypot(inputX, inputY);
    if (mag > 1) { inputX /= mag; inputY /= mag; mag = 1; }

    var speed = 215;
    var dx = inputX * speed * dt;
    var dy = inputY * speed * dt;

    p.moving = mag > 0.08;
    if (p.moving) {
      if (Math.abs(inputX) > Math.abs(inputY)) p.dir = inputX > 0 ? 'right' : 'left';
      else p.dir = inputY > 0 ? 'down' : 'up';
      p.anim += dt * (0.9 + mag * 0.6);
    } else {
      p.anim += dt * 0.25;
    }
    p.blink += dt;

    this._move(dx, dy);

    // กล้องตามผู้เล่นแบบนุ่มนวล
    var targetX = p.x;
    var targetY = p.y;
    var viewW = this.vw / this.zoom;
    var viewH = this.vh / this.zoom;
    var worldW = this.cols * TILE;
    var worldH = this.rows * TILE;
    var halfW = viewW / 2;
    var halfH = viewH / 2;
    targetX = worldW <= viewW ? worldW / 2 : U.clamp(targetX, halfW, worldW - halfW);
    targetY = worldH <= viewH ? worldH / 2 : U.clamp(targetY, halfH, worldH - halfH);

    this.camera.x = U.lerp(this.camera.x, targetX, Math.min(1, dt * 7));
    this.camera.y = U.lerp(this.camera.y, targetY, Math.min(1, dt * 7));

    // อนุภาค
    for (var i = this.particles.length - 1; i >= 0; i--) {
      var pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) { this.particles.splice(i, 1); continue; }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
      pt.vx *= 0.98;
      pt.vy *= 0.99;
    }

    // สั่นกล้อง
    if (!calmMode()) this.shakeAmount *= Math.pow(0.001, dt);

    if (!calmMode()) {
      for (var j = 0; j < this.ambient.length; j++) {
        var a = this.ambient[j];
        a.y -= a.speed * dt;
        if (a.y < 0) a.y = this.rows * TILE;
      }
    }
  };

  World.prototype._move = function (dx, dy) {
    var p = this.player;
    var halfW = 11;
    var top = 6;
    var bottom = 20;

    p.x += dx;
    if (this._collides(p.x, p.y, halfW, top, bottom)) {
      p.x -= dx;
      // ปรับให้ชิดขอบเล็กน้อยเพื่อไม่ให้ติดค้าง
      p.x += dx > 0 ? -0.01 : 0.01;
    }
    p.y += dy;
    if (this._collides(p.x, p.y, halfW, top, bottom)) {
      p.y -= dy;
    }
  };

  World.prototype._collides = function (x, y, halfW, top, bottom) {
    var left = x - halfW;
    var right = x + halfW;
    var up = y - top;
    var down = y + bottom;
    var c0 = Math.floor(left / TILE);
    var c1 = Math.floor(right / TILE);
    var r0 = Math.floor(up / TILE);
    var r1 = Math.floor(down / TILE);
    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return true;
        if (this.grid[r * this.cols + c] === 1) return true;
      }
    }
    return false;
  };

  World.prototype.nearestChest = function () {
    var p = this.player;
    var best = null;
    var bestDist = 70;
    for (var i = 0; i < this.chests.length; i++) {
      var c = this.chests[i];
      if (c.opened) continue;
      var d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bestDist) { bestDist = d; best = c; }
    }
    return best;
  };

  World.prototype.openChest = function (chest) {
    if (!chest || chest.opened) return false;
    chest.opened = true;
    var pal = this.palette();
    for (var i = 0; i < 26; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 60 + Math.random() * 180;
      this.particles.push({
        x: chest.x,
        y: chest.y - 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        gravity: 220,
        life: 0.5 + Math.random() * 0.6,
        maxLife: 1,
        color: i % 3 === 0 ? pal.accent : '#fbbf24',
        size: 2 + Math.random() * 3
      });
    }
    return true;
  };

  World.prototype.shake = function (amount) {
    this.shakeAmount = Math.max(this.shakeAmount, amount || 8);
  };

  World.prototype.burst = function (color, count) {
    for (var i = 0; i < (count || 18); i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 80 + Math.random() * 220;
      this.particles.push({
        x: this.player.x,
        y: this.player.y - 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        gravity: 260,
        life: 0.4 + Math.random() * 0.5,
        color: color || '#34d399',
        size: 2 + Math.random() * 3
      });
    }
  };

  /* ------------------------------------------------------------ วาด */
  World.prototype.render = function (now) {
    var ctx = this.ctx;
    var pal = this.palette();
    var t = (now || 0) / 1000;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.vw, this.vh);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, this.vw, this.vh);

    var shakeX = 0;
    var shakeY = 0;
    if (this.shakeAmount > 0.2) {
      shakeX = (Math.random() - 0.5) * this.shakeAmount;
      shakeY = (Math.random() - 0.5) * this.shakeAmount;
    }

    ctx.save();
    ctx.translate(this.vw / 2 - this.camera.x * this.zoom + shakeX, this.vh / 2 - this.camera.y * this.zoom + shakeY);
    ctx.scale(this.zoom, this.zoom);

    var viewW = this.vw / this.zoom;
    var viewH = this.vh / this.zoom;
    var left = this.camera.x - viewW / 2 - TILE;
    var top = this.camera.y - viewH / 2 - TILE;
    var right = this.camera.x + viewW / 2 + TILE;
    var bottom = this.camera.y + viewH / 2 + TILE;

    this._drawFloor(ctx, pal, left, top, right, bottom);
    this._drawDecor(ctx, pal, left, top, right, bottom);
    this._drawWalls(ctx, pal, left, top, right, bottom);
    this._drawProps(ctx, pal, left, top, right, bottom, t);

    for (var i = 0; i < this.chests.length; i++) {
      var c = this.chests[i];
      if (c.x < left || c.x > right || c.y < top || c.y > bottom) continue;
      this._drawChest(ctx, pal, c, t);
    }

    this._drawPlayer(ctx, pal, t);
    this._drawParticles(ctx);
    this._drawAmbient(ctx, pal, t);

    ctx.restore();

    // ขอบมืดรอบจอ
    if (this._vignette) {
      ctx.fillStyle = this._vignette;
      ctx.fillRect(0, 0, this.vw, this.vh);
    }
  };

  World.prototype._drawFloor = function (ctx, pal, left, top, right, bottom) {
    var c0 = Math.max(0, Math.floor(left / TILE));
    var c1 = Math.min(this.cols - 1, Math.ceil(right / TILE));
    var r0 = Math.max(0, Math.floor(top / TILE));
    var r1 = Math.min(this.rows - 1, Math.ceil(bottom / TILE));

    ctx.fillStyle = pal.f1;
    ctx.fillRect(c0 * TILE, r0 * TILE, (c1 - c0 + 1) * TILE, (r1 - r0 + 1) * TILE);

    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = pal.f2;
          ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
        }
      }
    }

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = c0; x <= c1 + 1; x++) {
      ctx.moveTo(x * TILE, r0 * TILE);
      ctx.lineTo(x * TILE, (r1 + 1) * TILE);
    }
    for (var y = r0; y <= r1 + 1; y++) {
      ctx.moveTo(c0 * TILE, y * TILE);
      ctx.lineTo((c1 + 1) * TILE, y * TILE);
    }
    ctx.stroke();
  };

  World.prototype._drawDecor = function (ctx, pal, left, top, right, bottom) {
    ctx.strokeStyle = pal.decor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var i = 0; i < this.decor.length; i++) {
      var d = this.decor[i];
      if (d.x < left || d.x > right || d.y < top || d.y > bottom) continue;
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x2, d.y2);
    }
    ctx.stroke();

    ctx.fillStyle = pal.decor;
    for (var j = 0; j < this.decor.length; j++) {
      var e = this.decor[j];
      if (!e.dot || e.x < left || e.x > right || e.y < top || e.y > bottom) continue;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  World.prototype._drawWalls = function (ctx, pal, left, top, right, bottom) {
    var c0 = Math.max(0, Math.floor(left / TILE));
    var c1 = Math.min(this.cols - 1, Math.ceil(right / TILE));
    var r0 = Math.max(0, Math.floor(top / TILE));
    var r1 = Math.min(this.rows - 1, Math.ceil(bottom / TILE));

    for (var r = r0; r <= r1; r++) {
      for (var c = c0; c <= c1; c++) {
        if (this.grid[r * this.cols + c] !== 1) continue;
        var x = c * TILE;
        var y = r * TILE;
        ctx.fillStyle = pal.wallSide;
        rr(ctx, x + 2, y + 6, TILE - 4, TILE - 6, 7);
        ctx.fill();
        ctx.fillStyle = pal.wall;
        rr(ctx, x + 2, y + 2, TILE - 4, TILE - 12, 7);
        ctx.fill();
        ctx.fillStyle = pal.wallTop;
        rr(ctx, x + 6, y + 5, TILE - 12, 9, 4);
        ctx.fill();
        ctx.fillStyle = pal.wallSide;
        ctx.globalAlpha = 0.5;
        for (var k = 0; k < 2; k++) {
          rr(ctx, x + 12 + k * 18, y + 26, 12, 3, 1.5);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
  };

  World.prototype._drawProps = function (ctx, pal, left, top, right, bottom, t) {
    for (var i = 0; i < this.props.length; i++) {
      var p = this.props[i];
      if (p.x + p.w < left || p.x > right || p.y + TILE < top || p.y > bottom) continue;
      this._drawProp(ctx, pal, p, t);
    }
  };

  World.prototype._drawProp = function (ctx, pal, p, t) {
    var cx = p.x + p.w / 2;
    var baseY = p.y + TILE - 8;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 4, p.w * 0.36, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    switch (p.kind) {
      case 'rack': {
        var w = Math.min(p.w - 12, 54);
        var h = 52;
        var x = cx - w / 2;
        var y = baseY - h;
        var g = ctx.createLinearGradient(0, y, 0, baseY);
        g.addColorStop(0, pal.prop);
        g.addColorStop(1, pal.prop2);
        ctx.fillStyle = g;
        rr(ctx, x, y, w, h, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
        for (var i = 0; i < 3; i++) {
          rr(ctx, x + 7, y + 8 + i * 13, w - 14, 7, 3); ctx.stroke();
        }
        var blink = Math.sin(t * 3 + p.seed * 10) > 0;
        ctx.fillStyle = blink ? pal.accent : 'rgba(255,255,255,0.25)';
        ctx.beginPath(); ctx.arc(x + 10, y + 11.5, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath(); ctx.arc(x + 10, y + 24.5, 2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'desk': {
        var dw = Math.min(p.w - 10, 58);
        ctx.fillStyle = pal.prop2;
        rr(ctx, cx - dw / 2, baseY - 20, dw, 20, 4); ctx.fill();
        ctx.fillStyle = pal.prop;
        rr(ctx, cx - dw / 2 + 4, baseY - 26, dw - 8, 7, 3); ctx.fill();
        // จอภาพ
        ctx.fillStyle = '#0b1220';
        rr(ctx, cx - 15, baseY - 48, 30, 20, 3); ctx.fill();
        ctx.fillStyle = pal.accent;
        ctx.globalAlpha = 0.55;
        rr(ctx, cx - 12, baseY - 45, 24, 14, 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.prop;
        rr(ctx, cx - 2, baseY - 28, 4, 4, 1); ctx.fill();
        break;
      }
      case 'plant': {
        ctx.fillStyle = pal.prop2;
        rr(ctx, cx - 11, baseY - 16, 22, 16, 4); ctx.fill();
        ctx.fillStyle = pal.accent;
        ctx.globalAlpha = 0.75;
        for (var l = 0; l < 3; l++) {
          var angle = -Math.PI / 2 + (l - 1) * 0.6;
          ctx.beginPath();
          ctx.ellipse(cx + Math.cos(angle) * 9, baseY - 24 + Math.sin(angle) * 6, 6, 12, angle, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'crate': {
        var cw = Math.min(p.w - 18, 42);
        ctx.fillStyle = pal.prop;
        rr(ctx, cx - cw / 2, baseY - cw, cw, cw, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - cw / 2 + 4, baseY - cw + 4);
        ctx.lineTo(cx + cw / 2 - 4, baseY - 4);
        ctx.moveTo(cx + cw / 2 - 4, baseY - cw + 4);
        ctx.lineTo(cx - cw / 2 + 4, baseY - 4);
        ctx.stroke();
        break;
      }
      case 'chip': {
        var s = Math.min(p.w - 22, 38);
        ctx.fillStyle = pal.prop;
        rr(ctx, cx - s / 2, baseY - s, s, s, 4); ctx.fill();
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.5;
        for (var pin = 0; pin < 4; pin++) {
          ctx.beginPath();
          ctx.moveTo(cx - s / 2 + 6 + pin * 7, baseY - s - 4);
          ctx.lineTo(cx - s / 2 + 6 + pin * 7, baseY - s);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx - s / 2 + 6 + pin * 7, baseY);
          ctx.lineTo(cx - s / 2 + 6 + pin * 7, baseY + 4);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.prop2;
        rr(ctx, cx - 8, baseY - s / 2 - 8, 16, 16, 3); ctx.fill();
        break;
      }
      case 'terminal': {
        var tw = Math.min(p.w - 12, 52);
        ctx.fillStyle = pal.prop2;
        rr(ctx, cx - tw / 2, baseY - 38, tw, 34, 5); ctx.fill();
        ctx.fillStyle = '#08131f';
        rr(ctx, cx - tw / 2 + 4, baseY - 34, tw - 8, 24, 3); ctx.fill();
        ctx.strokeStyle = pal.accent;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 1.4;
        for (var ln = 0; ln < 3; ln++) {
          ctx.beginPath();
          ctx.moveTo(cx - tw / 2 + 9, baseY - 28 + ln * 6);
          ctx.lineTo(cx - tw / 2 + 9 + (ln === 2 ? 10 : 20 + p.seed * 8), baseY - 28 + ln * 6);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.prop;
        rr(ctx, cx - 12, baseY - 6, 24, 6, 3); ctx.fill();
        break;
      }
      case 'router': {
        ctx.fillStyle = pal.prop;
        rr(ctx, cx - 20, baseY - 16, 40, 16, 4); ctx.fill();
        ctx.strokeStyle = pal.prop2;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 10, baseY - 16); ctx.lineTo(cx - 14, baseY - 32);
        ctx.moveTo(cx + 10, baseY - 16); ctx.lineTo(cx + 14, baseY - 32);
        ctx.stroke();
        ctx.fillStyle = pal.accent;
        ctx.globalAlpha = Math.sin(t * 4 + p.seed * 8) > 0 ? 0.9 : 0.3;
        ctx.beginPath(); ctx.arc(cx - 12, baseY - 9, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx - 5, baseY - 9, 2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        break;
      }
      case 'lock': {
        var lw = Math.min(p.w - 24, 34);
        ctx.fillStyle = pal.prop;
        rr(ctx, cx - lw / 2, baseY - lw, lw, lw * 0.8, 5); ctx.fill();
        ctx.strokeStyle = pal.prop2;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, baseY - lw, lw * 0.26, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.arc(cx, baseY - lw * 0.62, 3, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      default:
        break;
    }
    ctx.restore();
  };

  World.prototype._drawChest = function (ctx, pal, c, t) {
    var bob = Math.sin(t * 2 + c.phase) * 4;
    var x = c.x;
    var y = c.y + bob;
    var opened = c.opened;

    ctx.save();
    // เงา
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 24, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!opened) {
      // ลำแสง
      var beam = ctx.createLinearGradient(x, y - 90, x, y + 10);
      beam.addColorStop(0, 'rgba(251,191,36,0)');
      beam.addColorStop(1, 'rgba(251,191,36,0.16)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 8);
      ctx.lineTo(x - 7, y - 90);
      ctx.lineTo(x + 7, y - 90);
      ctx.lineTo(x + 20, y + 8);
      ctx.closePath();
      ctx.fill();

      // วงแหวนเรืองแสง
      var pulse = 0.55 + Math.sin(t * 3 + c.phase) * 0.25;
      ctx.strokeStyle = 'rgba(251,191,36,' + (0.18 * pulse).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 28 + Math.sin(t * 2 + c.phase) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.shadowColor = opened ? 'rgba(0,0,0,0)' : 'rgba(251,191,36,0.65)';
    ctx.shadowBlur = opened ? 0 : 20;

    // ตัวกล่อง
    var bodyGrad = ctx.createLinearGradient(0, y - 18, 0, y + 18);
    bodyGrad.addColorStop(0, opened ? '#7c5a1f' : '#fbbf24');
    bodyGrad.addColorStop(1, opened ? '#4a3512' : '#d97706');
    ctx.fillStyle = bodyGrad;
    rr(ctx, x - 19, y - 8, 38, 26, 5);
    ctx.fill();
    ctx.shadowBlur = 0;

    // ฝา
    ctx.fillStyle = opened ? '#5c4318' : '#fcd34d';
    if (opened) {
      ctx.save();
      ctx.translate(x, y - 8);
      ctx.rotate(-0.35);
      rr(ctx, -20, -9, 40, 9, 4);
      ctx.fill();
      ctx.restore();
    } else {
      rr(ctx, x - 20, y - 17, 40, 11, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      rr(ctx, x - 14, y - 14, 12, 3, 1.5);
      ctx.fill();
    }

    // แถบตกแต่ง
    ctx.fillStyle = opened ? '#3d2c0f' : '#b45309';
    ctx.fillRect(x - 3, y - 17, 6, 35);

    // เครื่องหมายคำถาม
    if (!opened) {
      ctx.fillStyle = '#3b2503';
      ctx.font = '700 19px "Space Grotesk", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', x, y + 1);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 2);
      ctx.lineTo(x + 8, y - 2);
      ctx.stroke();
    }
    ctx.restore();
  };

  World.prototype._drawPlayer = function (ctx, pal, t) {
    var p = this.player;
    var bob = p.moving ? Math.sin(p.anim * 11) * 2 : Math.sin(t * 2) * 1.2;
    var swing = p.moving ? Math.sin(p.anim * 11) * 5 : 0;
    var x = p.x;
    var y = p.y + bob;

    ctx.save();

    // เงา
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, p.y + 22, 16, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // ขา
    ctx.fillStyle = '#475569';
    rr(ctx, x - 10, p.y + 8 + Math.max(0, swing) * 0.4, 8, 13, 3); ctx.fill();
    rr(ctx, x + 2, p.y + 8 + Math.max(0, -swing) * 0.4, 8, 13, 3); ctx.fill();
    ctx.fillStyle = pal.accent;
    rr(ctx, x - 11, p.y + 18, 10, 4, 2); ctx.fill();
    rr(ctx, x + 1, p.y + 18, 10, 4, 2); ctx.fill();

    // กระเป๋าเป้ (ด้านหลัง)
    if (p.dir === 'up') {
      ctx.fillStyle = pal.accent2;
      rr(ctx, x - 11, p.y - 12, 22, 20, 6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      rr(ctx, x - 6, p.y - 8, 12, 5, 2.5); ctx.fill();
    }

    // ลำตัว
    var body = ctx.createLinearGradient(x - 14, y - 14, x + 14, y + 14);
    body.addColorStop(0, '#f8fafc');
    body.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = body;
    rr(ctx, x - 13, y - 14, 26, 28, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.25)';
    ctx.lineWidth = 1.5;
    rr(ctx, x - 13, y - 14, 26, 28, 9); ctx.stroke();

    // หน้าอกเรืองแสง
    ctx.fillStyle = pal.accent;
    ctx.globalAlpha = 0.9;
    rr(ctx, x - 5, y - 2, 10, 4, 2); ctx.fill();
    ctx.globalAlpha = 1;

    // หัว
    ctx.fillStyle = '#e2e8f0';
    rr(ctx, x - 15, y - 40, 30, 26, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.25)';
    rr(ctx, x - 15, y - 40, 30, 26, 9); ctx.stroke();

    // หน้ากาก
    ctx.fillStyle = '#0f172a';
    rr(ctx, x - 11, y - 36, 22, 17, 5); ctx.fill();

    var blink = (p.blink % 4.2) > 4.0;
    if (p.dir !== 'up') {
      var eyeShift = p.dir === 'left' ? -2 : p.dir === 'right' ? 2 : 0;
      ctx.fillStyle = pal.accent;
      if (blink) {
        ctx.fillRect(x - 6 + eyeShift, y - 28, 4, 1.6);
        ctx.fillRect(x + 2 + eyeShift, y - 28, 4, 1.6);
      } else {
        rr(ctx, x - 6 + eyeShift, y - 30, 4, 5, 2); ctx.fill();
        rr(ctx, x + 2 + eyeShift, y - 30, 4, 5, 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(125,211,252,0.35)';
      rr(ctx, x - 6, y - 30, 12, 3, 1.5); ctx.fill();
    }

    // เสาอากาศ
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 40);
    ctx.lineTo(x, y - 48);
    ctx.stroke();
    ctx.fillStyle = pal.accent2;
    ctx.shadowColor = pal.accent2;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y - 50, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  };

  World.prototype._drawParticles = function (ctx) {
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      ctx.globalAlpha = U.clamp(p.life * 1.6, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  World.prototype._drawAmbient = function (ctx, pal, t) {
    if (calmMode()) return;
    ctx.fillStyle = pal.accent;
    for (var i = 0; i < this.ambient.length; i++) {
      var a = this.ambient[i];
      ctx.globalAlpha = 0.12 + Math.sin(t * 1.4 + a.phase) * 0.08;
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  World.prototype.destroy = function () {
    this.enabled = false;
    global.removeEventListener('keydown', this._boundKeyDown);
    global.removeEventListener('keyup', this._boundKeyUp);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._raf) global.cancelAnimationFrame(this._raf);
  };

  /* ---------------------------------------------------- ภาพตัวอย่างหน้าแรก */
  function Preview(canvas, themeName) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.themeName = themeName || 'lab';
    this.mode = 'dark';
    this.t = 0;
    this.raf = null;
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
    this._resize = this._resize.bind(this);
    global.addEventListener('resize', this._resize);
    this._resize();
    this.start();
  }

  Preview.prototype._resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(global.devicePixelRatio || 1, 2);
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  };

  Preview.prototype.setTheme = function (name, mode) {
    this.themeName = THEMES[name] ? name : 'lab';
    this.mode = mode;
  };

  Preview.prototype.start = function () {
    if (this.raf) return;
    var self = this;
    this._last = performance.now();
    var step = function (now) {
      self.t = now / 1000;
      self._draw();
      self.raf = global.requestAnimationFrame(step);
    };
    this.raf = global.requestAnimationFrame(step);
  };

  Preview.prototype.stop = function () {
    if (this.raf) global.cancelAnimationFrame(this.raf);
    this.raf = null;
  };

  Preview.prototype._draw = function () {
    var ctx = this.ctx;
    var pal = THEMES[this.themeName][this.mode];
    var t = this.t;
    var w = this.w;
    var h = this.h;
    var calm = calmMode();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // ฉากหลัง
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, pal.bg);
    bg.addColorStop(1, pal.f1);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // พื้นเวที
    var floorY = h * 0.66;
    ctx.fillStyle = pal.f2;
    rr(ctx, w * 0.08, floorY, w * 0.84, h * 0.24, 22);
    ctx.fill();
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (var i = 0; i < 6; i++) {
      var gx = w * 0.08 + (w * 0.84 / 6) * i;
      ctx.beginPath();
      ctx.moveTo(gx, floorY + 6);
      ctx.lineTo(gx, floorY + h * 0.24 - 6);
      ctx.stroke();
    }

    // วงแหวนเรืองแสง
    var pulse = calm ? 0.5 : 0.5 + Math.sin(t * 1.6) * 0.2;
    ctx.strokeStyle = 'rgba(251,191,36,' + (0.18 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.68, floorY + h * 0.16, 62, 20, 0, 0, Math.PI * 2);
    ctx.stroke();

    // กล่องคำถาม
    var chest = { x: w * 0.68, y: floorY + h * 0.13 + (calm ? 0 : Math.sin(t * 2) * 4), opened: false, phase: 0.6 };
    this._drawChest(ctx, pal, chest, t);

    // ตัวละคร
    var bob = calm ? 0 : Math.sin(t * 2) * 1.4;
    this._drawPlayer(ctx, pal, w * 0.34, floorY + h * 0.16 + bob, t);

    // ประกายลอย
    if (!calm) {
      for (var s = 0; s < 14; s++) {
        var sx = (w * 0.1 + ((s * 73 + t * 14) % (w * 0.8)));
        var sy = floorY - 20 - ((s * 37 + t * 8) % (h * 0.3));
        ctx.globalAlpha = 0.18 + Math.sin(t + s) * 0.1;
        ctx.fillStyle = s % 3 === 0 ? '#fbbf24' : pal.accent;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.6 + (s % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };

  Preview.prototype._drawChest = World.prototype._drawChest;
  Preview.prototype._drawPlayer = function (ctx, pal, x, y, t) {
    var fake = {
      x: x,
      y: y,
      dir: 'right',
      moving: false,
      anim: 0,
      blink: 1,
      r: 15
    };
    var original = this.__player;
    this.__player = fake;
    // เรียกใช้เมธอดวาดตัวละครของ World โดยสลับ player ชั่วคราว
    World.prototype._drawPlayer.call({ player: fake }, ctx, pal, t);
    this.__player = original;
  };

  Preview.prototype.destroy = function () {
    this.stop();
    global.removeEventListener('resize', this._resize);
  };

  CA.World = World;
  CA.Preview = Preview;
  CA.WORLD_TILE = TILE;
})(window);
