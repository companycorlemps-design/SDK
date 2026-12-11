/* CCL POS — Printer Adapter
 * Yon sèl fonksyon: PrinterAdapter.print(bytesESCPOS)
 * Adaptè: native (APK), bluetooth (Web BT), rawbt (app RawBT), browser (window.print)
 */
(function (global) {
  'use strict';
  var KEY = 'ccl_printer_mode';
  var adapters = {};

  function toBase64(bytes) {
    var s = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(s);
  }

  // 1) Enprimant entegre atravè APK WebView (Sunmi, ak lòt si w ajoute yo)
  adapters.native = {
    label: 'Enprimant entegre (APK)',
    available: function () {
      return !!(global.NativePrinter && typeof global.NativePrinter.printRaw === 'function');
    },
    print: function (bytes) {
      var r = global.NativePrinter.printRaw(toBase64(bytes));
      if (r && r !== 'ok') throw new Error(r);
      return Promise.resolve();
    }
  };

  // 2) Bluetooth ekstèn: app la enskri l apre (gade register ak sendToPrinter)
  adapters.bluetooth = {
    label: 'Bluetooth (enprimant ekstèn)',
    available: function () { return false; },
    print: function () { return Promise.reject(new Error('Enprimant Bluetooth pa konekte')); }
  };

  // 3) RawBT: app Android ki enprime ESC/POS (Play Store)
  adapters.rawbt = {
    label: 'RawBT (app Android)',
    available: function () { return /Android/i.test(navigator.userAgent); },
    print: function (bytes) {
      global.location.href = 'rawbt:base64,' + toBase64(bytes);
      return Promise.resolve();
    }
  };

  // 4) Navigatè: dènye rekou, pa itilize bytes yo
  adapters.browser = {
    label: 'Navigatè (window.print)',
    available: function () { return typeof global.print === 'function'; },
    print: function (bytes, opts) {
      if (opts && typeof opts.fallback === 'function') opts.fallback(); else global.print();
      return Promise.resolve();
    }
  };

  var AUTO_ORDER = ['native', 'bluetooth']; // rawbt/browser sèlman si w chwazi yo

  function getMode() {
    try { return localStorage.getItem(KEY) || 'auto'; } catch (e) { return 'auto'; }
  }
  function setMode(m) {
    try { localStorage.setItem(KEY, m); } catch (e) {}
  }
  function resolve() {
    var m = getMode();
    if (m !== 'auto') return adapters[m] && adapters[m].available() ? m : null;
    for (var i = 0; i < AUTO_ORDER.length; i++) {
      if (adapters[AUTO_ORDER[i]].available()) return AUTO_ORDER[i];
    }
    return null;
  }

  global.PrinterAdapter = {
    register: function (id, def) { adapters[id] = Object.assign({}, adapters[id] || {}, def); },
    getMode: getMode,
    setMode: setMode,
    current: resolve,
    list: function () {
      var out = [{ id: 'auto', label: 'Otomatik', available: true }];
      Object.keys(adapters).forEach(function (id) {
        out.push({ id: id, label: adapters[id].label, available: !!adapters[id].available() });
      });
      return out;
    },
    print: function (bytes, opts) {
      var id = resolve();
      if (!id) {
        return Promise.reject(new Error(
          getMode() === 'auto'
            ? 'Pa gen enprimant disponib. Konekte yon enprimant oswa chwazi yon mòd nan ENPRIMANT.'
            : 'Mòd chwazi a pa disponib sou aparèy sa a.'));
      }
      try { return Promise.resolve(adapters[id].print(bytes, opts)); }
      catch (e) { return Promise.reject(e); }
    }
  };
})(window);
