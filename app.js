(function () {
  'use strict';
  var REPO = 'Batuhangulbahar/agent-workspace-site';
  var API = 'https://api.github.com/repos/' + REPO + '/releases?per_page=10';
  var RELEASES_URL = 'https://github.com/' + REPO + '/releases';
  var CACHE_KEY = 'aw-releases-v1';
  var CACHE_MS = 10 * 60 * 1000;

  document.getElementById('year').textContent = String(new Date().getFullYear());

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Safe mini markdown: input is HTML-escaped first, then a small set of constructs is re-introduced.
  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)"'<>]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
    return s;
  }
  function md(text) {
    var out = [], list = false, para = [];
    function flushPara() { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; } }
    function closeList() { if (list) { out.push('</ul>'); list = false; } }
    String(text || '').split(/\r?\n/).forEach(function (raw) {
      var line = raw.trim(), m;
      if (!line) { flushPara(); closeList(); return; }
      if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) {
        flushPara(); closeList();
        out.push('<h4>' + inline(m[2]) + '</h4>');
      } else if ((m = /^[-*]\s+(.*)$/.exec(line))) {
        flushPara();
        if (!list) { out.push('<ul>'); list = true; }
        out.push('<li>' + inline(m[1]) + '</li>');
      } else {
        closeList(); para.push(line);
      }
    });
    flushPara(); closeList();
    return out.join('');
  }

  function load() {
    try {
      var c = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (c && Date.now() - c.t < CACHE_MS && Array.isArray(c.d)) return Promise.resolve(c.d);
    } catch (e) { /* ignore */ }
    return fetch(API, { headers: { Accept: 'application/vnd.github+json' } }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (d) {
      if (!Array.isArray(d)) throw new Error('bad');
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { /* ignore */ }
      return d;
    });
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('tr-TR', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  // Linux buttons open the releases page until a release actually carries the file.
  function renderLinux(list, id, pattern) {
    for (var i = 0; i < list.length; i++) {
      var a = (list[i].assets || []).filter(function (x) { return pattern.test(x.name || ''); })[0];
      if (a && /^https:\/\//.test(a.browser_download_url || '')) {
        document.getElementById(id).href = a.browser_download_url;
        return;
      }
    }
  }

  function renderDownload(list) {
    renderLinux(list, 'download-deb', /\.deb$/i);
    renderLinux(list, 'download-appimage', /\.AppImage$/i);
    var rel = list[0];
    if (!rel) return;
    var asset = (rel.assets || []).filter(function (a) { return /Setup.*\.exe$/i.test(a.name || ''); })[0];
    if (!asset || !/^https:\/\//.test(asset.browser_download_url || '')) return;
    [document.getElementById('download'), document.querySelector('[data-indir=windows]')].forEach(function (el) {
      el.href = asset.browser_download_url;
    });
    var mb = Math.round((asset.size || 0) / 1048576);
    document.getElementById('dl-meta').textContent = 'Sürüm ' + String(rel.tag_name).replace(/^v/, '') + (mb ? ', ' + mb + ' MB' : '') + '. Windows 10/11, 64-bit.';
  }

  function renderNotes(list) {
    var box = document.getElementById('releases');
    if (!list.length) { box.innerHTML = '<p class="soluk">Henüz yayınlanmış sürüm yok.</p>'; return; }
    box.innerHTML = list.map(function (r, i) {
      var body = (r.body || '').trim();
      return '<details class="surum"' + (i ? '' : ' open') + '><summary><strong>' + esc(r.name || r.tag_name) +
        '</strong> <time datetime="' + esc(r.published_at || '') + '">' + esc(fmtDate(r.published_at)) + '</time></summary><div class="surum-ic">' +
        (body ? md(body) : '<p>Sürüm notu yok.</p>') + '</div></details>';
    }).join('');
  }

  load().then(function (all) {
    var list = all.filter(function (r) { return !r.draft && !r.prerelease; });
    renderDownload(list);
    renderNotes(list);
  }).catch(function () {
    document.getElementById('releases').innerHTML =
      '<p>Sürüm notları yüklenemedi. <a href="' + RELEASES_URL + '">Sürümler sayfasına git</a>.</p>';
  });
})();
