/* Runs before the app, in plain old JavaScript. If Safari holds a broken copy of our styles or code, it clears the copies
   and loads the page once more. Also adds three small functions that iPhones before iOS 15.4 lack. */
(function () {
  function at(n) { n = Math.trunc(n) || 0; if (n < 0) n += this.length; return n < 0 || n >= this.length ? undefined : this[n]; }
  [Array, String].forEach(function (T) { if (!T.prototype.at) Object.defineProperty(T.prototype, 'at', { value: at, writable: true, configurable: true }); });
  if (!Object.hasOwn) Object.hasOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  if (window.crypto && crypto.getRandomValues && !crypto.randomUUID) crypto.randomUUID = function () {
    return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, function (c) { return (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16); });
  };
  var KEY = 'qs.healedAt', busy = false;
  function heal() {
    if (busy) return;
    busy = true;
    try { if (Date.now() - Number(localStorage.getItem(KEY) || 0) < 60000) return; localStorage.setItem(KEY, String(Date.now())); } catch (e) { return; }
    var files = [].map.call(document.querySelectorAll('script[src^="/assets/"],link[href^="/assets/"]'), function (x) { return x.src || x.href; });
    var jobs = files.map(function (f) { return fetch(f, { cache: 'reload' }).catch(function () {}); });
    if (window.caches) jobs.push(caches.keys().then(function (k) { return Promise.all(k.map(function (n) { return caches.delete(n); })); }).catch(function () {}));
    if (navigator.serviceWorker) jobs.unshift(navigator.serviceWorker.getRegistrations().then(function (r) { return Promise.all(r.map(function (x) { return x.unregister(); })); }).catch(function () {}));
    Promise.all(jobs).then(function () { location.reload(); });
  }
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && (t.tagName === 'SCRIPT' || (t.tagName === 'LINK' && (t.rel === 'stylesheet' || t.rel === 'modulepreload'))) && String(t.src || t.href).indexOf('/assets/') > 0) heal();
  }, true);
})();
