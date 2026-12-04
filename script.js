/* ============================================================================
 * Computer Adventure — script.js
 * ----------------------------------------------------------------------------
 * จุดเริ่มต้นของแอป ทำหน้าที่เชื่อมทุกส่วนเข้าด้วยกัน
 *   • โหลดค่าที่บันทึกไว้และใช้ธีม/เสียง/ความยาก
 *   • สลับหน้าจอ (บ้าน แผนที่ เล่น ผลลัพธ์ แบดจ์ มินิเกม ใบประกาศ ตั้งค่า)
 *   • รับเหตุการณ์จาก Game แล้ววาด HUD และหน้าต่างคำถาม
 *   • ตั้งค่า ดาวน์โหลดใบประกาศ แชร์คะแนน และ API สำหรับทดสอบ
 * ========================================================================== */
(function (global) {
  'use strict';

  var CA = global.CA;
  var U = CA.util;
  var Store = CA.Store;
  var Audio = CA.Audio;
  var $ = CA.$;
  var $$ = CA.$$;
  var icon = CA.icon;

  var state = {
    screen: 'home',
    game: null,
    mini: null,
    preview: null,
    cert: null,
    quizOpen: false,
    quizAnswered: false,
    currentQuestion: null,
    lastResult: null,
    confirmResolve: null,
    confirmTrigger: null,
    hintTimer: null,
    lastLives: '',
    lastQuest: '',
    lastCombo: null
  };

  /* ------------------------------------------------------------- ตัวช่วย */
  function setText(id, value) {
    var el = document.getElementById(id);
    if (!el) return;
    var text = String(value);
    if (el.textContent !== text) el.textContent = text;
  }

  function screenEl(name) {
    return document.querySelector('[data-screen="' + name + '"]');
  }

  function countCleared() {
    var levels = Store.data.progress.levels || {};
    return CA.LEVELS.filter(function (level) {
      return levels[level.id] && levels[level.id].cleared;
    }).length;
  }

  function nextLevelId() {
    var unlocked = U.clamp(Store.data.progress.unlocked || 1, 1, 20);
    if (unlocked < 20) return unlocked;
    var levels = Store.data.progress.levels || {};
    for (var i = 1; i <= 20; i++) {
      if (!levels[i] || !levels[i].cleared) return i;
    }
    return 20;
  }

  function resolvedTheme() {
    var setting = (Store.data.settings && Store.data.settings.theme) || 'system';
    if (setting === 'system') {
      return global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    return setting === 'light' ? 'light' : 'dark';
  }

  function syncWorldTheme() {
    if (!state.game || !state.game.session) return;
    state.game.world.setTheme(state.game.session.level.theme, resolvedTheme());
  }

  function applyTheme() {
    var mode = resolvedTheme();
    document.documentElement.setAttribute('data-theme', mode);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'light' ? '#f2f5fc' : '#060a14');
    if (state.preview) state.preview.setTheme('lab', mode);
    syncWorldTheme();
  }

  function applySettings() {
    var s = Store.data.settings;
    document.documentElement.setAttribute('data-accent', s.accent || 'aurora');
    document.documentElement.setAttribute('data-motion', s.reducedMotion ? 'reduced' : 'full');
    applyTheme();
    Audio.setSfx(s.sfx !== false);
    Audio.setMusic(s.music !== false);
  }

  function syncSettingsUI() {
    var s = Store.data.settings;
    $$('.segmented[data-setting], .swatches[data-setting]').forEach(function (group) {
      var key = group.getAttribute('data-setting');
      $$('button[data-value]', group).forEach(function (button) {
        var active = button.getAttribute('data-value') === String(s[key]);
        button.setAttribute('aria-checked', active ? 'true' : 'false');
      });
    });
    $$('input[type="checkbox"][data-setting]').forEach(function (input) {
      var key = input.getAttribute('data-setting');
      input.checked = !!s[key];
    });
    var name = Store.data.studentName || '';
    var studentName = $('#student-name');
    var certName = $('#cert-name');
    if (studentName && studentName.value !== name) studentName.value = name;
    if (certName && certName.value !== name) certName.value = name;
  }

  /* ------------------------------------------------------------- Toast */
  function toast(message, type, iconName) {
    var stack = $('#toasts');
    if (!stack) return;
    while (stack.children.length >= 3) stack.removeChild(stack.firstChild);
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' is-' + type : '');
    el.innerHTML = icon(iconName || 'i-sparkles') + '<span></span>';
    el.querySelector('span').textContent = message;
    stack.appendChild(el);
    global.setTimeout(function () {
      el.classList.add('is-out');
      global.setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 320);
    }, 2600);
  }

  /* ------------------------------------------------------------- หน้าจอ */
  function startPreview() {
    var canvas = $('#hero-canvas');
    if (!canvas) return;
    if (!state.preview) state.preview = new CA.Preview(canvas, 'lab');
    state.preview.setTheme('lab', resolvedTheme());
    state.preview._resize();
    state.preview.start();
  }

  function stopPreview() {
    if (state.preview) state.preview.stop();
  }

  function showScreen(name) {
    var target = screenEl(name);
    if (!target) return;
    if (name !== 'play' && state.game && state.game.session && state.game.mode !== 'ended') {
      state.game.quit();
      hideQuiz();
      hidePause();
    }
    $$('.screen').forEach(function (screen) {
      screen.hidden = screen !== target;
    });
    target.scrollTop = 0;
    state.screen = name;

    if (name === 'home') {
      refreshStats();
      updateContinueLabel();
      startPreview();
    } else {
      stopPreview();
    }
    if (name === 'levels') renderLevels();
    if (name === 'badges') renderBadges();
    if (name === 'minigames') renderMinigames();
    if (name === 'certificate') renderCertificate();
    if (name === 'settings') syncSettingsUI();

    var heading = target.querySelector('h1, h2');
    if (heading && name !== 'play' && name !== 'result') {
      heading.setAttribute('tabindex', '-1');
      global.requestAnimationFrame(function () {
        heading.focus({ preventScroll: true });
      });
    }
  }

  /* ------------------------------------------------------------- สถิติ */
  function refreshStats() {
    var cleared = countCleared();
    var stats = Store.data.stats;
    var badgeCount = Object.keys(Store.data.badges || {}).length;
    var values = {
      levels: cleared,
      score: stats.score || 0,
      coins: stats.coins || 0,
      badges: badgeCount
    };
    $$('[data-stat]').forEach(function (el) {
      var key = el.getAttribute('data-stat');
      if (key in values) el.textContent = U.formatNumber(Math.round(values[key]));
    });
  }

  function updateContinueLabel() {
    var label = document.querySelector('[data-label="continue"]');
    if (!label) return;
    label.textContent = countCleared() === 0 ? 'เริ่มผจญภัย' : 'เล่นต่อ ด่าน ' + nextLevelId();
  }

  /* ----------------------------------------------------- แผนที่ด่าน */
  function starIcons(count) {
    var html = '';
    for (var i = 0; i < 3; i++) {
      html += icon('i-star', i < count ? 'on' : '');
    }
    return html;
  }

  function renderLevels() {
    var grid = $('#level-grid');
    if (!grid) return;
    var unlocked = U.clamp(Store.data.progress.unlocked || 1, 1, 20);
    var levels = Store.data.progress.levels || {};

    grid.innerHTML = CA.LEVELS.map(function (level) {
      var topic = CA.TOPICS[level.topic] || { label: level.topic, icon: 'i-book', hue: 200 };
      var record = levels[level.id] || {};
      var locked = level.id > unlocked;
      var classes = 'level-card' + (locked ? ' is-locked' : '') + (record.cleared ? ' is-done' : '');
      var stateIcon = record.cleared ? icon('i-check') : locked ? icon('i-lock') : icon('i-play');
      var stateText = record.cleared ? 'ผ่านแล้ว' : locked ? 'ล็อกอยู่' : 'พร้อมเล่น';
      var best = record.best ? U.formatNumber(record.best) + ' แต้ม' : 'ยังไม่เล่น';
      var label = 'ด่านที่ ' + level.id + ' ' + level.name + ' ' + topic.label + ' ' + stateText;
      return '<button class="' + classes + '" type="button" data-level="' + level.id + '" ' +
          'style="--hue:' + topic.hue + '" aria-label="' + U.escapeHtml(label) + '"' +
          (locked ? ' aria-disabled="true"' : '') + '>' +
          '<span class="level-top">' +
            '<span class="level-no">ด่าน ' + U.pad2(level.id) + '</span>' +
            '<span class="level-state">' + stateIcon + stateText + '</span>' +
          '</span>' +
          '<span class="level-name">' + U.escapeHtml(level.name) + '</span>' +
          '<span class="level-topic">' + icon(topic.icon) + U.escapeHtml(topic.label) + '</span>' +
          '<span class="level-meta">' +
            '<span class="level-stars" aria-label="' + (record.stars || 0) + ' ดาว">' + starIcons(record.stars || 0) + '</span>' +
            '<span class="level-best">' + best + '</span>' +
          '</span>' +
        '</button>';
    }).join('');
  }

  /* ------------------------------------------------------------- แบดจ์ */
  function renderBadges() {
    var grid = $('#badge-grid');
    if (!grid) return;
    var unlocked = Store.data.badges || {};
    var count = Object.keys(unlocked).length;
    var counter = $('#badge-count');
    if (counter) counter.textContent = count + ' / 7';

    grid.innerHTML = CA.BADGES.map(function (badge) {
      var isUnlocked = !!unlocked[badge.id];
      var progress = CA.badgeProgress(badge.id, Store.data);
      var percent = progress.target ? U.clamp(Math.round((progress.value / progress.target) * 100), 0, 100) : 0;
      return '<article class="badge-card ' + (isUnlocked ? 'is-unlocked' : 'is-locked') + '">' +
          '<span class="badge-medal">' + icon(badge.icon) + '</span>' +
          '<div class="badge-body">' +
            '<b>' + U.escapeHtml(badge.th) + '</b>' +
            '<span class="en">' + U.escapeHtml(badge.name) + '</span>' +
            '<p>' + U.escapeHtml(badge.desc) + '</p>' +
            '<div class="badge-progress">' +
              '<div class="badge-bar"><span style="width:' + percent + '%"></span></div>' +
              '<small>' + (isUnlocked ? 'ปลดล็อกแล้ว' : U.formatNumber(progress.value) + ' / ' + U.formatNumber(progress.target)) + '</small>' +
            '</div>' +
          '</div>' +
        '</article>';
    }).join('');
  }

  /* --------------------------------------------------------- มินิเกม */
  function renderMinigames() {
    var grid = $('#mg-grid');
    if (!grid) return;
    var records = Store.data.minigames || {};
    grid.innerHTML = CA.MINIGAMES.map(function (game) {
      var record = records[game.id] || {};
      return '<button class="mg-card" type="button" data-minigame="' + game.id + '">' +
          '<span class="mg-icon">' + icon(game.icon) + '</span>' +
          '<h3>' + U.escapeHtml(game.name) + '</h3>' +
          '<p>' + U.escapeHtml(game.desc) + '</p>' +
          '<span class="mg-meta">' +
            '<span>' + game.time + ' วินาที</span>' +
            '<span class="mg-best">' + (record.best ? 'สูงสุด ' + U.formatNumber(record.best) : 'ยังไม่เล่น') + '</span>' +
          '</span>' +
        '</button>';
    }).join('');
  }

  /* --------------------------------------------------------- ใบประกาศ */
  function certificateData() {
    var stats = Store.data.stats || {};
    var total = (stats.correct || 0) + (stats.wrong || 0);
    return {
      name: Store.data.studentName || '',
      score: stats.score || 0,
      accuracy: total ? Math.round(((stats.correct || 0) / total) * 100) : 0,
      badges: Object.keys(Store.data.badges || {}).length,
      unlocked: countCleared() >= 20,
      date: new Date()
    };
  }

  function certUnlocked() {
    return countCleared() >= 20;
  }

  function renderCertificate() {
    var canvas = $('#cert-canvas');
    if (!canvas) return;
    if (!state.cert) state.cert = new CA.Certificate(canvas);

    var unlocked = certUnlocked();
    var pill = $('#cert-state');
    var desc = $('#cert-desc');
    var download = $('#cert-download');
    var print = $('[data-action="cert-print"]');

    if (pill) pill.textContent = unlocked ? 'ปลดล็อกแล้ว' : 'ยังไม่ปลดล็อก';
    if (desc) {
      desc.textContent = unlocked
        ? 'ผ่านครบ 20 ด่านแล้ว! ใส่ชื่อของคุณแล้วดาวน์โหลดหรือพิมพ์เก็บไว้ได้เลย'
        : 'ผ่านครบทั้ง 20 ด่านเพื่อปลดล็อกใบประกาศฉบับจริง (ตอนนี้แสดงตัวอย่าง)';
    }
    if (download) download.disabled = !unlocked;
    if (print) print.disabled = !unlocked;

    var data = certificateData();
    var paint = function () {
      state.cert.render(data);
    };
    if (global.document && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(paint).catch(paint);
    } else {
      paint();
    }
  }

  /* ----------------------------------------------------------- แชร์ */
  function shareScore(result) {
    var cleared = countCleared();
    var score = result ? result.score : (Store.data.stats.score || 0);
    var text = 'ฉันทำได้ ' + U.formatNumber(score) + ' คะแนน ผ่าน ' + cleared + '/20 ด่าน ในเกม Computer Adventure!';
    if (navigator.share) {
      navigator.share({ title: 'Computer Adventure', text: text }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast('คัดลอกข้อความแล้ว นำไปแชร์ได้เลย', 'good', 'i-share');
      }).catch(function () {
        toast(text);
      });
      return;
    }
    toast(text);
  }

  /* --------------------------------------------------------- กล่องยืนยัน */
  function askConfirm(title, text, yesLabel) {
    return new Promise(function (resolve) {
      var modal = $('#confirm-modal');
      var titleEl = $('#confirm-title');
      var textEl = $('#confirm-text');
      var yes = modal.querySelector('[data-action="confirm-yes"]');
      if (titleEl) titleEl.textContent = title;
      if (textEl) textEl.textContent = text;
      if (yes) yes.textContent = yesLabel || 'ยืนยัน';
      state.confirmResolve = resolve;
      state.confirmTrigger = document.activeElement;
      modal.hidden = false;
      var no = modal.querySelector('[data-action="confirm-no"]');
      if (no) no.focus();
    });
  }

  function resolveConfirm(ok) {
    var modal = $('#confirm-modal');
    if (modal) modal.hidden = true;
    if (!state.confirmResolve) return;
    var resolve = state.confirmResolve;
    var trigger = state.confirmTrigger;
    state.confirmResolve = null;
    state.confirmTrigger = null;
    resolve(!!ok);
    // คืนโฟกัสไปยังปุ่มที่เปิดกล่องยืนยัน ก่อนจะ fallback ไปหน้าต่างที่ยังเปิดอยู่
    var pause = $('#pause-modal');
    if (!ok && pause && !pause.hidden && trigger && pause.contains(trigger) && !trigger.disabled) {
      trigger.focus({ preventScroll: true });
      return;
    }
    restoreModalFocus();
  }

  /* -------------------------------------------------------- เริ่มด่าน */
  function startLevel(id, force) {
    var levelId = U.clamp(Number(id) || 1, 1, 20);
    var unlocked = U.clamp(Store.data.progress.unlocked || 1, 1, 20);
    if (!force && levelId > unlocked) {
      toast('ผ่านด่านก่อนหน้าเพื่อปลดล็อกด่านนี้', 'bad', 'i-lock');
      return false;
    }
    if (state.mini && state.mini.current) state.mini.close();
    hideQuiz();
    hidePause();
    showScreen('play');
    state.game.start(levelId);
    return true;
  }

  function hideQuiz() {
    var modal = $('#quiz-modal');
    if (modal) modal.hidden = true;
    state.quizOpen = false;
    state.quizAnswered = false;
    state.currentQuestion = null;
  }

  function hidePause() {
    var modal = $('#pause-modal');
    if (modal) modal.hidden = true;
  }

  function pauseGame() {
    if (!state.game) return;
    if (state.game.pause()) {
      CA.Audio.sfx('click');
    }
  }

  function resumeGame() {
    if (!state.game) return;
    hidePause();
    state.game.resume();
    restoreModalFocus();
    CA.Audio.sfx('click');
  }

  /* คืนโฟกัสให้หน้าต่างที่ยังเปิดอยู่หลังปิด modal อื่น */
  function restoreModalFocus() {
    var pause = $('#pause-modal');
    if (pause && !pause.hidden) {
      var resume = pause.querySelector('[data-action="resume"]');
      if (resume) resume.focus({ preventScroll: true });
      return;
    }
    var quiz = $('#quiz-modal');
    if (quiz && !quiz.hidden) {
      var target = state.quizAnswered
        ? $('#quiz-next')
        : quiz.querySelector('#quiz-options .option:not(:disabled)');
      if (target) target.focus({ preventScroll: true });
    }
  }

  /* ------------------------------------------------------ Game handlers */
  function handleStart(runtime) {
    setText('hud-level', runtime.id);
    setText('hud-level-name', runtime.name);
    $('#hud-lives').innerHTML = '';
    $('#quest-strip').innerHTML = '';
    state.lastLives = '';
    state.lastQuest = '';
    state.lastCombo = null;
    $('#interact').hidden = true;
    $('#action-btn').hidden = true;
    var hint = $('#stage-hint');
    if (hint) {
      hint.classList.remove('is-hidden');
      if (state.hintTimer) global.clearTimeout(state.hintTimer);
      state.hintTimer = global.setTimeout(function () {
        hint.classList.add('is-hidden');
      }, 8000);
    }
    var joystick = $('#joystick');
    if (joystick) joystick.hidden = !U.isTouch();
    hideQuiz();
    hidePause();
    CA.Audio.duck(false);
  }

  function handleHud(payload) {
    setText('hud-score', U.formatNumber(payload.score));
    setText('hud-coins', U.formatNumber(payload.coins));
    setText('hud-acc', payload.accuracy + '%');

    var comboText = payload.combo > 0 ? '×' + payload.combo : '—';
    if (comboText !== state.lastCombo) {
      state.lastCombo = comboText;
      var comboEl = $('#hud-combo');
      if (comboEl) {
        comboEl.textContent = comboText;
        if (payload.combo > 1) {
          comboEl.classList.remove('bump');
          void comboEl.offsetWidth;
          comboEl.classList.add('bump');
        }
      }
    }

    var livesHtml = '';
    for (var i = 0; i < payload.maxLives; i++) {
      livesHtml += icon('i-heart', i < payload.lives ? '' : 'off');
    }
    if (livesHtml !== state.lastLives) {
      state.lastLives = livesHtml;
      var livesEl = $('#hud-lives');
      if (livesEl) {
        livesEl.innerHTML = livesHtml;
        livesEl.setAttribute('aria-label', 'พลังชีวิต ' + payload.lives + ' จาก ' + payload.maxLives + ' ดวง');
      }
    }

    var questKey = payload.answeredStates.join(',');
    if (questKey !== state.lastQuest) {
      state.lastQuest = questKey;
      var strip = $('#quest-strip');
      if (strip) {
        strip.innerHTML = payload.answeredStates.map(function (value) {
          var cls = value === 'done' ? 'done' : value === 'miss' ? 'miss' : value === 'current' ? 'current' : '';
          return '<span class="qdot ' + cls + '"></span>';
        }).join('');
      }
    }

    setText('hud-time', payload.time);
    var timer = $('#hud-timer');
    var ring = $('#timer-ring');
    if (ring) {
      var ratio = payload.timeMax ? U.clamp(payload.time / payload.timeMax, 0, 1) : 0;
      ring.style.strokeDashoffset = (113.1 * (1 - ratio)).toFixed(2);
    }
    if (timer) timer.classList.toggle('is-low', payload.time <= 10);

    updateHelperState();
  }

  function handlePrompt(prompt) {
    var has = !!prompt;
    var interact = $('#interact');
    var button = $('#action-btn');
    if (interact) interact.hidden = !has;
    if (button) {
      button.hidden = !has;
      button.setAttribute('aria-label', has ? 'เปิดกล่องคำถาม' : 'ไม่มีกล่องใกล้ตัว');
    }
  }

  function handleQuestion(payload) {
    state.quizOpen = true;
    state.quizAnswered = false;
    state.currentQuestion = payload;

    var topic = CA.TOPICS[payload.topic] || { label: payload.topic };
    setText('quiz-topic', topic.label);
    setText('quiz-index', 'ข้อ ' + (payload.index + 1) + ' จาก ' + payload.total);
    setText('quiz-score', '+10');
    setText('quiz-question', payload.question);

    var options = $('#quiz-options');
    options.innerHTML = '';
    payload.choices.forEach(function (choice, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'option';
      button.setAttribute('data-index', String(index));
      if (payload.hidden.indexOf(index) !== -1) {
        button.disabled = true;
        button.setAttribute('data-state', 'dim');
      }
      button.innerHTML =
        '<span class="key">' + (index + 1) + '</span>' +
        '<span class="txt"></span>' +
        '<svg class="ico mark" aria-hidden="true"><use href="#i-check"/></svg>';
      button.querySelector('.txt').textContent = choice.text;
      options.appendChild(button);
    });

    var feedback = $('#quiz-feedback');
    if (feedback) {
      feedback.hidden = true;
      feedback.className = 'quiz-feedback';
    }
    var helpers = $('#quiz-helpers');
    if (helpers) helpers.hidden = false;
    var next = $('#quiz-next');
    if (next) next.innerHTML = 'ข้อถัดไป ' + icon('i-arrow-right');
    setText('fb-title', '');
    setText('fb-why', '');

    var modal = $('#quiz-modal');
    modal.hidden = false;
    updateHelperState();
    if (state.hintTimer) global.clearTimeout(state.hintTimer);
    var hint = $('#stage-hint');
    if (hint) hint.classList.add('is-hidden');

    var card = modal.querySelector('.quiz-card');
    if (card) card.setAttribute('tabindex', '-1');
    global.setTimeout(function () {
      var first = options.querySelector('.option:not(:disabled)');
      if (first) first.focus({ preventScroll: true });
      else if (card) card.focus({ preventScroll: true });
    }, 80);
  }

  function handleAnswer(result) {
    state.quizAnswered = true;
    var question = state.currentQuestion;
    if (!question) return;
    var options = $$('#quiz-options .option');

    options.forEach(function (button, index) {
      button.disabled = true;
      var use = button.querySelector('.mark use');
      if (index === result.answer) {
        button.setAttribute('data-state', 'correct');
        if (use) use.setAttribute('href', '#i-check');
      } else if (index === result.chosen && !result.correct) {
        button.setAttribute('data-state', 'wrong');
        if (use) use.setAttribute('href', '#i-x');
      } else if (index !== result.answer) {
        button.setAttribute('data-state', 'dim');
        if (use) use.setAttribute('href', '#i-x');
      }
    });

    var feedback = $('#quiz-feedback');
    if (feedback) {
      feedback.hidden = false;
      feedback.classList.toggle('is-correct', result.correct);
      feedback.classList.toggle('is-wrong', !result.correct);
      var fbIcon = feedback.querySelector('.fb-icon');
      if (fbIcon) fbIcon.innerHTML = icon(result.correct ? 'i-check' : 'i-x');
    }
    setText('fb-title', result.correct ? 'ถูกต้อง! +' + result.points : 'ยังไม่ถูก');
    var answerText = question.choices[result.answer].text;
    setText('fb-why', (result.correct ? '' : 'คำตอบที่ถูกคือ “' + answerText + '” — ') + result.why);

    var next = $('#quiz-next');
    if (next) {
      if (result.outOfLives) next.innerHTML = 'ดูสรุปผล ' + icon('i-arrow-right');
      else if (result.last) next.innerHTML = 'ดูสรุปผล ' + icon('i-arrow-right');
      else next.innerHTML = 'ข้อถัดไป ' + icon('i-arrow-right');
      next.focus({ preventScroll: true });
    }
    setText('quiz-score', (result.correct ? '+' : '') + result.points);
    updateHelperState();
  }

  function updateHelperState() {
    var fifty = $('[data-action="fifty"]');
    var extra = $('[data-action="extra-time"]');
    var session = state.game && state.game.session;
    var coins = Store.data.stats.coins || 0;
    var active = state.quizOpen && !state.quizAnswered && session;
    if (fifty) fifty.disabled = !active || !!(session && session.fiftyUsed) || coins < 5;
    if (extra) extra.disabled = !active || !!(session && session.timeBoostUsed) || coins < 8;
  }

  function handleEnd(result) {
    hideQuiz();
    hidePause();
    state.lastResult = result;
    refreshStats();
    renderLevels();
    renderBadges();
    updateContinueLabel();

    var grade = result.grade || CA.gradeFor(result.accuracy);
    var gradeLetter = $('#result-grade .grade-letter');
    var gradeLabel = $('#result-grade .grade-label');
    if (gradeLetter) gradeLetter.textContent = grade.letter;
    if (gradeLabel) gradeLabel.textContent = grade.label;

    setText('result-eyebrow', result.success ? 'ผ่านด่านที่ ' + result.level.id : 'จบด่านที่ ' + result.level.id);
    var title;
    if (result.victory) title = 'พิชิตครบ 20 ด่าน!';
    else if (result.success) title = 'ยินดีด้วย!';
    else if (result.reason === 'time') title = 'หมดเวลา';
    else title = 'พลังชีวิตหมด';
    setText('result-title', title);

    var sub;
    if (result.success) {
      sub = 'เกรด ' + grade.letter + ' · ' + grade.label;
      if (result.stars === 3) sub += ' · ตอบถูกทุกข้อ!';
      else if (result.nextLevel) sub += ' · ด่านถัดไปปลดล็อกแล้ว';
      else sub += ' · คุณเรียนจบครบทุกด่านแล้ว';
    } else if (result.reason === 'time') {
      sub = 'เวลาหมดก่อนเปิดกล่องครบ ลองอีกครั้งเพื่อทำคะแนนให้ดีขึ้น';
    } else {
      sub = 'พลังชีวิตหมดแล้ว อ่านคำอธิบายของแต่ละข้อแล้วลองใหม่อีกครั้ง';
    }
    setText('result-sub', sub);

    var stars = $('#result-stars');
    if (stars) {
      stars.innerHTML = starIcons(result.success ? result.stars : 0);
      stars.setAttribute('aria-label', (result.success ? result.stars : 0) + ' ดาวจาก 3 ดาว');
    }

    var statsEl = $('#result-stats');
    if (statsEl) {
      statsEl.innerHTML =
        '<div><dt>คะแนน</dt><dd>' + U.formatNumber(result.score) + '</dd></div>' +
        '<div><dt>ตอบถูก</dt><dd>' + result.correct + '<span class="unit">ข้อ</span></dd></div>' +
        '<div><dt>ตอบผิด</dt><dd>' + result.wrong + '<span class="unit">ข้อ</span></dd></div>' +
        '<div><dt>ความแม่นยำ</dt><dd>' + result.accuracy + '<span class="unit">%</span></dd></div>' +
        '<div><dt>เวลาที่ใช้</dt><dd>' + result.timeUsed + '<span class="unit">วิ</span></dd></div>' +
        '<div><dt>เหรียญ</dt><dd>+' + result.coins + '</dd></div>';
    }

    var badgePop = $('#result-badges');
    if (badgePop) {
      if (result.newBadges && result.newBadges.length) {
        badgePop.hidden = false;
        badgePop.innerHTML = icon('i-trophy') +
          '<div><b>ได้รับแบดจ์ใหม่ ' + result.newBadges.length + ' รางวัล</b>' +
          '<small>' + result.newBadges.map(function (badge) { return U.escapeHtml(badge.th); }).join(' · ') + '</small></div>';
      } else {
        badgePop.hidden = true;
        badgePop.innerHTML = '';
      }
    }

    var actions = [];
    if (result.success && result.nextLevel) {
      actions.push({ key: 'next', cls: 'btn-primary', icon: 'i-arrow-right', label: 'ด่านถัดไป' });
    }
    if (!result.success) {
      actions.push({ key: 'replay', cls: 'btn-primary', icon: 'i-refresh', label: 'ลองอีกครั้ง' });
    } else if (!result.victory) {
      actions.push({ key: 'replay', cls: 'btn-ghost', icon: 'i-refresh', label: 'เล่นซ้ำ' });
    }
    if (result.victory) {
      actions.push({ key: 'cert', cls: 'btn-primary', icon: 'i-trophy', label: 'รับใบประกาศ' });
    }
    actions.push({ key: 'share', cls: 'btn-ghost', icon: 'i-share', label: 'แชร์คะแนน' });
    actions.push({ key: 'map', cls: 'btn-soft', icon: 'i-map', label: 'แผนที่ด่าน' });

    var actionBox = $('#result-actions');
    if (actionBox) {
      actionBox.innerHTML = actions.map(function (action) {
        return '<button class="btn ' + action.cls + '" type="button" data-result="' + action.key + '">' +
          icon(action.icon) + ' ' + action.label + '</button>';
      }).join('');
    }

    showScreen('result');
    var card = $('#result-card');
    if (card) {
      card.setAttribute('tabindex', '-1');
      global.requestAnimationFrame(function () { card.focus({ preventScroll: true }); });
    }
    if (result.victory) {
      toast('คุณพิชิตครบ 20 ด่านแล้ว! รับใบประกาศได้เลย', 'good', 'i-trophy');
    }
  }

  function handleBadge(badge) {
    toast('ได้รับแบดจ์: ' + badge.th, 'good', badge.icon);
  }

  function handlePause(info) {
    var box = $('#pause-stats');
    if (box) {
      box.innerHTML =
        '<div><dt>คะแนน</dt><dd>' + U.formatNumber(info.score) + '</dd></div>' +
        '<div><dt>ตอบถูก</dt><dd>' + info.correct + '</dd></div>' +
        '<div><dt>พลังชีวิต</dt><dd>' + info.lives + '/' + info.maxLives + '</dd></div>';
    }
    var modal = $('#pause-modal');
    if (modal) {
      modal.hidden = false;
      var resume = modal.querySelector('[data-action="resume"]');
      if (resume) resume.focus({ preventScroll: true });
    }
  }

  function handleResume() {
    hidePause();
  }

  function handleQuizClose() {
    hideQuiz();
  }

  /* ----------------------------------------------------------- คำถาม */
  function bindQuiz() {
    var options = $('#quiz-options');
    if (options) {
      options.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('.option') : null;
        if (!button || !state.quizOpen || state.quizAnswered) return;
        if (button.disabled) return;
        var index = Number(button.getAttribute('data-index'));
        if (isNaN(index)) return;
        state.game.answer(index);
      });
    }

    var next = $('#quiz-next');
    if (next) {
      next.addEventListener('click', function () {
        if (!state.quizOpen || !state.quizAnswered) return;
        CA.Audio.sfx('click');
        state.quizAnswered = false;
        state.game.next();
      });
    }

    var resultActions = $('#result-actions');
    if (resultActions) {
      resultActions.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-result]') : null;
        if (!button) return;
        var action = button.getAttribute('data-result');
        var result = state.lastResult;
        CA.Audio.sfx('click');
        if (action === 'next' && result && result.nextLevel) {
          startLevel(result.nextLevel);
        } else if (action === 'replay' && result) {
          startLevel(result.level.id);
        } else if (action === 'map') {
          if (state.game) state.game.quit();
          showScreen('levels');
        } else if (action === 'cert') {
          showScreen('certificate');
        } else if (action === 'share') {
          shareScore(result);
        }
      });
    }

    var levelGrid = $('#level-grid');
    if (levelGrid) {
      levelGrid.addEventListener('click', function (event) {
        var card = event.target.closest ? event.target.closest('[data-level]') : null;
        if (!card) return;
        var id = Number(card.getAttribute('data-level'));
        var unlocked = U.clamp(Store.data.progress.unlocked || 1, 1, 20);
        if (id > unlocked) {
          toast('ผ่านด่านก่อนหน้าเพื่อปลดล็อกด่านนี้', 'bad', 'i-lock');
          return;
        }
        CA.Audio.sfx('click');
        startLevel(id);
      });
    }

    var mgGrid = $('#mg-grid');
    if (mgGrid) {
      mgGrid.addEventListener('click', function (event) {
        var card = event.target.closest ? event.target.closest('[data-minigame]') : null;
        if (!card) return;
        var id = card.getAttribute('data-minigame');
        CA.Audio.sfx('click');
        showScreen('minigame');
        state.mini.open(id);
      });
    }

    var actionBtn = $('#action-btn');
    if (actionBtn) {
      actionBtn.addEventListener('click', function () {
        if (state.game) state.game.interact();
      });
    }
  }

  /* --------------------------------------------------------- ตั้งค่า */
  function bindSettings() {
    $$('.segmented[data-setting], .swatches[data-setting]').forEach(function (group) {
      group.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('button[data-value]') : null;
        if (!button) return;
        var key = group.getAttribute('data-setting');
        var value = button.getAttribute('data-value');
        Store.data.settings[key] = value;
        Store.save();
        applySettings();
        syncSettingsUI();
        CA.Audio.sfx('click');
        if (key === 'difficulty' && CA.DIFFICULTY[value]) {
          toast('ระดับความยาก: ' + CA.DIFFICULTY[value].label, 'good', 'i-target');
        }
      });
    });

    $$('input[type="checkbox"][data-setting]').forEach(function (input) {
      input.addEventListener('change', function () {
        var key = input.getAttribute('data-setting');
        Store.data.settings[key] = input.checked;
        Store.save();
        applySettings();
        if (key === 'music' && input.checked) Audio.unlock();
        if (key === 'sfx') Audio.sfx('click');
      });
    });

    var studentName = $('#student-name');
    var certName = $('#cert-name');
    function syncName(source) {
      var value = String(source.value || '').slice(0, 48);
      Store.data.studentName = value;
      Store.save();
      if (studentName && studentName !== source) studentName.value = value;
      if (certName && certName !== source) certName.value = value;
      if (state.screen === 'certificate') renderCertificate();
    }
    if (studentName) studentName.addEventListener('input', function () { syncName(studentName); });
    if (certName) certName.addEventListener('input', function () { syncName(certName); });
  }

  /* ------------------------------------------------------ ดาวน์โหลดข้อมูล */
  function downloadFile(filename, content, type) {
    try {
      var blob = new Blob([content], { type: type || 'application/octet-stream' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      global.setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
      return true;
    } catch (error) {
      return false;
    }
  }

  /* --------------------------------------------------------- จัดการ action */
  function handleAction(action, element, event) {
    if (element && element.tagName === 'A' && event) event.preventDefault();

    switch (action) {
      case 'go-home':
        if (state.mini && state.mini.current) state.mini.close();
        hidePause();
        hideQuiz();
        if (state.game && state.game.session && state.game.mode !== 'ended') state.game.quit();
        showScreen('home');
        break;

      case 'toggle-theme': {
        var next = resolvedTheme() === 'dark' ? 'light' : 'dark';
        Store.data.settings.theme = next;
        Store.save();
        applySettings();
        syncSettingsUI();
        CA.Audio.sfx('click');
        break;
      }

      case 'open-levels': showScreen('levels'); break;
      case 'open-badges': showScreen('badges'); break;
      case 'open-minigames': showScreen('minigames'); break;
      case 'open-certificate': showScreen('certificate'); break;
      case 'open-help': showScreen('help'); break;
      case 'open-settings': showScreen('settings'); break;

      case 'continue':
        startLevel(nextLevelId());
        break;

      case 'pause':
        pauseGame();
        break;

      case 'resume':
        resumeGame();
        break;

      case 'restart-level':
        askConfirm('เริ่มด่านนี้ใหม่?', 'เวลา คะแนน และพลังชีวิตของด่านนี้จะเริ่มนับใหม่ทั้งหมด', 'เริ่มใหม่')
          .then(function (ok) {
            if (!ok) return;
            hidePause();
            if (state.game) state.game.restart();
            toast('เริ่มด่านใหม่แล้ว', 'good', 'i-refresh');
          });
        break;

      case 'quit-level':
        askConfirm('ออกจากด่านนี้?', 'คะแนนที่ตอบไปแล้วยังถูกบันทึกไว้ แต่ความคืบหน้าของด่านนี้จะไม่ถูกนับ', 'ออกจากด่าน')
          .then(function (ok) {
            if (!ok) return;
            hidePause();
            if (state.game) state.game.quit();
            showScreen('levels');
            refreshStats();
          });
        break;

      case 'confirm-yes': resolveConfirm(true); break;
      case 'confirm-no': resolveConfirm(false); break;

      case 'close-minigame':
        if (state.mini) state.mini.close();
        showScreen('minigames');
        break;

      case 'cert-download':
        if (!certUnlocked()) {
          toast('ผ่านครบ 20 ด่านก่อนจึงจะดาวน์โหลดได้', 'bad', 'i-lock');
          break;
        }
        if (!state.cert) renderCertificate();
        state.cert.render(certificateData());
        if (state.cert.download(CA.certFileName(Store.data.studentName))) {
          toast('บันทึกไฟล์ใบประกาศแล้ว', 'good', 'i-check');
        } else {
          toast('ดาวน์โหลดไม่สำเร็จ ลองใช้ปุ่มพิมพ์', 'bad', 'i-download');
        }
        break;

      case 'cert-print':
        if (!certUnlocked()) {
          toast('ผ่านครบ 20 ด่านก่อนจึงจะพิมพ์ได้', 'bad', 'i-lock');
          break;
        }
        if (!state.cert) renderCertificate();
        state.cert.render(certificateData());
        state.cert.print();
        toast('เลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์', 'good', 'i-print');
        break;

      case 'cert-share': shareScore(state.lastResult); break;

      case 'fullscreen': {
        var doc = document;
        var full = doc.fullscreenElement || doc.webkitFullscreenElement;
        if (!full) {
          var request = doc.documentElement.requestFullscreen || doc.documentElement.webkitRequestFullscreen;
          if (request) {
            try {
              var maybe = request.call(doc.documentElement);
              if (maybe && maybe.catch) maybe.catch(function () {
                toast('เบราว์เซอร์ไม่อนุญาตให้เปิดเต็มหน้าจอในหน้านี้', 'bad', 'i-expand');
              });
            } catch (error) {
              toast('เบราว์เซอร์นี้ไม่รองรับเต็มหน้าจอ', 'bad', 'i-expand');
            }
          } else {
            toast('เบราว์เซอร์นี้ไม่รองรับเต็มหน้าจอ', 'bad', 'i-expand');
          }
        } else {
          var exit = doc.exitFullscreen || doc.webkitExitFullscreen;
          if (exit) {
            try { exit.call(doc); } catch (error) { /* ไม่เป็นไร */ }
          }
        }
        break;
      }

      case 'export-data': {
        var ok = downloadFile('computer-adventure-progress.json', Store.exportJSON(), 'application/json');
        toast(ok ? 'ส่งออกไฟล์คะแนนแล้ว' : 'ส่งออกไม่สำเร็จในเบราว์เซอร์นี้', ok ? 'good' : 'bad', 'i-download');
        break;
      }

      case 'reset-progress':
        askConfirm('รีเซ็ตความคืบหน้า?', 'คะแนน ดาว แบดจ์ และด่านที่ผ่านจะถูกล้างทั้งหมด แต่ชื่อและธีมยังอยู่', 'ล้างข้อมูล')
          .then(function (ok) {
            if (!ok) return;
            Store.data.progress = { unlocked: 1, levels: {} };
            Store.data.stats = { correct: 0, wrong: 0, score: 0, coins: 0, maxCombo: 0, topics: {}, playSeconds: 0 };
            Store.data.badges = {};
            Store.data.minigames = {};
            Store.save();
            refreshStats();
            renderLevels();
            renderBadges();
            renderMinigames();
            updateContinueLabel();
            if (state.screen === 'certificate') renderCertificate();
            toast('ล้างความคืบหน้าเรียบร้อย', 'good', 'i-check');
          });
        break;

      case 'fifty': {
        if (!state.game) break;
        var fifty = state.game.useFifty();
        if (!fifty.ok) {
          if (fifty.reason === 'coins') toast('เหรียญไม่พอ ต้องใช้ 5 เหรียญ', 'bad', 'i-coin');
          else if (fifty.reason === 'used') toast('ใช้ตัวช่วยนี้กับข้อนี้แล้ว', 'bad', 'i-sparkles');
          break;
        }
        fifty.hide.forEach(function (index) {
          var option = document.querySelector('#quiz-options .option[data-index="' + index + '"]');
          if (option) {
            option.disabled = true;
            option.setAttribute('data-state', 'dim');
          }
        });
        updateHelperState();
        toast('ตัดตัวเลือกผิด 2 ข้อแล้ว', 'good', 'i-sparkles');
        break;
      }

      case 'extra-time': {
        if (!state.game) break;
        var extra = state.game.useExtraTime();
        if (!extra.ok) {
          if (extra.reason === 'coins') toast('เหรียญไม่พอ ต้องใช้ 8 เหรียญ', 'bad', 'i-coin');
          else if (extra.reason === 'used') toast('ใช้เพิ่มเวลาแล้วในด่านนี้', 'bad', 'i-clock');
          break;
        }
        toast('เพิ่มเวลา 10 วินาทีแล้ว', 'good', 'i-clock');
        break;
      }

      default:
        break;
    }
  }

  /* --------------------------------------------------------- คีย์บอร์ด */
  function trapFocus(container, event) {
    var focusables = $$('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])', container)
      .filter(function (el) {
        return !el.disabled && (el.offsetParent !== null || el.getClientRects().length > 0);
      });
    if (!focusables.length) return;
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (!container.contains(document.activeElement)) {
      // โฟกัสหลุดออกนอกหน้าต่าง (เช่น ปิด modal ก่อนหน้า) — ดึงกลับเข้ามา
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function bindKeyboard() {
    document.addEventListener('keydown', function (event) {
      var tag = (event.target && event.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || tag === 'select';

      if (event.key === 'Escape') {
        var confirmModal = $('#confirm-modal');
        if (confirmModal && !confirmModal.hidden) { resolveConfirm(false); return; }
        var pauseModal = $('#pause-modal');
        if (pauseModal && !pauseModal.hidden) { resumeGame(); return; }
        if (!typing && state.screen === 'play' && state.game && state.game.mode === 'playing') {
          pauseGame();
        }
        return;
      }

      var quiz = $('#quiz-modal');
      if (event.key === 'Tab' && !typing) {
        // ต้องดักโฟกัสในหน้าต่างที่อยู่บนสุดเสมอ (เช่น เปิดหยุดพักทับหน้าคำถาม)
        var top = null;
        if (confirmOpen()) top = $('#confirm-modal');
        else if (pauseModalOpen()) top = $('#pause-modal');
        else if (quiz && !quiz.hidden) top = quiz;
        if (top) {
          trapFocus(top, event);
          return;
        }
      }
      if (quiz && !quiz.hidden) {
        if (!state.quizAnswered && /^[1-4]$/.test(event.key)) {
          var index = Number(event.key) - 1;
          var option = document.querySelector('#quiz-options .option[data-index="' + index + '"]');
          if (option && !option.disabled) {
            event.preventDefault();
            state.game.answer(index);
          }
          return;
        }
        if (state.quizAnswered && event.key === 'Enter') {
          var next = $('#quiz-next');
          if (next && document.activeElement !== next) {
            event.preventDefault();
            next.click();
          }
          return;
        }
        return;
      }

      if (typing) return;
    });

    // แตะครั้งแรกเพื่อปลดล็อกเสียงของเบราว์เซอร์
    var unlock = function () {
      Audio.unlock();
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state.screen === 'play' && state.game && state.game.mode === 'playing') {
        pauseGame();
      }
    });
  }

  function pauseModalOpen() {
    var modal = $('#pause-modal');
    return modal && !modal.hidden;
  }

  function confirmOpen() {
    var modal = $('#confirm-modal');
    return modal && !modal.hidden;
  }

  /* -------------------------------------------------------- ปุ่มทั้งหมด */
  function bindActions() {
    document.addEventListener('click', function (event) {
      var button = event.target.closest ? event.target.closest('[data-action]') : null;
      if (!button) return;
      if (button.disabled) return;
      handleAction(button.getAttribute('data-action'), button, event);
    });

    var backdrop = document.querySelector('#confirm-modal .modal-backdrop');
    if (backdrop) backdrop.addEventListener('click', function () { resolveConfirm(false); });
    var pauseBackdrop = document.querySelector('#pause-modal .modal-backdrop');
    if (pauseBackdrop) pauseBackdrop.addEventListener('click', resumeGame);
  }

  /* ------------------------------------------------------- ธีมทั้งระบบ */
  function bindSystemTheme() {
    if (!global.matchMedia) return;
    var query = global.matchMedia('(prefers-color-scheme: light)');
    var handler = function () {
      if (Store.data.settings.theme === 'system') {
        applyTheme();
        syncSettingsUI();
      }
    };
    if (query.addEventListener) query.addEventListener('change', handler);
    else if (query.addListener) query.addListener(handler);
  }

  /* --------------------------------------------------------- Service Worker */
  function registerServiceWorker() {
    if (global.CA_NO_SW) return;
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(global.location.protocol)) return;
    if (/[?&]nosw=1/.test(global.location.search)) return;
    var register = function () {
      navigator.serviceWorker.register('sw.js').catch(function () {
        /* เปิดจากไฟล์หรือ Google Apps Script อาจไม่รองรับ — ไม่เป็นไร */
      });
    };
    if (document.readyState === 'complete') global.setTimeout(register, 400);
    else global.addEventListener('load', function () { global.setTimeout(register, 400); });
  }

  /* ------------------------------------------------------------- Debug */
  function installDebugApi() {
    var params = new URLSearchParams(global.location.search);
    if (params.get('debug') !== '1') return;

    CA.test = {
      ready: true,
      levels: CA.LEVELS.length,
      questions: CA.QUESTIONS.length,
      screen: function () { return state.screen; },
      startLevel: function (id, force) { return startLevel(Number(id), !!force); },
      state: function () { return state.game ? state.game.debugState() : null; },
      teleport: function (index) { return state.game.debugTeleportToChest(index); },
      openChest: function (index) {
        if (!state.game.debugTeleportToChest(index)) return false;
        return state.game.interact();
      },
      openNextChest: function () {
        var chests = state.game.world.chests;
        for (var i = 0; i < chests.length; i++) {
          if (!chests[i].opened) return state.game.debugTeleportToChest(i) && state.game.interact();
        }
        return false;
      },
      answer: function (index) { return state.game.answer(index); },
      answerCorrect: function () {
        var data = state.game.debugState();
        if (!data || data.answered) return null;
        return state.game.answer(data.currentAnswer);
      },
      answerWrong: function () {
        var data = state.game.debugState();
        if (!data || data.answered) return null;
        for (var i = 0; i < data.currentChoices.length; i++) {
          if (i !== data.currentAnswer) return state.game.answer(i);
        }
        return null;
      },
      next: function () { return state.game.next(); },
      finish: function (success) { state.game._finish(!!success, null); return true; },
      setTime: function (seconds) {
        if (state.game.session) state.game.session.timeLeft = Number(seconds) || 0.1;
        return true;
      },
      setCoins: function (coins) {
        Store.data.stats.coins = Math.max(0, Number(coins) || 0);
        Store.save();
        refreshStats();
        return true;
      },
      store: function () { return JSON.parse(JSON.stringify(Store.data)); },
      unlockAll: function () {
        CA.LEVELS.forEach(function (level) {
          var record = Store.data.progress.levels[level.id] || {};
          record.cleared = true;
          record.stars = 3;
          record.best = Math.max(record.best || 0, 60);
          record.perfect = true;
          record.fast = true;
          Store.data.progress.levels[level.id] = record;
        });
        Store.data.progress.unlocked = 20;
        Store.save();
        refreshStats();
        renderLevels();
        renderBadges();
        updateContinueLabel();
        return true;
      },
      badgeCount: function () { return Object.keys(Store.data.badges).length; },
      miniInfo: function () {
        var mini = state.mini;
        if (!mini) return null;
        return {
          current: mini.current,
          score: mini.score,
          timeLeft: mini.timeLeft,
          finished: mini.finished,
          term: mini._currentTerm ? mini._currentTerm.term : null,
          mailIndex: mini._mailIndex,
          kills: mini._kills
        };
      },
      certInfo: function () {
        var canvas = document.getElementById('cert-canvas');
        if (!canvas) return null;
        return {
          width: canvas.width,
          height: canvas.height,
          bytes: canvas.toDataURL('image/png').length,
          unlocked: certUnlocked()
        };
      },
      show: function (name) { showScreen(name); return true; }
    };
  }

  /* ------------------------------------------------------------- เริ่ม */
  function init() {
    Store.load();
    applySettings();
    syncSettingsUI();
    buildServices();
    bindActions();
    bindQuiz();
    bindSettings();
    bindKeyboard();
    bindSystemTheme();
    installDebugApi();
    registerServiceWorker();
    showScreen('home');
    refreshStats();
    updateContinueLabel();
    renderLevels();
    renderBadges();
    renderMinigames();

    // ทางลัดจาก PWA: ?action=continue หรือ ?action=minigames
    var params = new URLSearchParams(global.location.search);
    var action = params.get('action');
    if (action === 'minigames') showScreen('minigames');
    else if (action === 'continue') startLevel(nextLevelId());
  }

  function buildServices() {
    state.game = new CA.Game({
      canvas: $('#game-canvas'),
      joystick: $('#joystick'),
      stick: $('#stick'),
      handlers: {
        onStart: handleStart,
        onHud: handleHud,
        onPrompt: handlePrompt,
        onQuestion: handleQuestion,
        onAnswer: handleAnswer,
        onEnd: handleEnd,
        onBadge: handleBadge,
        onPause: handlePause,
        onResume: handleResume,
        onQuizClose: handleQuizClose
      }
    });

    state.mini = new CA.MiniGames({
      host: $('#mg-stage'),
      onExit: function () {
        if (state.mini) state.mini.close();
        showScreen('minigames');
      },
      onCoins: function () {
        refreshStats();
      },
      onTitle: function (name) {
        setText('mg-title', name);
      },
      toast: toast
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
