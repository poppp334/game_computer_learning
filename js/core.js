/* ============================================================================
 * Computer Adventure — core.js
 * ----------------------------------------------------------------------------
 * ชั้นพื้นฐานที่ทุกส่วนของเกมใช้ร่วมกัน
 *   • util   ฟังก์ชันช่วยเหลือ (สุ่ม, จัดรูปแบบ, วันที่ไทย)
 *   • Store  บันทึกความคืบหน้าลง localStorage พร้อมกู้คืนค่าเริ่มต้น
 *   • Audio  สังเคราะห์เสียงและเพลงด้วย Web Audio API (ไม่ต้องโหลดไฟล์เสียง)
 * ========================================================================== */
(function (global) {
  'use strict';

  var CA = (global.CA = global.CA || {});

  /* ------------------------------------------------------------- ยูทิลิตี้ */
  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(min, max) { return min + Math.random() * (max - min); }
  function randInt(min, max) { return Math.floor(rand(min, max + 1)); }

  /** สลับลำดับแบบ Fisher–Yates (คืนอาร์เรย์ใหม่ ไม่แตะต้นฉบับ) */
  function shuffle(list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  /** ตัวสร้างเลขสุ่มแบบกำหนดเมล็ดได้ ใช้สร้างแผนที่เดิมทุกครั้งที่เล่นด่านเดิม */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pad2(n) { return n < 10 ? '0' + n : String(n); }

  var THAI_MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  var THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

  /** วันที่แบบไทย: 1 ธันวาคม 2569 */
  function thaiDate(date) {
    var d = date || new Date();
    return d.getDate() + ' ' + THAI_MONTHS[d.getMonth()] + ' ' + (d.getFullYear() + 543);
  }
  function thaiDateShort(date) {
    var d = date || new Date();
    return d.getDate() + ' ' + THAI_MONTHS_SHORT[d.getMonth()] + ' ' + (d.getFullYear() + 543);
  }

  function formatNumber(n) {
    var v = Number(n) || 0;
    try { return v.toLocaleString('th-TH'); } catch (e) { return String(v); }
  }

  function escapeHtml(text) {
    return String(text == null ? '' : text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function icon(name, cls) {
    return '<svg class="ico ' + (cls || '') + '" aria-hidden="true"><use href="#' + name + '"/></svg>';
  }

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

  function on(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    return function () { target.removeEventListener(type, handler, options); };
  }

  function prefersReducedMotion() {
    return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function isTouch() {
    return global.matchMedia && global.matchMedia('(pointer: coarse)').matches;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  /** รอให้ฟอนต์พร้อมก่อนวาดลง canvas (กันข้อความใบประกาศเพี้ยน) */
  function fontsReady() {
    if (document.fonts && document.fonts.ready) return document.fonts.ready;
    return Promise.resolve();
  }

  CA.$ = $;
  CA.$$ = $$;
  CA.icon = icon;
  CA.util = {
    clamp: clamp, lerp: lerp, rand: rand, randInt: randInt, shuffle: shuffle,
    mulberry32: mulberry32, pad2: pad2, thaiDate: thaiDate, thaiDateShort: thaiDateShort,
    formatNumber: formatNumber, escapeHtml: escapeHtml, clone: clone, on: on,
    prefersReducedMotion: prefersReducedMotion, isTouch: isTouch, uid: uid,
    fontsReady: fontsReady
  };

  /* ------------------------------------------------------------ ที่เก็บข้อมูล */
  var STORAGE_KEY = 'computer-adventure.v1';

  function defaultData() {
    return {
      version: 1,
      createdAt: new Date().toISOString(),
      settings: {
        theme: 'system',
        accent: 'aurora',
        sfx: true,
        music: true,
        difficulty: 'normal',
        reducedMotion: false
      },
      studentName: '',
      progress: { unlocked: 1, levels: {} },
      stats: { correct: 0, wrong: 0, score: 0, coins: 0, maxCombo: 0, topics: {}, playSeconds: 0 },
      badges: {},
      minigames: {}
    };
  }

  /** รวมค่าที่บันทึกไว้กับค่าเริ่มต้น เพื่อรองรับข้อมูลจากเวอร์ชันเก่า */
  function mergeDefaults(target, source) {
    var out = clone(target);
    if (!source || typeof source !== 'object') return out;
    Object.keys(source).forEach(function (key) {
      var val = source[key];
      if (!(key in out)) {
        // คีย์ที่ไม่มีในค่าเริ่มต้น เช่น levels 1–20, badge id, topic key
        // ต้องถูกเก็บไว้ ไม่อย่างนั้นความคืบหน้าจะหายเมื่อโหลดใหม่
        if (val !== undefined && val !== null) out[key] = clone(val);
        return;
      }
      var def = out[key];
      if (def && typeof def === 'object' && !Array.isArray(def) && val && typeof val === 'object' && !Array.isArray(val)) {
        out[key] = mergeDefaults(def, val);
      } else if (val !== undefined && val !== null) {
        out[key] = val;
      }
    });
    return out;
  }

  var Store = {
    key: STORAGE_KEY,
    data: null,

    load: function () {
      var raw = null;
      try { raw = global.localStorage.getItem(STORAGE_KEY); } catch (e) { /* โหมดส่วนตัวอาจบล็อก */ }
      var parsed = null;
      if (raw) {
        try { parsed = JSON.parse(raw); } catch (e) { parsed = null; }
      }
      this.data = mergeDefaults(defaultData(), parsed);
      if (!parsed || !parsed.createdAt) {
        this.data.createdAt = new Date().toISOString();
        this.save();
      }
      return this.data;
    },

    save: function () {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        return true;
      } catch (e) {
        return false;
      }
    },

    update: function (fn) {
      fn(this.data);
      this.save();
      return this.data;
    },

    reset: function () {
      this.data = defaultData();
      this.save();
      return this.data;
    },

    /** ส่งออกเป็นไฟล์ JSON เพื่อเก็บเป็นหลักฐานการเรียน */
    exportJSON: function () {
      return JSON.stringify({
        game: 'Computer Adventure',
        exportedAt: new Date().toISOString(),
        data: this.data
      }, null, 2);
    }
  };

  CA.Store = Store;

  /* ---------------------------------------------------------------- เสียง */
  var NOTE = { C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5, E6: 1318.51 };

  var CHORDS = [
    { pad: [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.G4], bass: NOTE.A3, arp: [NOTE.A4, NOTE.C5, NOTE.E5, NOTE.G5] },
    { pad: [NOTE.F3, NOTE.A3, NOTE.C4, NOTE.E4], bass: NOTE.F3, arp: [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.E5] },
    { pad: [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.B4], bass: NOTE.C3, arp: [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.B4] },
    { pad: [NOTE.G3, NOTE.B3, NOTE.D4, NOTE.E4], bass: NOTE.G3, arp: [NOTE.G4, NOTE.B4, NOTE.D5, NOTE.E5] }
  ];

  function AudioEngine() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.enabledSfx = true;
    this.enabledMusic = true;
    this._timer = null;
    this._step = 0;
    this._nextTime = 0;
    this._running = false;
    this._level = 0.16;
    this._noiseBuffer = null;
    this._unlocked = false;
  }

  AudioEngine.prototype.init = function () {
    if (this.ctx) return true;
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return false;
    try {
      this.ctx = new Ctx();
    } catch (e) {
      return false;
    }
    var ctx = this.ctx;

    var compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 24;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.25;

    this.master = ctx.createGain();
    this.master.gain.value = 0.9;

    var tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 7200;
    tone.Q.value = 0.4;

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.9;

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;

    this.sfxBus.connect(this.master);
    this.musicBus.connect(tone);
    tone.connect(this.master);
    this.master.connect(compressor);
    compressor.connect(ctx.destination);

    // สร้างเสียงรบกวนสีขาวไว้ใช้ซ้ำ (ไฮแฮท)
    var len = Math.floor(ctx.sampleRate * 0.4);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._noiseBuffer = buffer;

    return true;
  };

  AudioEngine.prototype.unlock = function () {
    if (!this.init()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this._unlocked = true;
    if (this.enabledMusic) this.startMusic();
  };

  AudioEngine.prototype.setSfx = function (on) {
    this.enabledSfx = !!on;
  };

  AudioEngine.prototype.setMusic = function (on) {
    this.enabledMusic = !!on;
    if (!on) this.stopMusic();
    else if (this._unlocked) this.startMusic();
  };

  AudioEngine.prototype.setMusicVolume = function (value) {
    this._level = clamp(value, 0, 0.5);
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this._level, this.ctx.currentTime, 0.08);
    }
  };

  AudioEngine.prototype.duck = function (on) {
    if (!this.musicBus || !this.ctx) return;
    var target = on ? this._level * 0.35 : this._level;
    this.musicBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  };

  AudioEngine.prototype._tone = function (freq, opts) {
    if (!this.ctx) return;
    var o = opts || {};
    var ctx = this.ctx;
    var start = ctx.currentTime + (o.delay || 0);
    var dur = o.dur || 0.16;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), start + dur);

    var peak = o.gain == null ? 0.12 : o.gain;
    var attack = o.attack == null ? 0.006 : o.attack;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    var node = osc;
    if (o.filter) {
      var f = ctx.createBiquadFilter();
      f.type = o.filter.type || 'lowpass';
      f.frequency.value = o.filter.freq || 1200;
      node.connect(f);
      node = f;
    }
    node.connect(gain);
    gain.connect(o.bus || this.sfxBus);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  };

  AudioEngine.prototype._noise = function (opts) {
    if (!this.ctx || !this._noiseBuffer) return;
    var o = opts || {};
    var ctx = this.ctx;
    var start = ctx.currentTime + (o.delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer;
    var filter = ctx.createBiquadFilter();
    filter.type = o.type || 'highpass';
    filter.frequency.value = o.freq || 5000;
    var gain = ctx.createGain();
    var dur = o.dur || 0.06;
    gain.gain.setValueAtTime(o.gain == null ? 0.03 : o.gain, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(o.bus || this.sfxBus);
    src.start(start);
    src.stop(start + dur + 0.02);
  };

  /** เล่นเสียงเอฟเฟกต์ตามชื่อ */
  AudioEngine.prototype.sfx = function (name) {
    if (!this.enabledSfx) return;
    if (!this.init()) return;
    if (this.ctx.state === 'suspended') return;
    var self = this;
    var seq = function (notes, type, gap, dur, gain) {
      notes.forEach(function (f, i) {
        self._tone(f, { type: type, delay: i * gap, dur: dur, gain: gain });
      });
    };

    switch (name) {
      case 'click':
        this._tone(620, { type: 'triangle', dur: 0.06, gain: 0.05, to: 760 });
        break;
      case 'open':
        this._noise({ freq: 1800, dur: 0.18, gain: 0.02, type: 'bandpass' });
        this._tone(330, { type: 'sine', dur: 0.28, gain: 0.07, to: 660 });
        break;
      case 'correct':
        seq([NOTE.C5, NOTE.E5, NOTE.G5], 'triangle', 0.075, 0.26, 0.09);
        break;
      case 'wrong':
        this._tone(220, { type: 'sawtooth', dur: 0.32, gain: 0.075, to: 130,
          filter: { type: 'lowpass', freq: 900 } });
        this._tone(110, { type: 'sine', dur: 0.3, gain: 0.05, to: 70 });
        break;
      case 'coin':
        seq([NOTE.C6, NOTE.E6], 'sine', 0.055, 0.14, 0.06);
        break;
      case 'levelup':
        seq([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6], 'triangle', 0.085, 0.34, 0.075);
        break;
      case 'gameover':
        seq([NOTE.G4, NOTE.F4, NOTE.E4, NOTE.C4], 'sine', 0.18, 0.45, 0.08);
        break;
      case 'victory':
        seq([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6], 'triangle', 0.11, 0.3, 0.085);
        setTimeout(function () {
          seq([NOTE.G5, NOTE.C6, NOTE.E6], 'triangle', 0.12, 0.5, 0.075);
        }, 520);
        break;
      case 'badge':
        seq([NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6], 'sine', 0.07, 0.4, 0.06);
        break;
      case 'tick':
        this._tone(880, { type: 'square', dur: 0.04, gain: 0.025 });
        break;
      case 'type':
        this._tone(1200, { type: 'square', dur: 0.03, gain: 0.02 });
        break;
      case 'miss':
        this._tone(300, { type: 'square', dur: 0.1, gain: 0.04, to: 180 });
        break;
      default:
        break;
    }
  };

  /* ---------------------------- เพลงประกอบ (สังเคราะห์สด) ---------------------------- */
  AudioEngine.prototype.startMusic = function () {
    if (!this.enabledMusic || !this.ctx || this._running) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this._running = true;
    this._step = 0;
    this._nextTime = this.ctx.currentTime + 0.15;
    this.setMusicVolume(this._level);
    var self = this;
    this._timer = global.setInterval(function () { self._schedule(); }, 40);
  };

  AudioEngine.prototype.stopMusic = function () {
    this._running = false;
    if (this._timer) { global.clearInterval(this._timer); this._timer = null; }
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  };

  AudioEngine.prototype._schedule = function () {
    if (!this._running || !this.ctx) return;
    var stepDur = 60 / 84 / 4; // 84 BPM, โน้ต 16th
    var horizon = this.ctx.currentTime + 0.4;
    while (this._nextTime < horizon) {
      this._playStep(this._step, this._nextTime);
      this._nextTime += stepDur;
      this._step = (this._step + 1) % 128;
    }
  };

  AudioEngine.prototype._playStep = function (step, time) {
    var ctx = this.ctx;
    var bar = Math.floor(step / 16) % 4;
    var beat = step % 16;
    var chord = CHORDS[bar];
    var bus = this.musicBus;

    var voice = function (freq, type, dur, gain, attack) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.exponentialRampToValueAtTime(gain, time + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(g); g.connect(bus);
      osc.start(time); osc.stop(time + dur + 0.03);
    };

    // แพด: ขึ้นต้นบาร์
    if (beat === 0) {
      chord.pad.forEach(function (freq, i) {
        voice(freq * (i === 3 ? 1 : 1), 'triangle', 3.1, 0.035, 0.9);
      });
      voice(chord.bass, 'sine', 1.35, 0.10, 0.05);
      voice(chord.bass / 2, 'sine', 1.6, 0.06, 0.08);
    }
    // เบสครึ่งบาร์
    if (beat === 8) voice(chord.bass, 'sine', 1.1, 0.07, 0.05);

    // อาร์เปจิโอแบบเบาๆ ทุกโน้ตแปด
    if (beat % 2 === 0) {
      var note = chord.arp[(beat / 2) % chord.arp.length];
      voice(note, 'sine', 0.32, 0.026, 0.01);
    }
    // ไฮแฮท
    if (beat % 4 === 2) {
      var src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer;
      var hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 7000;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.012, time);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
      src.connect(hp); hp.connect(g); g.connect(bus);
      src.start(time); src.stop(time + 0.07);
    }
    // ประกายเสียงสูงทุก 4 บาร์
    if (step === 0) voice(NOTE.C6, 'sine', 1.8, 0.018, 0.4);
  };

  AudioEngine.prototype.suspend = function () {
    if (!this.ctx) return;
    this.stopMusic();
    if (this.ctx.state === 'running') this.ctx.suspend();
  };

  AudioEngine.prototype.resume = function () {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this.enabledMusic && this._unlocked) this.startMusic();
  };

  CA.Audio = new AudioEngine();

  /* ------------------------------------------------------ ค่าคงที่ของเกม */
  CA.DIFFICULTY = {
    easy: { label: 'ฝึกฝน', time: 90, lives: 5, timeBonus: 6 },
    normal: { label: 'มาตรฐาน', time: 60, lives: 3, timeBonus: 5 },
    hard: { label: 'ท้าทาย', time: 45, lives: 2, timeBonus: 4 }
  };

  CA.GRADES = [
    { min: 100, letter: 'A+', label: 'ยอดเยี่ยม' },
    { min: 90, letter: 'A', label: 'ดีมาก' },
    { min: 75, letter: 'B', label: 'ดี' },
    { min: 60, letter: 'C', label: 'พอใช้' },
    { min: 0, letter: 'D', label: 'ต้องฝึกเพิ่ม' }
  ];

  CA.gradeFor = function (accuracy) {
    for (var i = 0; i < CA.GRADES.length; i++) {
      if (accuracy >= CA.GRADES[i].min) return CA.GRADES[i];
    }
    return CA.GRADES[CA.GRADES.length - 1];
  };

  /* แบดจ์ 7 รางวัล — ตรวจสอบใน game.js */
  CA.BADGES = [
    { id: 'perfect', name: 'Perfect', th: 'ไร้ที่ติ', icon: 'i-star',
      desc: 'ผ่านด่านโดยตอบถูกทุกข้อ', color: 'warn' },
    { id: 'speed', name: 'Speed Master', th: 'จอมไว', icon: 'i-clock',
      desc: 'ผ่านด่านโดยเหลือเวลาอย่างน้อย 20 วินาที', color: 'cyan' },
    { id: 'champion', name: 'Champion', th: 'แชมป์เปี้ยน', icon: 'i-trophy',
      desc: 'ผ่านครบทั้ง 20 ด่าน', color: 'amber' },
    { id: 'ai', name: 'AI Expert', th: 'ผู้เชี่ยวชาญ AI', icon: 'i-ai',
      desc: 'ตอบคำถามหมวดปัญญาประดิษฐ์ถูก 10 ข้อ', color: 'violet' },
    { id: 'coding', name: 'Coding Master', th: 'ปรมาจารย์โค้ด', icon: 'i-code',
      desc: 'ตอบคำถามหมวดการเขียนโปรแกรมถูก 20 ข้อ', color: 'mint' },
    { id: 'network', name: 'Network Hero', th: 'ฮีโร่เครือข่าย', icon: 'i-network',
      desc: 'ตอบคำถามหมวดเครือข่ายถูก 15 ข้อ', color: 'cyan' },
    { id: 'genius', name: 'Computer Genius', th: 'อัจฉริยะคอมพิวเตอร์', icon: 'i-cpu',
      desc: 'ความแม่นยำ 90% ขึ้นไป จากการตอบ 60 ข้อ', color: 'rose' }
  ];

  /** เป้าหมายของแบดจ์แต่ละอัน ใช้แสดงแถบความคืบหน้า */
  CA.badgeProgress = function (id, data) {
    var stats = data.stats || {};
    var topics = stats.topics || {};
    var total = (stats.correct || 0) + (stats.wrong || 0);
    var coding = (topics.programming || 0) + (topics.scratch || 0) + (topics.python || 0) + (topics.web || 0);
    var network = (topics.network || 0) + (topics.internet || 0);
    switch (id) {
      case 'perfect': {
        var any = Object.keys(data.progress.levels || {}).some(function (k) {
          return data.progress.levels[k].perfect;
        });
        return { value: any ? 1 : 0, target: 1 };
      }
      case 'speed': {
        var fast = Object.keys(data.progress.levels || {}).some(function (k) {
          return data.progress.levels[k].fast;
        });
        return { value: fast ? 1 : 0, target: 1 };
      }
      case 'champion': {
        var done = Object.keys(data.progress.levels || {}).filter(function (k) {
          return data.progress.levels[k].cleared;
        }).length;
        return { value: done, target: 20 };
      }
      case 'ai': return { value: topics.ai || 0, target: 10 };
      case 'coding': return { value: coding, target: 20 };
      case 'network': return { value: network, target: 15 };
      case 'genius': {
        var acc = total ? Math.round(((stats.correct || 0) / total) * 100) : 0;
        return { value: total >= 60 ? Math.min(acc, 90) : Math.min(total, 60), target: total >= 60 ? 90 : 60 };
      }
      default: return { value: 0, target: 1 };
    }
  };

})(window);
