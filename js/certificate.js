/* ============================================================================
 * Computer Adventure — certificate.js
 * ----------------------------------------------------------------------------
 * วาดใบประกาศนียบัตรด้วย Canvas 2D ขนาด 1600 × 1130 พิกเซล
 *   • ข้อความภาษาไทย วันที่แบบพุทธศักราช และสถิติของผู้เรียน
 *   • ดาวน์โหลดเป็น PNG หรือพิมพ์ / บันทึกเป็น PDF ผ่านเบราว์เซอร์
 *   • ถ้ายังเรียนไม่ครบ 20 ด่าน จะแสดงลายน้ำ "ตัวอย่าง"
 *
 * หมายเหตุ: ใช้ฟอนต์ Noto Sans Thai ที่ฝังมากับเกม
 * ========================================================================== */
(function (global) {
  'use strict';

  var CA = global.CA;
  var U = CA.util;

  var W = 1600;
  var H = 1130;

  var C = {
    cream: '#fffdf7',
    paper: '#fffaf0',
    navy: '#0f2a47',
    navySoft: '#33506f',
    ink: '#2b3443',
    muted: '#6a7382',
    gold: '#c19a2e',
    goldSoft: 'rgba(193,154,46,0.34)',
    teal: '#0f766e',
    line: 'rgba(15,42,71,0.18)'
  };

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

  /** วาดข้อความภาษาอังกฤษแบบเพิ่มช่องไฟทีละตัว ( canvas letterSpacing ยังไม่รองรับทุกเบราว์เซอร์ ) */
  function spaced(ctx, text, x, y, spacing, align) {
    var chars = String(text).split('');
    var total = 0;
    var widths = [];
    for (var i = 0; i < chars.length; i++) {
      var w = ctx.measureText(chars[i]).width;
      widths.push(w);
      total += w + (i < chars.length - 1 ? spacing : 0);
    }
    var cursor = align === 'center' ? x - total / 2 : x;
    ctx.textAlign = 'left';
    for (var j = 0; j < chars.length; j++) {
      ctx.fillText(chars[j], cursor, y);
      cursor += widths[j] + spacing;
    }
    ctx.textAlign = 'center';
    return total;
  }

  /** ย่อขนาดตัวอักษรจนกว่าจะพอดีกับความกว้างที่กำหนด */
  function fitFont(ctx, text, maxWidth, startSize, weight, family) {
    var size = startSize;
    while (size > 14) {
      ctx.font = weight + ' ' + size + 'px ' + family;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    }
    return size;
  }

  function diamond(ctx, x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size, y);
    ctx.closePath();
  }

  /* ----------------------------------------------------------- ตัววาดหลัก */
  function Certificate(canvas) {
    this.canvas = canvas || document.createElement('canvas');
    if (!canvas) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.ctx = this.canvas.getContext('2d');
    this.data = null;
  }

  Certificate.prototype.render = function (data) {
    var ctx = this.ctx;
    var payload = data || {};
    this.data = payload;

    var unlocked = !!payload.unlocked;
    var name = (payload.name || '').trim() || 'ผู้เรียนตัวอย่าง';
    var score = Number(payload.score) || 0;
    var accuracy = U.clamp(Number(payload.accuracy) || 0, 0, 100);
    var badges = U.clamp(Number(payload.badges) || 0, 0, 7);
    var date = payload.date instanceof Date ? payload.date : new Date();
    var dateText = U.thaiDate(date);
    var certId = 'CA-' + (date.getFullYear() + 543) + '-' + String(Math.round(score)).padStart(4, '0');

    ctx.clearRect(0, 0, W, H);

    /* ---- กระดาษพื้นหลัง */
    var paper = ctx.createLinearGradient(0, 0, W, H);
    paper.addColorStop(0, C.cream);
    paper.addColorStop(0.55, C.paper);
    paper.addColorStop(1, '#fdf6e6');
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, W, H);

    // เส้นตารางจางๆ ให้รู้สึกเป็นกระดาษคุณภาพ
    ctx.save();
    ctx.strokeStyle = 'rgba(15,42,71,0.028)';
    ctx.lineWidth = 1;
    for (var gx = 0; gx < W; gx += 34) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.stroke();
    }
    for (var gy = 0; gy < H; gy += 34) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(W, gy);
      ctx.stroke();
    }
    ctx.restore();

    // วงกลมตกแต่งมุมขวาบน
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.strokeStyle = C.teal;
    var rings = [
      { x: W - 140, y: 120, r: 210 },
      { x: W - 140, y: 120, r: 160 },
      { x: W - 140, y: 120, r: 110 }
    ];
    rings.forEach(function (ring) {
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();

    /* ---- กรอบทองสองชั้น */
    ctx.strokeStyle = C.gold;
    ctx.lineWidth = 7;
    rr(ctx, 44, 44, W - 88, H - 88, 10);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(15,42,71,0.30)';
    ctx.lineWidth = 1.5;
    rr(ctx, 62, 62, W - 124, H - 124, 8);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(193,154,46,0.5)';
    ctx.lineWidth = 1;
    rr(ctx, 72, 72, W - 144, H - 144, 6);
    ctx.stroke();

    /* ---- ลายมุมแบบเส้นวงจร */
    ctx.save();
    ctx.strokeStyle = 'rgba(15,118,110,0.25)';
    ctx.lineWidth = 2;
    var corners = [
      { x: 96, y: 96, dx: 1, dy: 1 },
      { x: W - 96, y: 96, dx: -1, dy: 1 },
      { x: 96, y: H - 96, dx: 1, dy: -1 },
      { x: W - 96, y: H - 96, dx: -1, dy: -1 }
    ];
    corners.forEach(function (c) {
      for (var i = 0; i < 3; i++) {
        var len = 44 + i * 26;
        ctx.beginPath();
        ctx.moveTo(c.x + c.dx * (i * 8), c.y + c.dy * len);
        ctx.lineTo(c.x + c.dx * (i * 8), c.y + c.dy * (i * 8));
        ctx.lineTo(c.x + c.dx * len, c.y + c.dy * (i * 8));
        ctx.stroke();
      }
      ctx.fillStyle = C.gold;
      diamond(ctx, c.x + c.dx * 14, c.y + c.dy * 14, 6);
      ctx.fill();
    });
    ctx.restore();

    /* ---- ตราสัญลักษณ์ */
    var emblemX = W / 2;
    var emblemY = 150;
    var emblemR = 54;

    ctx.save();
    ctx.shadowColor = 'rgba(15,42,71,0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    var ringGrad = ctx.createLinearGradient(emblemX - 70, emblemY - 70, emblemX + 70, emblemY + 70);
    ringGrad.addColorStop(0, C.gold);
    ringGrad.addColorStop(0.55, '#e4c463');
    ringGrad.addColorStop(1, '#a97e1c');
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(emblemX, emblemY, emblemR + 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    var faceGrad = ctx.createLinearGradient(emblemX, emblemY - 54, emblemX, emblemY + 54);
    faceGrad.addColorStop(0, '#173a5e');
    faceGrad.addColorStop(1, '#0b2036');
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.arc(emblemX, emblemY, emblemR, 0, Math.PI * 2);
    ctx.fill();

    // หุ่นยนต์น้อย
    ctx.save();
    ctx.translate(emblemX, emblemY + 4);
    ctx.fillStyle = '#f8fbff';
    rr(ctx, -25, -21, 50, 38, 11);
    ctx.fill();
    ctx.fillStyle = '#0b2036';
    rr(ctx, -18, -14, 36, 22, 7);
    ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    rr(ctx, -12, -9, 8, 11, 4);
    ctx.fill();
    rr(ctx, 4, -9, 8, 11, 4);
    ctx.fill();
    ctx.strokeStyle = '#f8fbff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(0, -31);
    ctx.stroke();
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.arc(0, -35, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fbff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-25, 9);
    ctx.lineTo(-33, 9);
    ctx.moveTo(25, 9);
    ctx.lineTo(33, 9);
    ctx.stroke();
    ctx.restore();

    /* ---- ชื่อแบรนด์ */
    ctx.fillStyle = C.navySoft;
    ctx.font = '600 24px "Space Grotesk", "Noto Sans Thai", sans-serif';
    spaced(ctx, 'COMPUTER ADVENTURE', W / 2, 258, 9, 'center');

    /* ---- ชื่อใบประกาศ */
    ctx.fillStyle = C.navy;
    ctx.font = '700 88px "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('ใบประกาศนียบัตร', W / 2, 356);

    ctx.fillStyle = C.gold;
    ctx.font = '600 27px "Space Grotesk", sans-serif';
    spaced(ctx, 'CERTIFICATE OF ACHIEVEMENT', W / 2, 404, 6.5, 'center');

    // เส้นคั่นพร้อมเพชรกลาง
    ctx.strokeStyle = C.goldSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 290, 432);
    ctx.lineTo(W / 2 - 28, 432);
    ctx.moveTo(W / 2 + 28, 432);
    ctx.lineTo(W / 2 + 290, 432);
    ctx.stroke();
    ctx.fillStyle = C.gold;
    diamond(ctx, W / 2, 432, 8);
    ctx.fill();

    /* ---- คำกล่าวนำ */
    ctx.fillStyle = C.navySoft;
    ctx.font = '500 30px "Noto Sans Thai", sans-serif';
    ctx.fillText('ขอมอบให้', W / 2, 492);

    /* ---- ชื่อผู้เรียน */
    var nameSize = fitFont(ctx, name, 1080, 68, '700', '"Noto Sans Thai", sans-serif');
    ctx.fillStyle = C.navy;
    ctx.font = '700 ' + nameSize + 'px "Noto Sans Thai", sans-serif';
    ctx.fillText(name, W / 2, 570);

    var nameWidth = ctx.measureText(name).width;
    var lineW = Math.max(360, Math.min(1080, nameWidth + 120));
    ctx.strokeStyle = C.goldSoft;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - lineW / 2, 596);
    ctx.lineTo(W / 2 + lineW / 2, 596);
    ctx.stroke();
    ctx.fillStyle = C.gold;
    diamond(ctx, W / 2 - lineW / 2, 596, 4);
    ctx.fill();
    diamond(ctx, W / 2 + lineW / 2, 596, 4);
    ctx.fill();

    /* ---- คำอธิบาย */
    ctx.fillStyle = C.ink;
    ctx.font = '500 29px "Noto Sans Thai", sans-serif';
    ctx.fillText('ผ่านการเรียนรู้ในเกม Computer Adventure ครบทั้ง 20 ด่าน', W / 2, 654);

    ctx.fillStyle = C.muted;
    ctx.font = '400 22px "Noto Sans Thai", sans-serif';
    ctx.fillText('ครอบคลุมฮาร์ดแวร์ เครือข่าย ปัญญาประดิษฐ์ ความปลอดภัย และการเขียนโปรแกรม', W / 2, 696);

    /* ---- การ์ดสถิติ */
    var cards = [
      { label: 'คะแนนรวม', value: U.formatNumber(score) },
      { label: 'ความแม่นยำ', value: accuracy + '%' },
      { label: 'แบดจ์ที่ได้รับ', value: badges + ' / 7' }
    ];
    var cardW = 300;
    var cardH = 104;
    var gap = 34;
    var startX = W / 2 - (cardW * 3 + gap * 2) / 2;
    var cardY = 742;

    cards.forEach(function (card, index) {
      var x = startX + index * (cardW + gap);
      ctx.fillStyle = 'rgba(15,42,71,0.045)';
      rr(ctx, x, cardY, cardW, cardH, 14);
      ctx.fill();
      ctx.strokeStyle = 'rgba(193,154,46,0.4)';
      ctx.lineWidth = 1;
      rr(ctx, x, cardY, cardW, cardH, 14);
      ctx.stroke();

      ctx.fillStyle = C.muted;
      ctx.font = '500 18px "Noto Sans Thai", sans-serif';
      ctx.fillText(card.label, x + cardW / 2, cardY + 34);

      ctx.fillStyle = C.navy;
      ctx.font = '700 40px "Space Grotesk", "Noto Sans Thai", sans-serif';
      ctx.fillText(card.value, x + cardW / 2, cardY + 80);
    });

    /* ---- วันที่และลายเซ็น */
    ctx.textAlign = 'left';

    ctx.fillStyle = C.muted;
    ctx.font = '500 18px "Noto Sans Thai", sans-serif';
    ctx.fillText('ออกให้ ณ วันที่', 230, 906);

    ctx.fillStyle = C.navy;
    ctx.font = '600 26px "Noto Sans Thai", sans-serif';
    ctx.fillText(dateText, 230, 944);

    ctx.fillStyle = C.muted;
    ctx.font = '400 16px "Noto Sans Thai", sans-serif';
    ctx.fillText('รหัสใบประกาศ ' + certId, 230, 976);

    // ลายเซ็นฝั่งขวา
    ctx.strokeStyle = C.navy;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(1004, 934);
    ctx.lineTo(1370, 934);
    ctx.stroke();

    ctx.fillStyle = C.navy;
    ctx.font = '600 27px "Space Grotesk", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Computer Adventure', 1187, 916);

    ctx.fillStyle = C.muted;
    ctx.font = '400 17px "Noto Sans Thai", sans-serif';
    ctx.fillText('ผู้ออกใบประกาศ', 1187, 964);

    // ตราประทับขนาดเล็ก
    ctx.save();
    ctx.translate(1372, 900);
    ctx.rotate(-0.14);
    ctx.strokeStyle = 'rgba(15,118,110,0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(15,118,110,0.8)';
    ctx.font = '700 11px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VERIFIED', 0, 4);
    ctx.restore();

    /* ---- ข้อความปิดท้าย */
    ctx.textAlign = 'center';
    ctx.fillStyle = C.muted;
    ctx.font = '400 17px "Noto Sans Thai", sans-serif';
    ctx.fillText('เรียนรู้ด้วยความสนุก · ปลอดภัย · สร้างสรรค์', W / 2, 1030);

    // แถบสีบางใต้ข้อความ
    var bar = ctx.createLinearGradient(W / 2 - 90, 0, W / 2 + 90, 0);
    bar.addColorStop(0, 'rgba(193,154,46,0)');
    bar.addColorStop(0.5, 'rgba(193,154,46,0.75)');
    bar.addColorStop(1, 'rgba(193,154,46,0)');
    ctx.fillStyle = bar;
    ctx.fillRect(W / 2 - 90, 1046, 180, 2);

    /* ---- ลายน้ำถ้ายังไม่ปลดล็อก */
    if (!unlocked) {
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-0.3);
      ctx.globalAlpha = 0.085;
      ctx.fillStyle = C.navy;
      ctx.font = '700 180px "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ตัวอย่าง', 0, 60);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = 'rgba(15,42,71,0.9)';
      rr(ctx, W / 2 - 300, 1074, 600, 34, 17);
      ctx.fill();
      ctx.fillStyle = '#fffdf7';
      ctx.font = '600 16px "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ผ่านครบ 20 ด่านเพื่อปลดล็อกใบประกาศฉบับจริง', W / 2, 1096);
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    return this;
  };

  Certificate.prototype.toDataURL = function () {
    return this.canvas.toDataURL('image/png');
  };

  Certificate.prototype.download = function (filename) {
    var safeName = filename || 'computer-adventure-certificate.png';
    try {
      var link = document.createElement('a');
      link.download = safeName;
      link.href = this.toDataURL();
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      return true;
    } catch (error) {
      return false;
    }
  };

  Certificate.prototype.print = function () {
    var self = this;
    var sheet = document.getElementById('print-sheet');
    if (!sheet) {
      sheet = document.createElement('div');
      sheet.id = 'print-sheet';
      document.body.appendChild(sheet);
    }
    sheet.innerHTML = '<img alt="ใบประกาศนียบัตร Computer Adventure" src="' + self.toDataURL() + '">';
    global.setTimeout(function () {
      try {
        global.print();
      } catch (error) {
        /* ผู้ใช้ยังกดพิมพ์เองได้จากเบราว์เซอร์ */
      }
    }, 120);
  };

  /* ---- ช่วยสร้างชื่อไฟล์ที่ปลอดภัยสำหรับทุกระบบ */
  function safeFileName(name) {
    var base = String(name || '').trim().replace(/\s+/g, '-');
    base = base.replace(/[\\/:*?"<>|]+/g, '');
    if (!base) base = 'student';
    return 'computer-adventure-' + base + '.png';
  }

  CA.Certificate = Certificate;
  CA.CERT_SIZE = { width: W, height: H };
  CA.certFileName = safeFileName;
})(window);
