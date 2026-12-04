/* ============================================================================
 * Computer Adventure — game.js
 * ----------------------------------------------------------------------------
 * ควบคุมการเล่นหนึ่งด่าน
 *   • สุ่มคำถามและสลับตัวเลือกใหม่ทุกครั้ง
 *   • เวลา พลังชีวิต คอมโบ เหรียญ และดาว
 *   • ตรวจแบดจ์และบันทึกความคืบหน้าลง Store
 *   • เชื่อม World (canvas) กับ UI ผ่าน callback
 * ========================================================================== */
(function (global) {
  'use strict';

  var CA = global.CA;
  var U = CA.util;

  /* ------------------------------------------------------------ รายชื่อด่าน */
  var LEVELS = [
    { id: 1, name: 'ห้องแล็บแรก', topic: 'devices', theme: 'lab',
      desc: 'รู้จักอุปกรณ์คอมพิวเตอร์รอบตัว' },
    { id: 2, name: 'ภายในเครื่อง', topic: 'system', theme: 'circuit',
      desc: 'CPU, RAM และเมนบอร์ดทำงานอย่างไร' },
    { id: 3, name: 'หน่วยความจำ', topic: 'storage', theme: 'circuit',
      desc: 'ฮาร์ดดิสก์ SSD และการเก็บข้อมูล' },
    { id: 4, name: 'ภาพและพลังงาน', topic: 'graphics', theme: 'lab',
      desc: 'การ์ดจอและพาวเวอร์ซัพพลาย' },
    { id: 5, name: 'จอและอุปกรณ์รับข้อมูล', topic: 'peripherals', theme: 'lab',
      desc: 'จอภาพ คีย์บอร์ด และเมาส์' },
    { id: 6, name: 'พิมพ์และสแกน', topic: 'print', theme: 'lab',
      desc: 'เครื่องพิมพ์และเครื่องสแกนเอกสาร' },
    { id: 7, name: 'โลกเครือข่าย', topic: 'network', theme: 'network',
      desc: 'เราเตอร์ สวิตช์ และโมเด็ม' },
    { id: 8, name: 'อินเทอร์เน็ตและคลาวด์', topic: 'internet', theme: 'cloud',
      desc: 'เชื่อมต่อโลกและเก็บไฟล์ออนไลน์' },
    { id: 9, name: 'จักรวาล AI', topic: 'ai', theme: 'cloud',
      desc: 'ปัญญาประดิษฐ์และเครื่องมือ AI' },
    { id: 10, name: 'ปราการไซเบอร์', topic: 'security', theme: 'security',
      desc: 'ป้องกันตัวจากภัยคุกคามออนไลน์' },
    { id: 11, name: 'ปลอดภัยเมื่อออนไลน์', topic: 'safety', theme: 'security',
      desc: 'ฟิชชิ่ง ข่าวปลอม และความเป็นส่วนตัว' },
    { id: 12, name: 'พลเมืองดิจิทัล', topic: 'citizenship', theme: 'security',
      desc: 'ลิขสิทธิ์ มารยาท และความรับผิดชอบ' },
    { id: 13, name: 'ระบบปฏิบัติการ', topic: 'os', theme: 'code',
      desc: 'Windows, macOS, Android และไฟล์ระบบ' },
    { id: 14, name: 'สำนักงานอัจฉริยะ', topic: 'office', theme: 'lab',
      desc: 'Word, Excel และ PowerPoint' },
    { id: 15, name: 'Google Workspace', topic: 'workspace', theme: 'cloud',
      desc: 'Docs, Sheets, Drive และ Classroom' },
    { id: 16, name: 'ภาษาแห่งคอมพิวเตอร์', topic: 'programming', theme: 'code',
      desc: 'อัลกอริทึม ตัวแปร และลูป' },
    { id: 17, name: 'Scratch', topic: 'scratch', theme: 'code',
      desc: 'สร้างเกมด้วยบล็อกคำสั่ง' },
    { id: 18, name: 'Python', topic: 'python', theme: 'code',
      desc: 'ภาษาโปรแกรมยอดนิยมของโลก' },
    { id: 19, name: 'เว็บและ Apps Script', topic: 'web', theme: 'code',
      desc: 'HTML, CSS, JavaScript และ Google Apps Script' },
    { id: 20, name: 'สุดท้าย: นักสร้างแห่งอนาคต', topic: 'creative', theme: 'lab',
      desc: 'ด่านสุดท้าย ผสมทุกหัวข้อที่เรียนรู้มา', chests: 6, mixed: true, boss: true }
  ];

  function Game(options) {
    this.opts = options || {};
    this.canvas = this.opts.canvas;
    this.handlers = this.opts.handlers || {};
    this.world = new CA.World(this.canvas, {
      mode: function () { return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'; }
    });
    this.world.onInteract = this.interact.bind(this);
    this.session = null;
    this.mode = 'idle';
    this._prevMode = 'playing';
    this._raf = null;
    this._last = 0;
    this._lastHud = '';
    this._lastPrompt = null;
    this._lastTick = 0;
    this._destroyed = false;
    this._joystickCleanup = null;
    this._bindJoystick();
  }

  Game.prototype.start = function (levelId) {
    var level = LEVELS.filter(function (l) { return l.id === levelId; })[0] || LEVELS[0];
    var store = CA.Store.data;
    var diff = CA.DIFFICULTY[store.settings.difficulty] || CA.DIFFICULTY.normal;
    var count = level.chests || 4;
    var questions = this._prepare(level, count);

    var runtime = {
      id: level.id,
      name: level.name,
      desc: level.desc,
      topic: level.topic,
      theme: level.theme,
      boss: !!level.boss,
      chests: questions.length
    };

    var totalTime = diff.time + (level.boss ? 15 : 0);
    this.session = {
      level: runtime,
      questions: questions,
      index: 0,
      score: 0,
      coins: 0,
      lives: diff.lives + (level.boss ? 1 : 0),
      maxLives: diff.lives + (level.boss ? 1 : 0),
      combo: 0,
      maxCombo: 0,
      correct: 0,
      wrong: 0,
      answered: false,
      timeLeft: totalTime,
      totalTime: totalTime,
      elapsed: 0,
      startedAt: performance.now(),
      hintsUsed: 0,
      fiftyUsed: false,
      timeBoostUsed: false,
      questionActive: false,
      results: []
    };

    this.mode = 'playing';
    this._lastTick = totalTime;
    this._lastPrompt = null;
    this._lastHud = '';
    if (this._raf) {
      global.cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    this.world.setTheme(level.theme, document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    this.world.load(runtime, Math.floor(Date.now() / 1000) + level.id);
    this.world.frozen = false;
    this.world.enabled = true;
    if (this.handlers.onStart) this.handlers.onStart(runtime);
    this._emitHud(true);
    this._ensureLoop();
    this._loopStart = performance.now();
    this._last = performance.now();
  };

  Game.prototype._prepare = function (level, count) {
    var all = CA.QUESTIONS;
    var pool;
    if (level.mixed) {
      // ด่านสุดท้าย: สุ่มหัวข้อให้หลากหลาย ไม่ซ้ำหมวด
      var byTopic = {};
      all.forEach(function (q) {
        (byTopic[q.topic] = byTopic[q.topic] || []).push(q);
      });
      var topics = U.shuffle(Object.keys(byTopic));
      pool = [];
      for (var i = 0; i < topics.length && pool.length < count; i++) {
        var pick = U.shuffle(byTopic[topics[i]])[0];
        if (pick) pool.push(pick);
      }
      if (pool.length < count) {
        pool = pool.concat(U.shuffle(all.filter(function (q) { return pool.indexOf(q) === -1; })).slice(0, count - pool.length));
      }
      pool = U.shuffle(pool);
    } else {
      pool = U.shuffle(all.filter(function (q) { return q.topic === level.topic; }));
      if (pool.length < count) {
        pool = pool.concat(U.shuffle(all.filter(function (q) { return q.topic !== level.topic; })).slice(0, count - pool.length));
      }
    }

    return pool.slice(0, count).map(function (q) {
      var order = U.shuffle([0, 1, 2, 3]);
      var choices = order.map(function (sourceIndex) {
        return { text: q.c[sourceIndex], correct: sourceIndex === 0 };
      });
      var answer = order.indexOf(0);
      return {
        id: q.id,
        topic: q.topic,
        question: q.q,
        why: q.why,
        choices: choices,
        answer: answer,
        hidden: []
      };
    });
  };

  /* ------------------------------------------------------------ การโต้ตอบ */
  Game.prototype.interact = function () {
    if (this.mode !== 'playing' || !this.session) return false;
    var chest = this.world.nearestChest();
    if (!chest) return false;
    this.world.openChest(chest);
    CA.Audio.sfx('open');
    this.mode = 'opening';
    this.world.frozen = true;
    var self = this;
    global.setTimeout(function () {
      if (self._destroyed || self.mode !== 'opening') return;
      self.openQuestion();
    }, 240);
    return true;
  };

  Game.prototype.openQuestion = function () {
    if (!this.session) return;
    var s = this.session;
    var q = s.questions[s.index];
    s.answered = false;
    s.questionActive = true;
    this.mode = 'quiz';
    this.world.frozen = true;
    CA.Audio.duck(true);
    if (this.handlers.onQuestion) {
      this.handlers.onQuestion({
        topic: q.topic,
        question: q.question,
        choices: q.choices,
        index: s.index,
        total: s.questions.length,
        hidden: q.hidden.slice(),
        level: s.level,
        score: s.score
      });
    }
  };

  Game.prototype.answer = function (choiceIndex) {
    var s = this.session;
    if (!s || this.mode !== 'quiz' || s.answered) return null;
    var q = s.questions[s.index];
    if (choiceIndex < 0 || choiceIndex >= q.choices.length) return null;
    if (q.hidden.indexOf(choiceIndex) !== -1) return null;

    s.answered = true;
    s.questionActive = false;
    var correct = choiceIndex === q.answer;
    s.results[s.index] = correct;
    var diff = CA.DIFFICULTY[CA.Store.data.settings.difficulty] || CA.DIFFICULTY.normal;
    var points = 0;
    var coins = 0;
    var timeBonus = 0;

    if (correct) {
      s.combo += 1;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      points = 10 + Math.min(s.combo - 1, 5) * 2;
      s.score += points;
      s.coins += 1;
      s.correct += 1;
      coins = 1;
      timeBonus = diff.timeBonus;
      s.timeLeft = Math.min(s.totalTime, s.timeLeft + timeBonus);
      CA.Audio.sfx('correct');
      this.world.burst('rgba(52,211,153,0.95)', 20);
      this.world.burst('rgba(251,191,36,0.9)', 10);
    } else {
      s.combo = 0;
      s.wrong += 1;
      s.lives -= 1;
      CA.Audio.sfx('wrong');
      this.world.shake(12);
    }

    // อัปเดตสถิติระยะยาวทันที เพื่อไม่ให้เสียคะแนนหากปิดหน้าเว็บ
    var store = CA.Store.data;
    store.stats.score += points;
    store.stats.coins += coins;
    store.stats.maxCombo = Math.max(store.stats.maxCombo || 0, s.maxCombo);
    if (correct) {
      store.stats.correct += 1;
      var topic = q.topic;
      store.stats.topics[topic] = (store.stats.topics[topic] || 0) + 1;
    } else {
      store.stats.wrong += 1;
    }
    CA.Store.save();

    var newBadges = this._checkBadges(s, null);
    var total = s.correct + s.wrong;
    var result = {
      correct: correct,
      chosen: choiceIndex,
      answer: q.answer,
      why: q.why,
      points: points,
      combo: s.combo,
      coins: coins,
      lives: s.lives,
      maxLives: s.maxLives,
      score: s.score,
      timeBonus: timeBonus,
      accuracy: total ? Math.round((s.correct / total) * 100) : 100,
      last: s.index + 1 >= s.questions.length,
      outOfLives: s.lives <= 0,
      newBadges: newBadges
    };

    if (this.handlers.onAnswer) this.handlers.onAnswer(result);
    if (newBadges.length && this.handlers.onBadge) newBadges.forEach(this.handlers.onBadge);
    this._emitHud(true);
    return result;
  };

  Game.prototype.next = function () {
    var s = this.session;
    if (!s || this.mode !== 'quiz' || !s.answered) return;
    if (s.lives <= 0) {
      this._finish(false, 'lives');
      return;
    }
    if (s.index + 1 >= s.questions.length) {
      this._finish(true, null);
      return;
    }
    s.index += 1;
    s.answered = false;
    s.fiftyUsed = false;
    this.mode = 'playing';
    this.world.frozen = false;
    CA.Audio.duck(false);
    if (this.handlers.onQuizClose) this.handlers.onQuizClose();
    this._emitHud(true);
  };

  /** ใช้เหรียญตัดสองตัวเลือกที่ผิด */
  Game.prototype.useFifty = function () {
    var s = this.session;
    if (!s || this.mode !== 'quiz' || s.answered) return { ok: false, reason: 'state' };
    var q = s.questions[s.index];
    if (s.fiftyUsed) return { ok: false, reason: 'used' };
    if (CA.Store.data.stats.coins < 5) return { ok: false, reason: 'coins' };
    var wrongs = q.choices.map(function (c, i) { return c.correct ? -1 : i; }).filter(function (i) { return i >= 0; });
    var hide = U.shuffle(wrongs).slice(0, 2);
    q.hidden = hide;
    s.fiftyUsed = true;
    s.hintsUsed += 1;
    CA.Store.data.stats.coins -= 5;
    CA.Store.save();
    CA.Audio.sfx('coin');
    this._emitHud(true);
    return { ok: true, hide: hide, coins: CA.Store.data.stats.coins };
  };

  /** ใช้เหรียญเพิ่มเวลา 10 วินาที */
  Game.prototype.useExtraTime = function () {
    var s = this.session;
    if (!s || s.answered) return { ok: false, reason: 'state' };
    if (s.timeBoostUsed) return { ok: false, reason: 'used' };
    if (CA.Store.data.stats.coins < 8) return { ok: false, reason: 'coins' };
    s.timeBoostUsed = true;
    s.hintsUsed += 1;
    s.timeLeft = Math.min(s.totalTime + 10, s.timeLeft + 10);
    CA.Store.data.stats.coins -= 8;
    CA.Store.save();
    CA.Audio.sfx('coin');
    this._emitHud(true);
    return { ok: true, timeLeft: s.timeLeft, coins: CA.Store.data.stats.coins };
  };

  /* ------------------------------------------------------------ จบด่าน */
  Game.prototype._finish = function (success, reason) {
    var s = this.session;
    if (!s || this.mode === 'ended') return;
    this.mode = 'ended';
    s.questionActive = false;
    this.world.frozen = true;
    CA.Audio.duck(false);

    var total = s.correct + s.wrong;
    var accuracy = total ? Math.round((s.correct / total) * 100) : 0;
    var stars = 0;
    var grade = CA.gradeFor(accuracy);

    if (success) {
      stars = s.wrong === 0 ? 3 : s.wrong <= 1 ? 2 : 1;
      this._saveProgress(s, stars);
      CA.Audio.sfx('levelup');
      if (s.level.id === 20) {
        global.setTimeout(function () { CA.Audio.sfx('victory'); }, 500);
      }
    } else {
      CA.Audio.sfx('gameover');
    }

    var store = CA.Store.data;
    store.stats.playSeconds = (store.stats.playSeconds || 0) + Math.round(s.elapsed);
    var bonusCoins = success ? 3 + stars * 2 : 0;
    if (bonusCoins) {
      store.stats.coins += bonusCoins;
      s.coins += bonusCoins;
    }
    CA.Store.save();

    var newBadges = this._checkBadges(s, success);
    var result = {
      success: success,
      reason: reason,
      level: s.level,
      score: s.score,
      correct: s.correct,
      wrong: s.wrong,
      total: total,
      accuracy: accuracy,
      stars: stars,
      grade: grade,
      timeUsed: Math.round(s.elapsed),
      timeLeft: Math.round(s.timeLeft),
      coins: s.coins,
      bonusCoins: bonusCoins,
      maxCombo: s.maxCombo,
      newBadges: newBadges,
      victory: success && s.level.id === 20,
      nextLevel: success && s.level.id < 20 ? s.level.id + 1 : null
    };
    if (this.handlers.onEnd) this.handlers.onEnd(result);
    if (newBadges.length && this.handlers.onBadge) newBadges.forEach(this.handlers.onBadge);
    this._emitHud(true);
    if (this._raf) {
      global.cancelAnimationFrame(this._raf);
      this._raf = null;
    }
  };

  Game.prototype._saveProgress = function (s, stars) {
    var store = CA.Store.data;
    var id = s.level.id;
    var rec = store.progress.levels[id] || { cleared: false, stars: 0, best: 0, perfect: false, fast: false };
    rec.cleared = true;
    rec.stars = Math.max(rec.stars || 0, stars);
    rec.best = Math.max(rec.best || 0, s.score);
    rec.perfect = !!rec.perfect || s.wrong === 0;
    rec.fast = !!rec.fast || s.timeLeft >= 20;
    store.progress.levels[id] = rec;
    store.progress.unlocked = Math.max(store.progress.unlocked || 1, Math.min(20, id + 1));
    CA.Store.save();
  };

  Game.prototype._checkBadges = function (s, success) {
    var store = CA.Store.data;
    var unlocked = [];
    var topics = store.stats.topics || {};
    var coding = (topics.programming || 0) + (topics.scratch || 0) + (topics.python || 0) + (topics.web || 0);
    var network = (topics.network || 0) + (topics.internet || 0);
    var total = (store.stats.correct || 0) + (store.stats.wrong || 0);
    var acc = total ? (store.stats.correct / total) * 100 : 0;

    function award(id) {
      if (!store.badges[id]) {
        store.badges[id] = { at: new Date().toISOString() };
        var meta = CA.BADGES.filter(function (b) { return b.id === id; })[0];
        if (meta) unlocked.push(meta);
      }
    }

    if (success) {
      if (s.wrong === 0) award('perfect');
      if (s.timeLeft >= 20) award('speed');
      var cleared = Object.keys(store.progress.levels).filter(function (k) {
        return store.progress.levels[k].cleared;
      }).length;
      if (store.progress.levels[20] && store.progress.levels[20].cleared) award('champion');
      if (cleared >= 20) award('champion');
    }
    if ((topics.ai || 0) >= 10) award('ai');
    if (coding >= 20) award('coding');
    if (network >= 15) award('network');
    if (total >= 60 && acc >= 90) award('genius');

    if (unlocked.length) {
      CA.Store.save();
      CA.Audio.sfx('badge');
    }
    return unlocked;
  };

  /* ------------------------------------------------------------ หยุด/ออก */
  Game.prototype.pause = function () {
    if (!this.session) return false;
    if (this.mode !== 'playing') return false;
    this._prevMode = this.mode;
    this.mode = 'paused';
    this.world.frozen = true;
    CA.Audio.duck(true);
    if (this.handlers.onPause) {
      this.handlers.onPause({
        level: this.session.level,
        score: this.session.score,
        correct: this.session.correct,
        wrong: this.session.wrong,
        lives: this.session.lives,
        maxLives: this.session.maxLives
      });
    }
    return true;
  };

  Game.prototype.resume = function () {
    if (this.mode !== 'paused') return;
    this.mode = this._prevMode;
    this.world.frozen = this.mode === 'quiz';
    this.world.enabled = true;
    CA.Audio.duck(this.mode === 'quiz');
    if (this.handlers.onResume) this.handlers.onResume();
  };

  Game.prototype.restart = function () {
    if (!this.session) return;
    var id = this.session.level.id;
    this.start(id);
  };

  Game.prototype.quit = function () {
    this.mode = 'idle';
    this.session = null;
    this._lastPrompt = null;
    this._lastHud = '';
    this.world.enabled = false;
    this.world.frozen = true;
    if (this._raf) {
      global.cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    if (this.handlers.onQuit) this.handlers.onQuit();
  };

  /* ------------------------------------------------------------ ลูปเกม */
  Game.prototype._ensureLoop = function () {
    if (this._raf) return;
    var self = this;
    this._last = performance.now();
    var step = function (now) {
      self._frame(now);
      if (self.mode === 'ended' || !self.session) {
        self._raf = null;
        return;
      }
      self._raf = global.requestAnimationFrame(step);
    };
    this._raf = global.requestAnimationFrame(step);
  };

  Game.prototype._frame = function (now) {
    if (this._destroyed) return;
    var dt = Math.min(0.05, Math.max(0, (now - this._last) / 1000));
    this._last = now;
    var s = this.session;
    if (!s) return;

    var timerRunning = false;
    if (this.mode === 'playing') timerRunning = true;
    else if (this.mode === 'quiz' && !s.answered) timerRunning = true;

    if (timerRunning) {
      s.timeLeft -= dt;
      s.elapsed += dt;
      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        this._emitHud(true);
        this._finish(false, 'time');
        return;
      }
      var sec = Math.ceil(s.timeLeft);
      if (sec <= 10 && sec !== this._lastTick) {
        this._lastTick = sec;
        CA.Audio.sfx('tick');
      }
    }

    if (this.mode !== 'paused' && this.mode !== 'ended') {
      this.world.update(dt);
    }
    this.world.render(now);

    // แจ้งสถานะกล่องใกล้ตัวให้ UI
    var prompt = null;
    if (this.mode === 'playing') {
      var chest = this.world.nearestChest();
      prompt = chest ? { id: chest.id } : null;
    }
    var promptKey = prompt ? 'c' + prompt.id : '';
    var lastPromptKey = this._lastPrompt ? 'c' + this._lastPrompt.id : '';
    if (promptKey !== lastPromptKey) {
      this._lastPrompt = prompt;
      if (this.handlers.onPrompt) this.handlers.onPrompt(prompt);
    }

    this._emitHud(false);
  };

  Game.prototype._emitHud = function (force) {
    var s = this.session;
    if (!s || !this.handlers.onHud) return;
    var total = s.correct + s.wrong;
    var payload = {
      score: s.score,
      coins: CA.Store.data.stats.coins,
      lives: s.lives,
      maxLives: s.maxLives,
      combo: s.combo,
      accuracy: total ? Math.round((s.correct / total) * 100) : 100,
      time: Math.ceil(s.timeLeft),
      timeMax: s.totalTime,
      level: s.level,
      questionIndex: s.index,
      questions: s.questions.length,
      answered: s.answered,
      mode: this.mode,
      answeredStates: []
    };
    // สถานะจุดความคืบหน้า: ผ่าน / ผิด / ปัจจุบัน / รอ
    for (var i = 0; i < s.questions.length; i++) {
      if (s.results[i] === true) payload.answeredStates.push('done');
      else if (s.results[i] === false) payload.answeredStates.push('miss');
      else if (i === s.index) payload.answeredStates.push('current');
      else payload.answeredStates.push('todo');
    }
    var key = JSON.stringify(payload);
    if (!force && key === this._lastHud) return;
    this._lastHud = key;
    this.handlers.onHud(payload);
  };

  Game.prototype.destroy = function () {
    this._destroyed = true;
    if (this._raf) global.cancelAnimationFrame(this._raf);
    this._raf = null;
    this.world.destroy();
    if (this._joystickCleanup) this._joystickCleanup();
  };

  /* ------------------------------------------------------ จอยสติ๊กสัมผัส */
  Game.prototype._bindJoystick = function () {
    var el = this.opts.joystick;
    var knob = this.opts.stick;
    if (!el || !knob) return;
    var self = this;
    var active = false;
    var pointerId = null;
    var cx = 0;
    var cy = 0;
    var MAX = 40;

    function setKnob(dx, dy) {
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }

    function onDown(e) {
      if (self.mode === 'paused' || self.mode === 'ended') return;
      active = true;
      pointerId = e.pointerId;
      var rect = el.getBoundingClientRect();
      cx = rect.left + rect.width / 2;
      cy = rect.top + rect.height / 2;
      el.setPointerCapture(pointerId);
      onMove(e);
      e.preventDefault();
    }

    function onMove(e) {
      if (!active || e.pointerId !== pointerId) return;
      var dx = e.clientX - cx;
      var dy = e.clientY - cy;
      var dist = Math.hypot(dx, dy);
      if (dist > MAX) {
        dx = (dx / dist) * MAX;
        dy = (dy / dist) * MAX;
      }
      setKnob(dx, dy);
      self.world.analog.x = dx / MAX;
      self.world.analog.y = dy / MAX;
      e.preventDefault();
    }

    function onUp(e) {
      if (e.pointerId !== pointerId) return;
      active = false;
      pointerId = null;
      setKnob(0, 0);
      self.world.analog.x = 0;
      self.world.analog.y = 0;
    }

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    this._joystickCleanup = function () {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
  };

  /* -------------------------------------------------------------- Debug */
  Game.prototype.debugTeleportToChest = function (index) {
    if (!this.session) return false;
    var chest = this.world.chests[index || 0];
    if (!chest) return false;
    this.world.player.x = chest.x;
    this.world.player.y = chest.y + 46;
    this.world.camera.x = chest.x;
    this.world.camera.y = chest.y;
    return true;
  };

  Game.prototype.debugState = function () {
    if (!this.session) return null;
    var s = this.session;
    return {
      mode: this.mode,
      level: s.level.id,
      index: s.index,
      score: s.score,
      lives: s.lives,
      combo: s.combo,
      correct: s.correct,
      wrong: s.wrong,
      timeLeft: s.timeLeft,
      totalTime: s.totalTime,
      coins: CA.Store.data.stats.coins,
      answered: s.answered,
      currentAnswer: s.questions[s.index] ? s.questions[s.index].answer : -1,
      questionText: s.questions[s.index] ? s.questions[s.index].question : '',
      questionId: s.questions[s.index] ? s.questions[s.index].id : '',
      topic: s.questions[s.index] ? s.questions[s.index].topic : '',
      currentChoices: s.questions[s.index] ? s.questions[s.index].choices.map(function (c) { return c.text; }) : [],
      player: { x: this.world.player.x, y: this.world.player.y },
      chests: this.world.chests.map(function (c) { return { x: c.x, y: c.y, opened: c.opened }; }),
      livesLost: s.maxLives - s.lives
    };
  };

  CA.Game = Game;
  CA.LEVELS = LEVELS;
})(window);
