// ==UserScript==
// @name         WS Core
// @namespace    ws.core
// @version      0.2.1
// @description  panel utilitas + kontrol jarak jauh
// @match        *://playneotopia.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/ByRynko/ws-tools/main/ws-core.js
// @downloadURL  https://raw.githubusercontent.com/ByRynko/ws-tools/main/ws-core.js
// ==/UserScript==

(function () {
  'use strict';
  var CORE_VERSION = '0.2.1';
  var BRIDGE = 'https://abilities-mechanism-plane-collectible.trycloudflare.com';

  // ====== STATE & LOG ======
  var STATE_KEY = 'ws_state';
  var LOGS = [];
  try { LOGS = JSON.parse(localStorage.getItem('ws_logs') || '[]'); } catch (e) { LOGS = []; }
  if (LOGS.length > 120) LOGS = LOGS.slice(-120);

  function addLog(msg) {
    var t = new Date().toLocaleTimeString('id-ID', { hour12: false });
    LOGS.push(t + ' ' + msg);
    if (LOGS.length > 120) LOGS = LOGS.slice(-120);
    try { localStorage.setItem('ws_logs', JSON.stringify(LOGS)); } catch (e) {}
    var el = document.getElementById('ws-log');
    if (el) el.textContent = LOGS.slice(-9).join('\n');
  }

  function setState(s) {
    try { localStorage.setItem(STATE_KEY, s); } catch (e) {}
    var el = document.getElementById('ws-state');
    if (el) el.textContent = 'state: ' + s;
  }

  // ====== KOMUNIKASI KE BRIDGE (tanpa preflight: text/plain) ======
  function beacon(line, tg) {
    try {
      var img = new Image();
      img.src = BRIDGE + '/status?line=' + encodeURIComponent(line).slice(0, 900) + '&tg=' + (tg ? 1 : 0) + '&t=' + Date.now();
      return true;
    } catch (e) { return false; }
  }
  function bstatus(line, tg) {
    fetch(BRIDGE + '/status', { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ line: line, tg: tg ? 1 : 0 }) })
      .then(function () { addLog('status terkirim ✓'); })
      .catch(function () { if (beacon(line, tg)) { addLog('status via beacon'); } else { addLog('status GAGAL total'); } });
  }

  function tgSendLog() {
    var text = 'WS log (' + LOGS.length + ' baris)\n' + LOGS.join('\n');
    addLog('log: kirim file');
    fetch(BRIDGE + '/logfile', { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ name: 'ws-log.txt', text: text }) })
      .then(function () { addLog('log FILE terkirim ✓'); })
      .catch(function (e) {
        addLog('log FILE FAIL: ' + String(e).slice(0, 50));
        beacon('log file gagal, fallback teks. ' + LOGS.slice(-5).join(' | '), true);
        bstatus('LOG:\n' + LOGS.slice(-15).join('\n'), true);
      });
  }

  // ====== GERAK: REPLIKA PERSIS METODE FISHING (TERBUKTI) ======
  function arrowKey(dir, down) {
    var spec = dir === 'left' ? { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37 } : { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39 };
    var target = (document.activeElement && document.activeElement !== document.body)
      ? document.activeElement
      : (document.querySelector('canvas') || document.body);
    var opts = { key: spec.key, code: spec.code, keyCode: spec.keyCode, which: spec.keyCode, bubbles: true, cancelable: true, composed: true };
    try {
      target.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', opts));
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', opts));
      return true;
    } catch (e) { addLog('dispatch exc: ' + String(e).slice(0, 40)); return false; }
  }

  function pulse(dir, holdMs, done) {
    if (!arrowKey(dir, true)) { if (done) done(); return; }
    setTimeout(function () { arrowKey(dir, false); if (done) done(); }, holdMs || 180);
  }

  function ujiGerak(pulses) {
    setState('gerak');
    var n = pulses || 3;
    addLog('GERAK: ' + n + 'x pulse ArrowLeft 180ms');
    var i = 0;
    function step() {
      if (i++ >= n) { setState('idle'); addLog('GERAK selesai'); return; }
      pulse('left', 180, function () { setTimeout(step, 320); });
    }
    step();
  }

  function ujiSpace() {
    setState('lompat');
    addLog('LOMPAT: Space 1x');
    var target = (document.activeElement && document.activeElement !== document.body)
      ? document.activeElement
      : (document.querySelector('canvas') || document.body);
    var opts = { key: ' ', code: 'Space', keyCode: 32, which: 32, bubbles: true, cancelable: true, composed: true };
    try {
      target.dispatchEvent(new KeyboardEvent('keydown', opts));
      window.dispatchEvent(new KeyboardEvent('keydown', opts));
      setTimeout(function () {
        target.dispatchEvent(new KeyboardEvent('keyup', opts));
        window.dispatchEvent(new KeyboardEvent('keyup', opts));
      }, 120);
    } catch (e) { addLog('space exc: ' + String(e).slice(0, 40)); }
    setTimeout(function () { setState('idle'); }, 500);
  }

  // ====== PANEL ======
  var panel = null;
  function buildPanel() {
    if (document.getElementById('ws-panel')) return true;
    if (!document.documentElement) return false;
    panel = document.createElement('div');
    panel.id = 'ws-panel';
    panel.setAttribute('style', 'position:fixed;top:8px;left:8px;z-index:999999;background:rgba(20,20,25,.92);color:#e5e5e5;font:11px monospace;border:1px solid #444;border-radius:8px;padding:8px;width:230px;max-width:60vw;');

    var title = document.createElement('div');
    title.setAttribute('style', 'font-weight:bold;margin-bottom:4px;cursor:move;touch-action:none;user-select:none;color:#a5b4fc;');
    title.textContent = 'WS v' + CORE_VERSION;
    panel.appendChild(title);

    var stateEl = document.createElement('div');
    stateEl.id = 'ws-state';
    stateEl.setAttribute('style', 'margin-bottom:4px;color:#86efac;');
    stateEl.textContent = 'state: ' + (localStorage.getItem(STATE_KEY) || 'idle');
    panel.appendChild(stateEl);

    var logEl = document.createElement('div');
    logEl.id = 'ws-log';
    logEl.setAttribute('style', 'white-space:pre-wrap;font-size:10px;color:#cbd5e1;margin-bottom:6px;max-height:110px;overflow:hidden;');
    logEl.textContent = LOGS.slice(-9).join('\n');
    panel.appendChild(logEl);

    function btn(label, fn) {
      var b = document.createElement('button');
      b.textContent = label;
      b.setAttribute('style', 'margin:2px;padding:4px 8px;font:11px monospace;background:#312e81;color:#fff;border:1px solid #555;border-radius:5px;');
      b.addEventListener('click', fn);
      return b;
    }
    panel.appendChild(btn('CEK GERAK ⬅', function () { ujiGerak(3); }));
    panel.appendChild(btn('CEK LOMPAT', function () { ujiSpace(); }));
    panel.appendChild(btn('KIRIM LOG', function () { tgSendLog(); }));

    // drag panel
    var dragging = false, dx = 0, dy = 0;
    title.addEventListener('pointerdown', function (e) { dragging = true; dx = e.clientX - panel.offsetLeft; dy = e.clientY - panel.offsetTop; e.preventDefault(); });
    window.addEventListener('pointermove', function (e) { if (dragging) { panel.style.left = (e.clientX - dx) + 'px'; panel.style.top = (e.clientY - dy) + 'px'; } });
    window.addEventListener('pointerup', function () { dragging = false; });

    document.body.appendChild(panel);
    addLog('panel WS v' + CORE_VERSION + ' terpasang');
    bstatus('WS v' + CORE_VERSION + ' aktif di game', true);
    return true;
  }
  var buildTimer = setInterval(function () { if (buildPanel()) clearInterval(buildTimer); }, 800);

  // ====== POLLING PERINTAH TELEGRAM (via bridge) ======
  setInterval(function () {
    try {
      fetch(BRIDGE + '/cmd')
        .then(function (r) { return r.json(); })
        .then(function (j) {
          (j.commands || []).forEach(function (c) {
            addLog('TG cmd: ' + c.cmd);
            if (c.cmd === '/gerak') { bstatus('GERAK dieksekusi ✓', true); ujiGerak(3); setTimeout(function () { bstatus('GERAK selesai ✓', true); }, 2500); }
            else if (c.cmd === '/log') { tgSendLog(); }
            else if (c.cmd === '/status') { bstatus('status: ' + (localStorage.getItem(STATE_KEY) || 'idle') + ' | ' + LOGS.slice(-2).join(' | '), true); }
          });
        })
        .catch(function () {});
    } catch (e) {}
  }, 2500);

  // heartbeat + error capture
  setInterval(function () { bstatus('heartbeat: ' + (localStorage.getItem(STATE_KEY) || 'idle')); }, 30000);
  window.addEventListener('error', function (e) { addLog('JS err: ' + String(e.message || e).slice(0, 60)); });
})();
