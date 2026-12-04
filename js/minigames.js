/* ============================================================================
 * Computer Adventure — minigames.js
 * ----------------------------------------------------------------------------
 * มินิเกม 4 เกมที่เล่นสั้นและได้เหรียญไปใช้ช่วยในด่านจริง
 *   1. match  จับคู่อุปกรณ์กับหน้าที่
 *   2. type   พิมพ์ศัพท์คอมพิวเตอร์ให้ทันเวลา
 *   3. phish  ตัดสินใจว่าอีเมลใดเป็นฟิชชิ่ง
 *   4. virus กำจัดไวรัสบนหน้าจอด้วยการแตะ
 *
 * ทุกเกมใช้โครงเดียวกัน: แนะนำ → เล่น → สรุปผล
 * คะแนนที่ดีที่สุดถูกบันทึกใน Store.data.minigames
 * ========================================================================== */
(function (global) {
  'use strict';

  var CA = global.CA;
  var U = CA.util;
  var icon = CA.icon;

  /* --------------------------------------------------------- ข้อมูลเกม */
  var GAMES = [
    {
      id: 'match',
      name: 'จับคู่อุปกรณ์',
      icon: 'i-cpu',
      desc: 'เลือกอุปกรณ์ทางซ้าย แล้วเลือกหน้าที่ที่ตรงกันทางขวา ให้ครบคู่ก่อนเวลาหมด',
      time: 75,
      rules: [
        'จับคู่ถูกได้ 10 คะแนน',
        'จับคู่ผิดลด 3 คะแนน',
        'จับคู่ครบเร็ว ได้โบนัสเวลา',
        'ทุกเกมได้เหรียญไปใช้ในด่านจริง'
      ]
    },
    {
      id: 'type',
      name: 'พิมพ์ศัพท์คอมพิวเตอร์',
      icon: 'i-keyboard',
      desc: 'อ่านความหมายภาษาไทย แล้วพิมพ์คำศัพท์ภาษาอังกฤษให้ถูกต้องก่อนหมดเวลา',
      time: 60,
      rules: [
        'ตอบถูกได้ 12 คะแนน',
        'พิมพ์ตัวพิมพ์ใหญ่หรือเล็กก็ได้',
        'กด Enter เพื่อส่งคำตอบ',
        'ยิ่งตอบเร็ว ยิ่งได้เล่นหลายข้อ'
      ]
    },
    {
      id: 'phish',
      name: 'จับฟิชชิ่ง',
      icon: 'i-shield',
      desc: 'อ่านอีเมลตัวอย่าง แล้วตัดสินว่าเป็นข้อความปลอดภัยหรือเป็นฟิชชิ่งที่ควรระวัง',
      time: 90,
      rules: [
        'ตัดสินถูกได้ 12 คะแนน',
        'อ่านรายละเอียดผู้ส่งและลิงก์ให้ดี',
        'มีทั้งหมด 6 อีเมล',
        'คำอธิบายจะบอกสัญญาณเตือนของแต่ละฉบับ'
      ]
    },
    {
      id: 'virus',
      name: 'กำจัดไวรัส',
      icon: 'i-bug',
      desc: 'แตะไวรัสสีแดงเพื่อกำจัด แต่หลีกเลี่ยงไฟล์สีเขียวที่เป็นไฟล์ปลอดภัย',
      time: 45,
      rules: [
        'กำจัดไวรัสได้ 10 คะแนน',
        'แตะไฟล์ปลอดภัยลด 5 คะแนน',
        'ไวรัสที่หลุดถึงขอบล่างลดเวลา 3 วินาที',
        'ใช้ได้ทั้งเมาส์และหน้าจอสัมผัส'
      ]
    }
  ];

  var MATCH_PAIRS = [
    { term: 'CPU', def: 'ประมวลผลคำสั่งทั้งหมด' },
    { term: 'RAM', def: 'หน่วยความจำชั่วคราว' },
    { term: 'SSD', def: 'ที่เก็บข้อมูลแบบไม่หมุน' },
    { term: 'GPU', def: 'ประมวลผลภาพและกราฟิก' },
    { term: 'PSU', def: 'จ่ายไฟให้ทุกชิ้นส่วน' },
    { term: 'Router', def: 'เลือกเส้นทางส่งข้อมูล' },
    { term: 'Switch', def: 'เชื่อมอุปกรณ์ในเครือข่ายเดียวกัน' },
    { term: 'Modem', def: 'แปลงสัญญาณกับผู้ให้บริการ' },
    { term: 'DNS', def: 'แปลงชื่อเว็บเป็นหมายเลข IP' },
    { term: 'Firewall', def: 'กรองข้อมูลเข้าและออก' },
    { term: 'Cloud', def: 'เก็บไฟล์บนเซิร์ฟเวอร์ออนไลน์' },
    { term: 'UPS', def: 'สำรองไฟเมื่อไฟดับ' },
    { term: 'HDMI', def: 'ส่งภาพและเสียงผ่านสายเดียว' },
    { term: 'USB', def: 'เชื่อมต่ออุปกรณ์ภายนอก' }
  ];

  var TYPE_TERMS = [
    { term: 'CPU', th: 'หน่วยประมวลผลกลาง' },
    { term: 'RAM', th: 'หน่วยความจำชั่วคราว' },
    { term: 'ROM', th: 'หน่วยความจำอ่านอย่างเดียว' },
    { term: 'GPU', th: 'หน่วยประมวลผลกราฟิก' },
    { term: 'SSD', th: 'หน่วยเก็บข้อมูลแบบไม่หมุน' },
    { term: 'USB', th: 'พอร์ตเชื่อมต่ออุปกรณ์ภายนอก' },
    { term: 'HTML', th: 'ภาษาที่ใช้สร้างโครงสร้างเว็บ' },
    { term: 'CSS', th: 'ภาษาที่ใช้ตกแต่งหน้าเว็บ' },
    { term: 'URL', th: 'ที่อยู่ของหน้าเว็บ' },
    { term: 'LAN', th: 'เครือข่ายในพื้นที่จำกัด' },
    { term: 'WIFI', th: 'เครือข่ายไร้สายที่ใช้คลื่นวิทยุ' },
    { term: 'BIOS', th: 'โปรแกรมเริ่มต้นระบบของเมนบอร์ด' },
    { term: 'VPN', th: 'อุโมงค์เข้ารหัสสำหรับเชื่อมต่อระยะไกล' },
    { term: 'PDF', th: 'ไฟล์เอกสารที่รูปแบบไม่เปลี่ยน' },
    { term: 'PNG', th: 'ไฟล์ภาพที่รองรับพื้นหลังโปร่งใส' },
    { term: 'ROBOT', th: 'เครื่องจักรที่ทำงานตามคำสั่ง' },
    { term: 'PIXEL', th: 'จุดเล็กที่สุดของภาพดิจิทัล' },
    { term: 'CACHE', th: 'ที่พักข้อมูลเพื่อเรียกใช้เร็วขึ้น' },
    { term: 'SERVER', th: 'เครื่องที่ให้บริการแก่เครื่องอื่น' },
    { term: 'LOGIN', th: 'ขั้นตอนเข้าสู่ระบบ' }
  ];

  var PHISH_MAILS = [
    {
      from: 'ธนาคารไทย (แจ้งเตือนความปลอดภัย)',
      subject: 'บัญชีของคุณถูกระงับชั่วคราว',
      body: 'เรียน ลูกค้า\n\nระบบตรวจพบกิจกรรมผิดปกติในบัญชีของคุณ กรุณายืนยันตัวตนภายใน 24 ชั่วโมง มิฉะนั้นบัญชีจะถูกปิด\n\nยืนยันที่: http://secure-bank-verify.example/login',
      phish: true,
      why: 'มีคำเร่งเวลา ลิงก์ไม่ตรงกับโดเมนธนาคารจริง และขอให้กรอกข้อมูลผ่านลิงก์ภายนอก'
    },
    {
      from: 'ครูสมหญิง วิชาคอมพิวเตอร์',
      subject: 'เอกสารประกอบการเรียนสัปดาห์นี้',
      body: 'นักเรียนสามารถเปิดเอกสารได้ใน Google Classroom ของห้องเรียน และส่งงานภายในวันศุกร์นี้ ไม่ต้องส่งรหัสผ่านให้ใคร',
      phish: false,
      why: 'ใช้ระบบของโรงเรียนตามปกติ ไม่มีลิงก์แปลกและไม่ขอข้อมูลลับ'
    },
    {
      from: 'Kerry Express Thailand',
      subject: 'พัสดุของคุณค้างอยู่ที่ศูนย์กระจายสินค้า',
      body: 'พัสดุหมายเลข KRY-88213 ไม่สามารถจัดส่งได้ กรุณาชำระค่าธรรมเนียม 20 บาทผ่านลิงก์ด้านล่างเพื่อรับพัสดุ\n\nhttp://kerry-fee.example/pay',
      phish: true,
      why: 'เรียกเก็บเงินจำนวนเล็กน้อยเพื่อล่อให้กรอกข้อมูลบัตร และใช้ลิงก์ที่ไม่อยู่ในโดเมนของผู้ให้บริการ'
    },
    {
      from: 'Google',
      subject: 'มีอุปกรณ์ใหม่เข้าสู่บัญชีของคุณ',
      body: 'หากคุณไม่ได้เข้าสู่ระบบด้วยอุปกรณ์นี้ กรุณาเปลี่ยนรหัสผ่านโดยตรงที่ google.com/settings/security',
      phish: false,
      why: 'แนะนำให้เข้าเว็บไซต์หลักด้วยตนเอง ไม่ได้ให้กดลิงก์แปลกหรือส่งรหัสผ่าน'
    },
    {
      from: 'ทีมงาน FreeCoins',
      subject: 'ยินดีด้วย! คุณถูกรางวัล 10,000 บาท',
      body: 'คุณเป็นผู้โชคดีกรอกข้อมูลเพื่อรับรางวัล เพียงกรอกเลขบัตรประชาชนและรหัส OTP ที่ส่งมาทาง SMS\n\nรับรางวัลภายใน 1 ชั่วโมง',
      phish: true,
      why: 'ขอเลขบัตรประชาชนและรหัส OTP เป็นสัญญาณอันตรายชัดเจน ไม่มีหน่วยงานจริงที่ขอ OTP'
    },
    {
      from: 'ฝ่ายวิชาการ โรงเรียนตัวอย่าง',
      subject: 'ผลการเรียนภาคเรียนที่ 1',
      body: 'ไฟล์ผลการเรียนแนบมาในอีเมลนี้ กรุณาดาวน์โหลดและเปิดไฟล์ Grades_final.exe',
      phish: true,
      why: 'ไฟล์ .exe เป็นโปรแกรม ไม่ใช่เอกสารผลการเรียน และอาจเป็นมัลแวร์'
    },
    {
      from: 'Microsoft 365',
      subject: 'เตือนความจำ: ตรวจสอบวิธีเข้าสู่ระบบ',
      body: 'คุณสามารถตรวจสอบอุปกรณ์ที่เข้าสู่ระบบและเปิดการยืนยันสองขั้นตอนได้ในหน้าตั้งค่าความปลอดภัยของบัญชี โดยไม่ต้องส่งรหัสผ่านให้ใคร',
      phish: false,
      why: 'เป็นคำแนะนำทั่วไป ไม่เร่งเวลา ไม่ขอรหัสผ่าน และให้เข้าไปตั้งค่าเอง'
    },
    {
      from: 'ฝ่ายไอที โรงเรียนตัวอย่าง',
      subject: 'อัปเดตซอฟต์แวร์ป้องกันไวรัส',
      body: 'กรุณาอัปเดตผ่านแอปที่ติดตั้งในเครื่องของโรงเรียน หากพบข้อความผิดปกติให้แจ้งฝ่ายไอทีโดยตรง ไม่ต้องส่งรหัสผ่านในอีเมล',
      phish: false,
      why: 'ใช้ช่องทางภายในโรงเรียนและย้ำไม่ให้ส่งรหัสผ่าน จึงเป็นประกาศที่ปลอดภัย'
    }
  ];

  /* -------------------------------------------------------- ตัวควบคุมเกม */
  function MiniGames(options) {
    this.opts = options || {};
    this.host = this.opts.host;
    this.onExit = this.opts.onExit || function () {};
    this.onCoins = this.opts.onCoins || function () {};
    this.toast = this.opts.toast || function () {};
    this.current = null;
    this.meta = null;
    this.score = 0;
    this.timeLeft = 0;
    this.finished = false;
    this._timer = null;
    this._raf = null;
    this._cleanups = [];
    this._answered = false;
    this._entities = [];
    this._particles = [];
    this._kills = 0;
    this._streak = 0;
    this._last = 0;
    this._spawnAt = 0;
    this._flash = 0;
    this._canvas = null;
    this._ctx = null;
    this._vp = { w: 1, h: 1, dpr: 1 };
    this._timeout = null;

    var self = this;
    this._boundClick = function (event) {
      var target = event.target.closest ? event.target.closest('[data-mg]') : null;
      if (!target || !self.host.contains(target)) return;
      var action = target.getAttribute('data-mg');
      self._action(action, target, event);
    };
    this.host.addEventListener('click', this._boundClick);
  }

  MiniGames.prototype._clean = function () {
    if (this._timer) { global.clearInterval(this._timer); this._timer = null; }
    if (this._timeout) { global.clearTimeout(this._timeout); this._timeout = null; }
    if (this._raf) { global.cancelAnimationFrame(this._raf); this._raf = null; }
    this._cleanups.forEach(function (fn) { try { fn(); } catch (e) { /* ไม่เป็นไร */ } });
    this._cleanups = [];
  };

  MiniGames.prototype.close = function () {
    this._clean();
    this.current = null;
    this.meta = null;
    this._entities = [];
    this._particles = [];
    this._canvas = null;
    this._ctx = null;
    this.host.innerHTML = '';
  };

  MiniGames.prototype.open = function (id) {
    var meta = GAMES.filter(function (g) { return g.id === id; })[0];
    if (!meta) return;
    this._clean();
    this.current = meta.id;
    this.meta = meta;
    this.score = 0;
    this.timeLeft = meta.time;
    this.finished = false;
    this._answered = false;
    this._streak = 0;
    this._actions = null;
    this._entities = [];
    this._particles = [];
    this._kills = 0;
    this._renderIntro();
    if (this.opts.onTitle) this.opts.onTitle(meta.name);
  };

  MiniGames.prototype._renderIntro = function () {
    var meta = this.meta;
    var rules = meta.rules.map(function (rule) {
      return '<li>' + icon('i-check') + '<span>' + rule + '</span></li>';
    }).join('');
    this.host.innerHTML =
      '<div class="mg-intro">' +
        '<span class="mg-icon">' + icon(meta.icon) + '</span>' +
        '<h3>' + meta.name + '</h3>' +
        '<p>' + meta.desc + '</p>' +
        '<ul class="mg-rules">' + rules + '</ul>' +
        '<button class="btn btn-primary btn-lg" type="button" data-mg="start">' +
          icon('i-play') + ' เริ่มเล่น (' + meta.time + ' วินาที)</button>' +
      '</div>';
  };

  MiniGames.prototype._action = function (action, button) {
    if (action === 'start' || action === 'replay') {
      CA.Audio.sfx('click');
      this._start();
      return;
    }
    if (action === 'back') {
      CA.Audio.sfx('click');
      this.onExit();
      return;
    }
    var handler = this._actions && this._actions[action];
    if (handler) handler.call(this, button);
  };

  MiniGames.prototype._start = function () {
    this._clean();
    this.score = 0;
    this.finished = false;
    this._answered = false;
    this._streak = 0;
    this.timeLeft = this.meta.time;
    this._entities = [];
    this._particles = [];
    this._kills = 0;
    if (this.current === 'match') this._startMatch();
    else if (this.current === 'type') this._startType();
    else if (this.current === 'phish') this._startPhish();
    else if (this.current === 'virus') this._startVirus();
    this._startTimer();
    CA.Audio.sfx('open');
  };

  MiniGames.prototype._chrome = function (body) {
    return '<div class="mg-bar">' +
        '<span class="pill">' + icon(this.meta.icon) + ' ' + this.meta.name + '</span>' +
        '<span class="mg-score">' + icon('i-star') + ' <b data-mg-score>0</b></span>' +
        '<span class="mg-timer">' + icon('i-clock') + ' <b data-mg-timer>' + this.meta.time + '</b> วินาที</span>' +
      '</div>' + body;
  };

  MiniGames.prototype._setScore = function (value) {
    this.score = Math.max(0, value);
    var el = this.host.querySelector('[data-mg-score]');
    if (el) el.textContent = this.score;
  };

  MiniGames.prototype._addScore = function (points) {
    this._setScore(this.score + points);
    var el = this.host.querySelector('[data-mg-score]');
    if (el) {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    }
  };

  MiniGames.prototype._startTimer = function () {
    var self = this;
    this._timer = global.setInterval(function () {
      if (self.finished) return;
      self.timeLeft = Math.max(0, self.timeLeft - 0.25);
      var el = self.host.querySelector('[data-mg-timer]');
      if (el) el.textContent = Math.ceil(self.timeLeft);
      if (self.timeLeft <= 0) {
        self._timeUp();
      }
    }, 250);
  };

  MiniGames.prototype._timeUp = function () {
    if (this.finished) return;
    if (this.current === 'match') {
      this._finish('หมดเวลา!');
    } else if (this.current === 'type') {
      this._finish('หมดเวลา!');
    } else if (this.current === 'phish') {
      this._finish('หมดเวลา!');
    } else if (this.current === 'virus') {
      this._finish('หมดเวลา!');
    }
  };

  MiniGames.prototype._finish = function (title, detail) {
    if (this.finished) return;
    this.finished = true;
    this._clean();
    var store = CA.Store.data;
    var rec = store.minigames[this.current] || { best: 0, plays: 0 };
    rec.plays = (rec.plays || 0) + 1;
    rec.best = Math.max(rec.best || 0, this.score);
    store.minigames[this.current] = rec;
    var coins = this.score > 0 ? Math.max(1, Math.min(15, Math.round(this.score / 12))) : 0;
    if (coins) {
      store.stats.coins = (store.stats.coins || 0) + coins;
    }
    CA.Store.save();
    this.onCoins(store.stats.coins);
    if (coins) CA.Audio.sfx('coin');

    var statRows =
      '<div><dt>คะแนน</dt><dd>' + U.formatNumber(this.score) + '</dd></div>' +
      '<div><dt>สถิติสูงสุด</dt><dd>' + U.formatNumber(rec.best) + '</dd></div>' +
      '<div><dt>เหรียญที่ได้</dt><dd>+' + coins + '</dd></div>';

    var detailText = detail || ('เล่นครั้งที่ ' + rec.plays + ' ของเกมนี้');
    var canReplay = true;

    this.host.innerHTML =
      '<div class="mg-intro">' +
        '<span class="mg-icon">' + icon('i-trophy') + '</span>' +
        '<h3>' + title + '</h3>' +
        '<p>' + detailText + '</p>' +
        '<dl class="result-stats">' + statRows + '</dl>' +
        '<div class="mg-actions">' +
          (canReplay ? '<button class="btn btn-primary" type="button" data-mg="replay">' + icon('i-refresh') + ' เล่นอีกครั้ง</button>' : '') +
          '<button class="btn btn-soft" type="button" data-mg="back">' + icon('i-arrow-left') + ' กลับมินิเกม</button>' +
        '</div>' +
      '</div>';
  };

  /* ------------------------------------------------------ 1) จับคู่ */
  MiniGames.prototype._startMatch = function () {
    var self = this;
    var pairs = U.shuffle(MATCH_PAIRS).slice(0, 8);
    this._matchPairs = pairs;
    this._matched = 0;
    this._selected = null;
    this._lock = false;

    var left = pairs.map(function (pair, index) {
      return '<button class="match-item" type="button" data-mg="match" data-side="left" data-key="' + index + '">' +
        '<span class="dot"></span><span>' + pair.term + '</span></button>';
    });
    var right = U.shuffle(pairs.map(function (pair, index) {
      return { key: index, def: pair.def };
    })).map(function (item) {
      return '<button class="match-item" type="button" data-mg="match" data-side="right" data-key="' + item.key + '">' +
        '<span class="dot"></span><span>' + item.def + '</span></button>';
    });

    this.host.innerHTML = this._chrome(
      '<div class="match-board">' +
        '<div class="match-col"><div class="match-col-title">อุปกรณ์</div>' + left.join('') + '</div>' +
        '<div class="match-col"><div class="match-col-title">หน้าที่</div>' + right.join('') + '</div>' +
      '</div>' +
      '<p class="hint" style="margin-top:12px">เลือกอุปกรณ์หนึ่งรายการ แล้วเลือกหน้าที่ที่ตรงกัน</p>'
    );

    this._actions = {
      match: function (button) {
        if (self._lock || button.classList.contains('is-matched')) return;
        var side = button.getAttribute('data-side');
        var key = button.getAttribute('data-key');
        CA.Audio.sfx('click');

        if (!self._selected) {
          self._selected = { side: side, key: key, el: button };
          button.classList.add('is-selected');
          return;
        }

        if (self._selected.el === button) {
          button.classList.remove('is-selected');
          self._selected = null;
          return;
        }

        if (self._selected.side === side) {
          self._selected.el.classList.remove('is-selected');
          self._selected = { side: side, key: key, el: button };
          button.classList.add('is-selected');
          return;
        }

        var first = self._selected;
        if (first.key === key) {
          first.el.classList.remove('is-selected');
          first.el.classList.add('is-matched');
          button.classList.add('is-matched');
          first.el.disabled = true;
          button.disabled = true;
          self._selected = null;
          self._matched += 1;
          self._addScore(10);
          self._streak += 1;
          CA.Audio.sfx('correct');
          if (self._matched === self._matchPairs.length) {
            var bonus = Math.round(self.timeLeft / 3);
            self._setScore(self.score + bonus);
            self._timeout = global.setTimeout(function () {
              self._finish('จับคู่ครบทุกคู่!', 'โบนัสเวลา +' + bonus + ' คะแนน');
            }, 650);
          }
          return;
        }

        // ผิด
        self._lock = true;
        first.el.classList.remove('is-selected');
        first.el.classList.add('is-wrong');
        button.classList.add('is-wrong');
        self._setScore(self.score - 3);
        CA.Audio.sfx('wrong');
        self._streak = 0;
        self._timeout = global.setTimeout(function () {
          first.el.classList.remove('is-wrong');
          button.classList.remove('is-wrong');
          self._selected = null;
          self._lock = false;
        }, 460);
      }
    };
  };

  /* ------------------------------------------------------ 2) พิมพ์คำ */
  MiniGames.prototype._startType = function () {
    var self = this;
    this._terms = U.shuffle(TYPE_TERMS);
    this._termIndex = -1;
    this._typeScore = 0;
    this._correctCount = 0;
    this._busy = false;

    this.host.innerHTML = this._chrome(
      '<div class="type-stage">' +
        '<div class="type-prompt-label">พิมพ์คำศัพท์ภาษาอังกฤษ</div>' +
        '<div class="type-meaning" data-mg-meaning>พร้อมแล้ว</div>' +
        '<div class="type-hintline" data-mg-hint>กด Enter เพื่อเริ่ม</div>' +
        '<div class="type-slots" data-mg-slots></div>' +
        '<input class="type-input" type="text" data-mg-input maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="พิมพ์คำตอบ">' +
        '<div class="type-feedback" data-mg-feedback></div>' +
        '<div class="type-actions"><button class="btn btn-primary" type="button" data-mg="type-submit">ตรวจคำตอบ</button></div>' +
      '</div>'
    );

    var input = this.host.querySelector('[data-mg-input]');
    var feedback = this.host.querySelector('[data-mg-feedback]');
    var slots = this.host.querySelector('[data-mg-slots]');

    function renderSlots(value) {
      var letters = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      var target = self._currentTerm ? self._currentTerm.term.length : 0;
      var count = Math.max(target, letters.length, 1);
      var html = '';
      for (var i = 0; i < count; i++) {
        var ch = letters.charAt(i);
        html += '<span class="type-slot' + (ch ? ' filled' : '') + '">' + (ch || '') + '</span>';
      }
      slots.innerHTML = html;
    }

    function nextTerm() {
      self._termIndex += 1;
      if (self._termIndex >= self._terms.length) {
        self._terms = U.shuffle(TYPE_TERMS);
        self._termIndex = 0;
      }
      self._currentTerm = self._terms[self._termIndex];
      self.host.querySelector('[data-mg-meaning]').textContent = self._currentTerm.th;
      self.host.querySelector('[data-mg-hint]').textContent =
        'คำตอบมี ' + self._currentTerm.term.length + ' ตัวอักษร · ขึ้นต้นด้วย ' + self._currentTerm.term.charAt(0);
      input.value = '';
      renderSlots('');
      self._busy = false;
      input.focus({ preventScroll: true });
    }

    function submit() {
      if (self.finished || self._busy) return;
      var value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!value) return;
      self._busy = true;
      var correct = value === self._currentTerm.term;
      if (correct) {
        self._correctCount += 1;
        self._addScore(12);
        CA.Audio.sfx('correct');
        feedback.className = 'type-feedback ok';
        feedback.textContent = 'ถูกต้อง! ' + self._currentTerm.term + ' = ' + self._currentTerm.th;
        self._timeout = global.setTimeout(nextTerm, 620);
      } else {
        CA.Audio.sfx('wrong');
        feedback.className = 'type-feedback no';
        feedback.textContent = 'ยังไม่ถูก คำตอบคือ ' + self._currentTerm.term;
        self._setScore(self.score);
        self._timeout = global.setTimeout(nextTerm, 1400);
      }
    }

    this._actions = { 'type-submit': submit };

    var onInput = function () {
      renderSlots(input.value);
      feedback.textContent = '';
      feedback.className = 'type-feedback';
    };
    var onKey = function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        submit();
      }
    };
    input.addEventListener('input', onInput);
    input.addEventListener('keydown', onKey);
    this._cleanups.push(function () {
      input.removeEventListener('input', onInput);
      input.removeEventListener('keydown', onKey);
    });

    nextTerm();
    input.focus({ preventScroll: true });
  };

  /* ------------------------------------------------------ 3) ฟิชชิ่ง */
  MiniGames.prototype._startPhish = function () {
    var self = this;
    this._mails = U.shuffle(PHISH_MAILS).slice(0, 6);
    this._mailIndex = 0;
    this._phishScore = 0;
    this._phishCorrect = 0;
    this._mailAnswered = false;

    this.host.innerHTML = this._chrome('<div data-mg-phish></div>');
    this._renderMail();

    this._actions = {
      'phish-yes': function () { self._answerMail(true); },
      'phish-no': function () { self._answerMail(false); },
      'phish-next': function () {
        if (!self._mailAnswered) return;
        self._mailIndex += 1;
        self._mailAnswered = false;
        if (self._mailIndex >= self._mails.length) {
          self._finish('ตรวจอีเมลครบทุกฉบับ!', 'ตอบถูก ' + self._phishCorrect + ' จาก ' + self._mails.length + ' ฉบับ');
        } else {
          self._renderMail();
        }
      }
    };
  };

  MiniGames.prototype._renderMail = function () {
    var mail = this._mails[this._mailIndex];
    var holder = this.host.querySelector('[data-mg-phish]');
    holder.innerHTML =
      '<div class="phish-wrap">' +
        '<div class="phish-wrap-head" style="display:flex;justify-content:space-between;gap:8px;font-size:.76rem;color:var(--text-3)">' +
          '<span>อีเมลที่ ' + (this._mailIndex + 1) + ' จาก ' + this._mails.length + '</span>' +
          '<span>อ่านผู้ส่งและเนื้อหาให้ดี</span>' +
        '</div>' +
        '<div class="phish-mail">' +
          '<div class="phish-head">' +
            '<span class="from">จาก: ' + U.escapeHtml(mail.from) + '</span>' +
            '<span class="subj">เรื่อง: ' + U.escapeHtml(mail.subject) + '</span>' +
          '</div>' +
          '<div class="phish-body">' + U.escapeHtml(mail.body) + '</div>' +
        '</div>' +
        '<div class="phish-actions" data-mg-phish-actions>' +
          '<button class="btn btn-soft" type="button" data-mg="phish-no">' + icon('i-check') + ' ปลอดภัย</button>' +
          '<button class="btn btn-danger" type="button" data-mg="phish-yes">' + icon('i-shield') + ' เป็นฟิชชิ่ง</button>' +
        '</div>' +
        '<div data-mg-phish-result></div>' +
      '</div>';
    this._mailAnswered = false;
  };

  MiniGames.prototype._answerMail = function (sayPhish) {
    if (this._mailAnswered || this.finished) return;
    this._mailAnswered = true;
    var mail = this._mails[this._mailIndex];
    var correct = sayPhish === mail.phish;
    if (correct) {
      this._phishCorrect += 1;
      this._addScore(12);
      CA.Audio.sfx('correct');
    } else {
      CA.Audio.sfx('wrong');
    }
    var actions = this.host.querySelector('[data-mg-phish-actions]');
    if (actions) actions.style.display = 'none';
    var result = this.host.querySelector('[data-mg-phish-result]');
    result.innerHTML =
      '<div class="phish-result ' + (correct ? 'ok' : 'no') + '">' +
        '<b>' + (correct ? 'ตัดสินถูกต้อง! ' : 'ยังไม่ถูก — ') + '</b>' +
        (mail.phish ? 'อีเมลนี้เป็นฟิชชิ่ง · ' : 'อีเมลนี้ปลอดภัย · ') +
        U.escapeHtml(mail.why) +
      '</div>' +
      '<div class="mg-actions">' +
        '<button class="btn btn-primary" type="button" data-mg="phish-next">' +
          (this._mailIndex + 1 >= this._mails.length ? 'ดูสรุปผล' : 'อีเมลถัดไป') + icon('i-arrow-right') +
        '</button>' +
      '</div>';
  };

  /* ------------------------------------------------------ 4) ไวรัส */
  MiniGames.prototype._startVirus = function () {
    var self = this;
    this._kills = 0;
    this._flash = 0;
    this._particles = [];
    this._entities = [];
    this._spawnAt = 0;
    this._last = 0;
    this._virusHits = 0;

    this.host.innerHTML = this._chrome(
      '<div class="virus-stage">' +
        '<canvas class="virus-canvas" data-mg-canvas aria-label="พื้นที่กำจัดไวรัส แตะไวรัสเพื่อทำลาย"></canvas>' +
        '<div class="virus-overlay">' +
          '<span>แตะไวรัสสีแดง · เลี่ยงไฟล์สีเขียว</span>' +
          '<span>กำจัดแล้ว <b data-mg-kills>0</b> ตัว</span>' +
        '</div>' +
      '</div>'
    );

    this._canvas = this.host.querySelector('[data-mg-canvas]');
    this._ctx = this._canvas.getContext('2d');
    this._resizeVirus();
    this._spawnAt = 0;

    var onResize = function () { self._resizeVirus(); };
    global.addEventListener('resize', onResize);
    this._cleanups.push(function () { global.removeEventListener('resize', onResize); });

    var onPointer = function (event) {
      if (self.finished) return;
      var rect = self._canvas.getBoundingClientRect();
      var x = event.clientX - rect.left;
      var y = event.clientY - rect.top;
      self._hitVirus(x, y);
      event.preventDefault();
    };
    this._canvas.addEventListener('pointerdown', onPointer);
    this._cleanups.push(function () {
      self._canvas.removeEventListener('pointerdown', onPointer);
    });

    var spawn = function () {
      var safe = self.timeLeft < 36 && Math.random() < 0.22;
      var radius = safe ? 19 : 18 + Math.random() * 9;
      self._entities.push({
        x: 40 + Math.random() * Math.max(40, self._vp.w - 80),
        y: -40,
        vx: (Math.random() - 0.5) * 34,
        vy: 26 + Math.random() * 40,
        r: radius,
        safe: safe,
        phase: Math.random() * Math.PI * 2,
        wobble: 0.6 + Math.random() * 1.2,
        age: 0
      });
    };

    this._spawnVirus = spawn;
    this._last = performance.now();
    var loop = function (now) {
      if (self.finished) return;
      var dt = Math.min(0.05, (now - self._last) / 1000);
      self._last = now;
      self._updateVirus(dt);
      self._drawVirus(now);
      if (!self.finished) self._raf = global.requestAnimationFrame(loop);
    };
    this._raf = global.requestAnimationFrame(loop);
  };

  MiniGames.prototype._resizeVirus = function () {
    if (!this._canvas) return;
    var rect = this._canvas.getBoundingClientRect();
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    this._vp = {
      w: Math.max(1, rect.width),
      h: Math.max(1, rect.height),
      dpr: dpr
    };
    this._canvas.width = Math.round(this._vp.w * dpr);
    this._canvas.height = Math.round(this._vp.h * dpr);
  };

  MiniGames.prototype._updateVirus = function (dt) {
    if (!this._spawnAt) this._spawnAt = 0.2;
    this._spawnAt -= dt;
    if (this._spawnAt <= 0) {
      this._spawnVirus();
      this._spawnAt = 0.42 + Math.random() * 0.4;
    }

    var floor = this._vp.h - 54;
    for (var i = this._entities.length - 1; i >= 0; i--) {
      var e = this._entities[i];
      e.age += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x += Math.sin(e.age * e.wobble * 4 + e.phase) * 12 * dt;
      if (e.x < e.r) { e.x = e.r; e.vx = Math.abs(e.vx); }
      if (e.x > this._vp.w - e.r) { e.x = this._vp.w - e.r; e.vx = -Math.abs(e.vx); }
      if (e.y > floor + 20) {
        this._entities.splice(i, 1);
        if (!e.safe) {
          this.timeLeft = Math.max(0, this.timeLeft - 3);
          this._flash = 0.5;
          CA.Audio.sfx('miss');
          var timerEl = this.host.querySelector('[data-mg-timer]');
          if (timerEl) timerEl.textContent = Math.ceil(this.timeLeft);
          if (this.timeLeft <= 0) this._timeUp();
        }
      }
    }

    if (this._flash > 0) this._flash = Math.max(0, this._flash - dt * 2);

    for (var p = this._particles.length - 1; p >= 0; p--) {
      var particle = this._particles[p];
      particle.life -= dt;
      if (particle.life <= 0) { this._particles.splice(p, 1); continue; }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 180 * dt;
    }
  };

  MiniGames.prototype._hitVirus = function (x, y) {
    var best = -1;
    var bestDist = Infinity;
    for (var i = this._entities.length - 1; i >= 0; i--) {
      var e = this._entities[i];
      var dist = Math.hypot(e.x - x, e.y - y);
      if (dist < e.r + 8 && dist < bestDist) {
        best = i;
        bestDist = dist;
      }
    }
    if (best < 0) return;
    var entity = this._entities[best];
    this._entities.splice(best, 1);
    this._burst(entity.x, entity.y, entity.safe ? '#34d399' : '#fb7185');

    if (entity.safe) {
      this._setScore(this.score - 5);
      this._flash = 0.45;
      CA.Audio.sfx('wrong');
      return;
    }

    this._kills += 1;
    this._addScore(10);
    CA.Audio.sfx('correct');
    var killsEl = this.host.querySelector('[data-mg-kills]');
    if (killsEl) killsEl.textContent = this._kills;
  };

  MiniGames.prototype._burst = function (x, y, color) {
    for (var i = 0; i < 16; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 40 + Math.random() * 150;
      this._particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.45,
        color: color,
        size: 1.5 + Math.random() * 2.5
      });
    }
  };

  MiniGames.prototype._drawVirus = function (now) {
    var ctx = this._ctx;
    if (!ctx) return;
    var vp = this._vp;
    var t = now / 1000;

    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
    ctx.clearRect(0, 0, vp.w, vp.h);

    // พื้นหลัง
    var bg = ctx.createLinearGradient(0, 0, 0, vp.h);
    bg.addColorStop(0, '#071a2b');
    bg.addColorStop(1, '#04101c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, vp.w, vp.h);

    ctx.strokeStyle = 'rgba(125,211,252,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = 0; gx <= vp.w; gx += 42) {
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, vp.h);
    }
    for (var gy = 0; gy <= vp.h; gy += 42) {
      ctx.moveTo(0, gy);
      ctx.lineTo(vp.w, gy);
    }
    ctx.stroke();

    // เส้นสแกน
    var scanY = (t * 90) % (vp.h + 120) - 60;
    var scan = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
    scan.addColorStop(0, 'rgba(125,211,252,0)');
    scan.addColorStop(0.5, 'rgba(125,211,252,0.07)');
    scan.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = scan;
    ctx.fillRect(0, scanY - 40, vp.w, 80);

    // ระวัง: เส้นเตือนด้านล่าง
    ctx.strokeStyle = 'rgba(251,113,133,0.28)';
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(0, vp.h - 46);
    ctx.lineTo(vp.w, vp.h - 46);
    ctx.stroke();
    ctx.setLineDash([]);

    // อนุภาค
    for (var p = 0; p < this._particles.length; p++) {
      var part = this._particles[p];
      ctx.globalAlpha = Math.min(1, part.life * 2.2);
      ctx.fillStyle = part.color;
      ctx.beginPath();
      ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ไวรัส
    for (var i = 0; i < this._entities.length; i++) {
      this._drawVirusEntity(ctx, this._entities[i], t);
    }

    // แฟลชเมื่อพลาด
    if (this._flash > 0) {
      ctx.fillStyle = 'rgba(251,113,133,' + (this._flash * 0.32).toFixed(3) + ')';
      ctx.fillRect(0, 0, vp.w, vp.h);
    }

    // ข้อความเมื่อยังไม่มีไวรัส
    if (!this._entities.length && this.timeLeft > 1) {
      ctx.fillStyle = 'rgba(238,243,255,0.55)';
      ctx.font = '600 15px "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('เตรียมตัว... ไวรัสกำลังมา', vp.w / 2, vp.h / 2);
    }
  };

  MiniGames.prototype._drawVirusEntity = function (ctx, entity, t) {
    if (entity.safe) {
      ctx.save();
      ctx.translate(entity.x, entity.y);
      ctx.shadowColor = 'rgba(52,211,153,0.7)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = 'rgba(52,211,153,0.16)';
      ctx.strokeStyle = 'rgba(52,211,153,0.9)';
      ctx.lineWidth = 2;
      var s = entity.r * 1.5;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-s / 2, -s / 2, s, s, 7) : ctx.rect(-s / 2, -s / 2, s, s);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(52,211,153,0.95)';
      ctx.font = '700 13px "Space Grotesk", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('DOC', 0, 0);
      ctx.restore();
      return;
    }

    var palette = ['#fb7185', '#a78bfa', '#fbbf24'];
    var color = palette[Math.floor(entity.phase * 3) % 3];
    var bob = Math.sin(t * 2.4 + entity.phase) * 2;
    ctx.save();
    ctx.translate(entity.x, entity.y + bob);
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;

    // หนาม
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var angle = (Math.PI * 2 * i) / 8 + Math.sin(t * 1.4 + entity.phase) * 0.12;
      var inner = entity.r;
      var outer = entity.r + 7;
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(6,12,22,0.96)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, entity.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // ตา
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-entity.r * 0.32, -entity.r * 0.14, entity.r * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(entity.r * 0.32, -entity.r * 0.14, entity.r * 0.13, 0, Math.PI * 2);
    ctx.fill();

    // ปาก
    ctx.strokeStyle = 'rgba(251,113,133,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, entity.r * 0.3, entity.r * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  };

  /* ------------------------------------------------------------ export */
  MiniGames.GAMES = GAMES;
  CA.MiniGames = MiniGames;
  CA.MINIGAMES = GAMES;
})(window);
