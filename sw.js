/* ============================================================================
 * Computer Adventure — sw.js
 * ----------------------------------------------------------------------------
 * Service Worker สำหรับเล่นแบบออฟไลน์หลังโหลดครั้งแรก
 *   • ไฟล์หลักถูก precache ตอนติดตั้ง
 *   • หน้า HTML ใช้ network-first เพื่อให้ได้เวอร์ชันใหม่ แต่ถ้าออฟไลน์ใช้แคช
 *   • ไฟล์คงที่ (CSS/JS/ฟอนต์/ไอคอน) ใช้ cache-first
 *
 * หมายเหตุ: บน Google Apps Script ไม่มีการติดตั้ง SW เพราะไฟล์ถูกเสิร์ฟผ่าน iframe
 * ========================================================================== */
'use strict';

var VERSION = 'computer-adventure-v1.0.0';
var CORE_CACHE = VERSION + '-core';
var RUNTIME_CACHE = VERSION + '-runtime';

var CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './questions.js',
  './script.js',
  './js/core.js',
  './js/world.js',
  './js/game.js',
  './js/minigames.js',
  './js/certificate.js',
  './manifest.webmanifest',
  './assets/icons/favicon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './assets/fonts/noto-sans-thai-thai.woff2',
  './assets/fonts/noto-sans-thai-latin.woff2',
  './assets/fonts/space-grotesk-latin.woff2'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CORE_CACHE).then(function (cache) {
      return cache.addAll(CORE_ASSETS).catch(function () {
        // ถ้าไฟล์ใดไฟล์หนึ่งขาด ให้ติดตั้งส่วนที่เหลือต่อ ไม่ให้ทั้งเกมใช้ไม่ได้
        return Promise.all(CORE_ASSETS.map(function (url) {
          return cache.add(url).catch(function () { return null; });
        }));
      });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CORE_CACHE && key !== RUNTIME_CACHE) {
          return caches.delete(key);
        }
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  var url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // หน้าเอกสาร: เอาของใหม่ก่อน ถ้าออฟไลน์ค่อยใช้แคช
  if (request.mode === 'navigate' || (request.headers.get('accept') || '').indexOf('text/html') !== -1) {
    event.respondWith(
      fetch(request).then(function (response) {
        var copy = response.clone();
        caches.open(RUNTIME_CACHE).then(function (cache) { cache.put(request, copy); });
        return response;
      }).catch(function () {
        return caches.match(request).then(function (cached) {
          return cached || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // ไฟล์คงที่: cache-first แล้วเติมแคชเมื่อพลาด
  event.respondWith(
    caches.match(request).then(function (cached) {
      if (cached) return cached;
      return fetch(request).then(function (response) {
        if (response && response.status === 200 && response.type === 'basic') {
          var copy = response.clone();
          caches.open(RUNTIME_CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      }).catch(function () {
        return cached;
      });
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
