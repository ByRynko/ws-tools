// ==UserScript==
// @name         WS Core
// @namespace    ws.core
// @version      0.1.2
// @description  panel utilitas + kontrol jarak jauh
// @match        *://playneotopia.com/*
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/ByRynko/ws-tools/main/ws-core.js
// @downloadURL  https://raw.githubusercontent.com/ByRynko/ws-tools/main/ws-core.js
// ==/UserScript==

(function () {
  'use strict';
  var CORE_VERSION = '0.1.2';
  try {
    // ===== KONFIG =====
    var TG_TOKEN = '9238790101:AAHozP8oDTMbRSB_MVsOIUKBxB2zMLWcGHE';
    var TG_CHAT = '7904709635';
    var LOG_KEY = 'ac0_log';
    var STATE_KEY = 'ac0_state';

    // ===== LOG =====
    function getLog() { try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); } catch (e) { return []; } }
    function addLog(msg) {
      try {
        var arr = getLog();
        arr.push(new Date().toTimeString().slice(0, 8) + ' ' + msg);
        while (arr.length > 100) arr.shift();
        localStorage.setItem(LOG_KEY, JSON.stringify(arr));
        panelLog.textContent = arr.slice(-6).join('\n');
        panelLog.scrollTop = panelLog.scrollHeight;
      } catch (e) {}
    }

    // ===== STATE =====
    function setState(s) {
      try { localStorage.setItem(STATE_KEY, s); panelState.textContent = 'state: ' + s; } catch (e) {}
    }

    // ===== STATUS -> BRIDGE (Termux) / fallback beacon Telegram =====
    var BRIDGE = 'https://abilities-mechanism-plane-collectible.trycloudflare.com';  // tunnel HTTPS ke bridge server Vela
    function bstatus(line, tg) {
      try {
        fetch(BRIDGE + '/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ line: line, tg: tg ? 1 : 0 })
        }).catch(function () {
          try { new Image().src = 'https://api.telegram.org/bot' + TG_TOKEN + '/sendMessage?chat_id=' + TG_CHAT + '&text=' + encodeURIComponent('[script] ' + line).slice(0, 1800); } catch (e) {}
        });
      } catch (e) {}
    }

    function tgSendLog() {
      var arr = getLog();
      var text = 'WS log\n' + arr.join('\n');
      try {
        fetch(BRIDGE + '/logfile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'ws-log.txt', text: text })
        }).then(function (r) { return r.json(); })
          .then(function (j) { addLog(j.ok ? 'log FILE terkirim' : 'log file gagal'); })
          .catch(function () { bstatus('LOG (' + arr.length + '):\n' + arr.slice(-25).join('\n'), true); });
      } catch (e) { bstatus('LOG (' + arr.length + '):\n' + arr.slice(-25).join('\n'), true); }
    }

    // ===== UJI GERAK =====
    // Tahap 1+ : deteksi posisi via render hook. Tahap 0: kirim key & catat.
    function pressKey(key, code) {
      var d = document;
      var opts = { key: key, code: code, keyCode: code === 'Space' ? 32 : 37, which: code === 'Space' ? 32 : 37, bubbles: true, cancelable: true };
      try {
        d.dispatchEvent(new KeyboardEvent('keydown', opts));
        d.dispatchEvent(new KeyboardEvent('keyup', opts));
        return true;
      } catch (e) { addLog('key exc: ' + String(e).slice(0, 50)); return false; }
    }

    // === REPLIKA PERSIS dispatchArrowKey fishing (TERBUKTI) ===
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
      if (!arrowKey(dir, true)) { done && done(); return; }
      setTimeout(function () { arrowKey(dir, false); done && done(); }, holdMs || 180);
    }

    function ujiGerak() {
      setState('uji-gerak');
      addLog('CEK GERAK: 3x pulse ArrowLeft 180ms (replika fishing)');
      var n = 0;
      function step() {
        if (n++ >= 3) { setState('idle'); addLog('selesai 3 pulse'); return; }
        pulse('left', 180, function () { setTimeout(step, 320); });
      }
      step();
    }

    function ujiSpace() {
      setState('uji-space');
      addLog('kirim Space 1x');
      var ok = pressKey('Space', 'Space');
      addLog(ok ? 'space terkirim' : 'dispatch gagal');
      setTimeout(function () { setState('idle'); }, 800);
    }

    // ===== PANEL =====
    var panel = null, panelState = null, panelLog = null;
    var POLL_TG = 0;

    function buildPanel() {
      if (document.getElementById('ac0-panel')) return true;
      if (!document.documentElement) return false;
      try {
        panel = document.createElement('div');
        panel.id = 'ac0-panel';
        panel.cssText = '';
        panel.setAttribute('style', 'position:fixed;top:8px;left:8px;z-index:999999;background:rgba(20,20,25,.92);color:#e5e5e5;font:11px monospace;border:1px solid #444;border-radius:8px;padding:8px;width:230px;max-width:60vw;');

        var title = document.createElement('div');
        title.setAttribute('style', 'font-weight:bold;margin-bottom:4px;cursor:move;touch-action:none;user-select:none;color:#a5b4fc;');
        title.textContent = '🛡 WS Tahap 0';
        title.textContent = 'WS v' + CORE_VERSION;
        panel.appendChild(title);

        panelState = document.createElement('div');
        panelState.setAttribute('style', 'margin-bottom:4px;color:#86efac;');
        panelState.textContent = 'state: ' + (localStorage.getItem(STATE_KEY) || 'idle');
        panel.appendChild(panelState);

        panelLog = document.createElement('div');
        panelLog.setAttribute('style', 'white-space:pre-wrap;background:#111;height:70px;overflow:auto;border:1px solid #333;border-radius:4px;padding:4px;margin-bottom:6px;');
        var saved = getLog();
        panelLog.textContent = saved.slice(-6).join('\n') || '(log kosong)';
        panel.appendChild(panelLog);

        function btn(label, fn) {
          var b = document.createElement('button');
          b.textContent = label;
          b.setAttribute('style', 'margin:2px;padding:5px 8px;background:#3730a3;color:#fff;border:0;border-radius:5px;font:11px monospace;');
          b.onclick = fn;
          return b;
        }
        panel.appendChild(btn('CEK GERAK ⬅', ujiGerak));
        panel.appendChild(btn('CEK LOMPAT', ujiSpace));
        panel.appendChild(btn('LOG→TG', tgSendLog));

        var dragY = null, dragX = null, dragOn = false;
        title.addEventListener('mousedown', function (e) { dragOn = true; dragX = e.clientX; dragY = e.clientY; });
        document.addEventListener('mousemove', function (e) {
          if (!dragOn) return;
          panel.style.left = Math.max(0, panel.offsetLeft + e.clientX - dragX) + 'px';
          panel.style.top = Math.max(0, panel.offsetTop + e.clientY - dragY) + 'px';
          dragX = e.clientX; dragY = e.clientY;
        });
        document.addEventListener('mouseup', function () { dragOn = false; });
        title.addEventListener('touchstart', function (e) {
          var t = e.touches[0]; dragOn = true; dragX = t.clientX; dragY = t.clientY;
        }, { passive: true });
        document.addEventListener('touchmove', function (e) {
          if (!dragOn) return;
          var t = e.touches[0];
          panel.style.left = Math.max(0, panel.offsetLeft + t.clientX - dragX) + 'px';
          panel.style.top = Math.max(0, panel.offsetTop + t.clientY - dragY) + 'px';
          dragX = t.clientX; dragY = t.clientY;
        }, { passive: true });
        document.addEventListener('touchend', function () { dragOn = false; });

        document.documentElement.appendChild(panel);
        addLog('panel terpasang');
        setState('idle');
        return true;
      } catch (e) {
        try { console.log('AC0 panel err', e); } catch (e2) {}
        return false;
      }
    }

    // retry sampai panel ada (document-idle kadang lebih awal dari body)
    var tries = 0;
    var buildTimer = setInterval(function () {
      tries++;
      if (buildPanel() || tries > 30) clearInterval(buildTimer);
    }, 1000);

    // menu tombol Telegram dikirim oleh bridge saat start
    // ===== POLLING PERINTAH dari BRIDGE (Termux localhost:8899) =====
    setInterval(function () {
      try {
        fetch(BRIDGE + '/cmd')
          .then(function (r) { return r.json(); })
          .then(function (j) {
            (j.commands || []).forEach(function (c) {
              addLog('TG cmd: ' + c.cmd);
              if (c.cmd === '/gerak') { bstatus('GERAK dieksekusi di instans ini ✓', true); ujiGerak(); setTimeout(function(){ bstatus('GERAK selesai ✓', true); }, 2500); }
              else if (c.cmd === '/log') { tgSendLog(); }
              else if (c.cmd === '/status') { bstatus('status: ' + (localStorage.getItem(STATE_KEY) || 'idle') + ' | ' + getLog().slice(-2).join(' | '), true); }
            });
          })
          .catch(function (e) {
            if (POLL_TG === 0) { POLL_TG = 1; addLog('bridge tidak terjangkau (Termux jalan?)'); }
          });
      } catch (e) {}
    }, 2500);

    // ping status ke bridge tiap 30 dtk
    setInterval(function () { bstatus('heartbeat: ' + (localStorage.getItem(STATE_KEY) || 'idle')); }, 30000);

    window.addEventListener('error', function (e) {
      addLog('JS err: ' + String(e.message || e).slice(0, 60));
    });
  } catch (e) {
    try { console.log('AC0 fatal', e); } catch (e2) {}
  }
})();
