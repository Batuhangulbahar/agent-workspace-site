/* Hafıza çizimi: kıvrımlı bir beyin. Her kayıt bir bölgeyi aydınlatır, ışık alttaki ajanlara iner.
   Uygulama ekranı değil, açıklayıcı bir çizim; bu yüzden pencerenin dışında durur.
   p (0..1) kaydırmadan gelir ve neyin yandığını belirler. Zaman yalnız sinyalleri ve hafif dönüşü yürütür. */
(function () {
  'use strict';
  var sinirla = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var yumusa = function (t) { t = sinirla(t, 0, 1); return t * t * (3 - 2 * t); };

  // Kayıtlar, sonraki adımdaki gerçek listeyle aynı. yer: beynin yüzünde yön; yan: etiketin tarafı; kim: yalnız o ajana ait.
  var KAYIT = [
    { tur: 'Karar', ad: 'Sepet tarayıcıda tutulur', yer: [0.72, 0.5, 0.5], yan: 0 },
    { tur: 'Tercih', ad: 'Kısa özet', yer: [-0.62, 0.62, 0.5], yan: 1 },
    { tur: 'Kural', ad: 'Metinler Türkçe', yer: [0.95, -0.02, 0.4], yan: 0 },
    { tur: 'Ders', ad: 'Önce testleri çalıştır', yer: [-0.92, 0.08, 0.45], yan: 1 },
    { tur: 'Bilgi', ad: 'Marka rengi', yer: [0.5, -0.62, 0.62], yan: 0 },
    { tur: 'Kural, yalnız Testçi', ad: 'Önce hatayı göster', yer: [-0.62, -0.62, 0.5], yan: 1, kim: 1 }
  ];
  var AJAN = [['Yazılımcı', 'yazilimci'], ['Testçi', 'testci'], ['İnceleyici', 'inceleyici']];

  /* ---- Küre ağı (ikosahedron, k kez bölünmüş) ---- */
  function kure(k) {
    var t = (1 + Math.sqrt(5)) / 2;
    var v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(birim);
    var u = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    while (k--) {
      var ara = {}, y = [];
      var orta = function (a, b) {
        var i = a < b ? a + '_' + b : b + '_' + a;
        if (ara[i] === undefined) { ara[i] = v.length; v.push(birim([v[a][0] + v[b][0], v[a][1] + v[b][1], v[a][2] + v[b][2]])); }
        return ara[i];
      };
      u.forEach(function (f) { var a = orta(f[0], f[1]), b = orta(f[1], f[2]), c = orta(f[2], f[0]); y.push([f[0], a, c], [f[1], b, a], [f[2], c, b], [a, b, c]); });
      u = y;
    }
    return { v: v, u: u };
  }
  function birim(p) { var n = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / n, p[1] / n, p[2] / n]; }

  /* ---- Biçim: x ön, y yukarı, z yan ---- */
  function kivrim(d) { // sıfır çizgileri beyin kıvrımı gibi dolanır
    var x = d[0] * 10.5 + 1.25 * Math.sin(d[1] * 5.1 + 1.3), y = d[1] * 10.5 + 1.25 * Math.sin(d[2] * 4.7 + 0.4), z = Math.abs(d[2]) * 10.5 + 1.25 * Math.sin(d[0] * 5.3 + 2.1);
    return Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x);
  }
  function yarikure(d) {
    var x = d[0], y = d[1] * 0.8, z = d[2] * 0.76;
    if (y < 0) y *= 0.62;
    var f = d[0] * d[0];
    if (d[0] > 0) { y *= 1 - 0.1 * f; z *= 1 - 0.18 * f; } else { y *= 1 - 0.2 * f; z *= 1 - 0.1 * f; }
    var sakak = Math.exp(-(Math.pow(d[0] - 0.28, 2) / 0.12 + Math.pow(d[1] + 0.6, 2) / 0.09)) * sinirla(Math.abs(d[2]) * 2, 0, 1);
    y -= 0.17 * sakak; z *= 1 + 0.1 * sakak;
    y -= 0.16 * Math.exp(-Math.pow(d[2] / 0.09, 2)) * sinirla(d[1] + 0.3, 0, 1); // iki yarı arasındaki yarık
    var g = 1 - 0.02 * Math.exp(-Math.pow(kivrim(d) / 0.4, 2));
    return [x * g, y * g + 0.06, z * g];
  }
  function beyincik(d) { return [-0.6 + d[0] * 0.33, -0.44 + d[1] * 0.22, d[2] * 0.42]; }
  function sap(d) { var t = (d[1] + 1) / 2; return [-0.24 - (1 - t) * 0.12 + d[0] * (0.1 + 0.05 * t), -0.92 + t * 0.6, d[2] * (0.1 + 0.04 * t)]; }

  /* Yüzeydeki alanın sıfır çizgisi → parçalar [ax ay az bx by bz nx ny nz] */
  function cizgiler(ag, bicim, alan, normal, cikti, parca) {
    var P = ag.v.map(bicim), A = ag.v.map(alan);
    ag.u.forEach(function (f) {
      var n = [];
      for (var i = 0; i < 3; i++) {
        var a = f[i], b = f[(i + 1) % 3];
        if (A[a] > 0 === A[b] > 0) continue;
        var t = A[a] / (A[a] - A[b]);
        n.push([P[a][0] + (P[b][0] - P[a][0]) * t, P[a][1] + (P[b][1] - P[a][1]) * t, P[a][2] + (P[b][2] - P[a][2]) * t]);
      }
      if (n.length < 2) return;
      var o = normal(ag.v[f[0]]);
      cikti.push([n[0][0], n[0][1], n[0][2], n[1][0], n[1][1], n[1][2], o[0], o[1], o[2], parca]);
    });
  }

  var MODEL = null;
  function model() {
    if (MODEL) return MODEL;
    var c = [], ince = kure(5), kaba = kure(4);
    // Her kıvrım üç çizgi: ortada oluk, iki yanında sırtın eğimi
    [0, 0.5, -0.5].forEach(function (duzey, i) {
      cizgiler(ince, yarikure, function (d) { return kivrim(d) - duzey; }, function (d) { return birim([d[0], d[1] / 0.75, d[2] / 0.76]); }, c, i ? 3 : 0);
    });
    cizgiler(kaba, beyincik, function (d) { return Math.sin(d[1] * 17 + d[0] * 1.5); }, function (d) { return birim([d[0], d[1] * 1.4, d[2] * 0.8]); }, c, 1);
    cizgiler(kaba, sap, function (d) { return Math.sin(Math.atan2(d[2], d[0]) * 6); }, function (d) { return birim([d[0], 0, d[2]]); }, c, 2);
    var nokta = KAYIT.map(function (k) { var d = birim(k.yer); return yarikure(d); });
    // Beyincik ve sap yarıkürenin içinde kalan yerde çizilmez.
    c = c.filter(function (s) { return s[9] % 3 === 0 || !(s[1] > -0.34 && s[0] > -0.62 || s[9] === 2 && s[1] > -0.42); });
    var N = c.length, X = new Float32Array(N * 9), uz = new Float32Array(N * KAYIT.length), yanCizgi = new Uint8Array(N);
    c.forEach(function (s, i) {
      for (var j = 0; j < 9; j++) X[i * 9 + j] = s[j];
      yanCizgi[i] = s[9] === 3 ? 1 : 0;
      nokta.forEach(function (n, k) { uz[i * KAYIT.length + k] = Math.hypot((s[0] + s[3]) / 2 - n[0], (s[1] + s[4]) / 2 - n[1], (s[2] + s[5]) / 2 - n[2]); });
    });
    return MODEL = { n: N, x: X, uzak: uz, yan: yanCizgi, nokta: nokta };
  }

  var RENK = ['rgba(64,129,117,', 'rgba(94,152,152,', 'rgba(126,170,196,', 'rgba(158,180,224,', 'rgba(190,195,247,'];
  var FON = '-apple-system, "Inter", system-ui, sans-serif';

  /* ---- Bir tuvale bağlı çizim ---- */
  window.awBeyin = function (tuval) {
    var k = tuval.getContext('2d'), W = 0, H = 0, D = 1, UST = 0, p = 0, kare = 0, basla = 0, gecen = 0;
    var resim = null;
    function resimler() {
      if (resim) return;
      resim = AJAN.map(function (a) { var im = new Image(); im.onload = function () { if (!kare) ciz(); }; im.src = 'medya/karakter/' + a[1] + '.png'; return im; });
    }
    function boyut(w, h, ust) {
      var d = Math.min(2, window.devicePixelRatio || 1);
      if (w === W && h === H && d === D && ust === UST) return;
      W = w; H = h; D = d; UST = ust || 0;
      tuval.width = Math.round(w * d); tuval.height = Math.round(h * d);
      if (!kare) ciz();
    }
    function ciz() {
      if (!W || !H) return;
      var m = model(), t = gecen, dar = W < 820, K = KAYIT.length;
      k.setTransform(D, 0, 0, D, 0, 0); k.clearRect(0, 0, W, H);
      var alt = W < 620 ? 74 : 118, bosH = H - UST - alt;
      var R = Math.min(dar ? W * 0.36 : Math.min(W * 0.27, (W / 2 - 200) / 1.16), bosH * 0.58), ox = W / 2 + R * 0.03, oy = UST + bosH * (dar ? 0.5 : 0.5);
      // Ön taraf solda, yazıya bakar. Kaydırma ve zaman beyni hafifçe çevirir.
      var a = Math.PI + 0.5 - p * 0.55 + 0.07 * Math.sin(t * 0.45), e = 0.2, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
      var yansit = function (x, y, z) { var X = x * ca + z * sa, Z = -x * sa + z * ca; return [ox + X * R, oy - (y * ce - Z * se) * R, y * se + Z * ce]; };
      // Kayıt i, p ilerledikçe yanar; ışığı bölgesine yayılır.
      var yan = KAYIT.map(function (_, i) { return yumusa((p - 0.03 - i * 0.12) / 0.16); });

      // Arkadaki hafif parıltı, yanan kayıt sayısıyla güçlenir
      var toplam = yan.reduce(function (x, y) { return x + y; }, 0) / K;
      var g = k.createRadialGradient(ox, oy, 0, ox, oy, R * 1.35);
      g.addColorStop(0, 'rgba(82,120,150,' + (0.16 + 0.3 * toplam).toFixed(3) + ')'); g.addColorStop(1, 'rgba(46,69,64,0)');
      k.fillStyle = g; k.fillRect(0, 0, W, H);

      // Kıvrımlar: oluk/sırt × 3 derinlik × 5 ışık kovası, her biri tek yol
      var yol = [], X = m.x, U = m.uzak;
      for (var i = 0; i < 30; i++) yol.push(null);
      for (i = 0; i < m.n; i++) {
        var o = i * 9, nx = X[o + 6], ny = X[o + 7], nz = X[o + 8];
        var yuz = ny * se + (-nx * sa + nz * ca) * ce;
        if (yuz < -0.12) continue;
        var isik = 0.42 * yumusa((toplam - 0.55) / 0.45);
        for (var j = 0; j < K; j++) {
          if (yan[j] <= 0) continue;
          var u = U[i * K + j], b = yan[j] * sinirla((0.2 + 0.75 * yan[j] - u) / 0.42, 0, 1);
          // Sinyal: kayıttan çıkıp yüzeyde ilerleyen ince halka
          var h = (t * 0.32 + j * 0.37) % 1.7; if (h < 1.1) { var q = (u - h) / 0.05; if (q * q < 6) b += yan[j] * (1 - h / 1.1) * 0.85 * Math.exp(-q * q); }
          if (b > isik) isik = b;
        }
        var s = sinirla(Math.round(isik * 4), 0, 4), d = yuz < 0.2 ? 0 : yuz < 0.55 ? 1 : 2, ix = m.yan[i] * 15 + d * 5 + s;
        var A = yansit(X[o], X[o + 1], X[o + 2]), B = yansit(X[o + 3], X[o + 4], X[o + 5]);
        (yol[ix] || (yol[ix] = new Path2D())).moveTo(A[0], A[1]); yol[ix].lineTo(B[0], B[1]);
      }
      k.lineCap = 'round';
      for (i = 0; i < 30; i++) {
        if (!yol[i]) continue;
        var is = i % 5, sirt = i >= 15, de = Math.floor(i / 5) % 3, al = [0.42, 0.78, 1][de] * (0.6 + is * 0.1) * (sirt ? 0.34 : 1);
        k.strokeStyle = RENK[is] + al.toFixed(3) + ')'; k.lineWidth = ((dar ? 1 : 1.5) + is * 0.2) * (sirt ? 0.7 : 1);
        k.stroke(yol[i]);
      }

      // Işığın ajanlara indiği yollar
      var sapUc = yansit(-0.36, -0.9, 0), ay = H - (dar ? 46 : 74), as = dar ? 30 : 48, aralik = dar ? W * 0.29 : Math.min(210, W * 0.2);
      AJAN.forEach(function (ad, i) {
        var x = W / 2 + (i - 1) * aralik, ortak = Math.max(yan[0], yan[1]), kendi = i === 1 ? yan[5] : 0, gu = Math.max(ortak, kendi);
        var y1 = ay - as / 2 - 6, y0 = sapUc[1], c1 = y0 + (y1 - y0) * 0.75;
        k.strokeStyle = 'rgba(126,170,196,' + (0.12 + 0.3 * gu).toFixed(3) + ')'; k.lineWidth = 1.25;
        k.beginPath(); k.moveTo(sapUc[0], y0); k.bezierCurveTo(sapUc[0], c1, x, y0 + (y1 - y0) * 0.2, x, y1); k.stroke();
        for (var q = 0; q < 2; q++) {
          var f = (t * 0.42 + q * 0.5 + i * 0.13) % 1; if (!t || gu < 0.05) break;
          var n = 1 - f, bx = n * n * n * sapUc[0] + 3 * n * n * f * sapUc[0] + 3 * n * f * f * x + f * f * f * x, by = n * n * n * y0 + 3 * n * n * f * c1 + 3 * n * f * f * (y0 + (y1 - y0) * 0.2) + f * f * f * y1;
          k.fillStyle = 'rgba(205,209,255,' + (gu * Math.sin(f * Math.PI)).toFixed(3) + ')'; k.beginPath(); k.arc(bx, by, dar ? 2 : 2.8, 0, 7); k.fill();
        }
        if (resim && resim[i].complete && resim[i].naturalWidth) { k.imageSmoothingEnabled = false; k.globalAlpha = 0.55 + 0.45 * gu; k.drawImage(resim[i], Math.round(x - as / 2), Math.round(ay - as / 2), as, as); k.globalAlpha = 1; }
        k.fillStyle = 'rgba(242,244,243,' + (0.66 + 0.34 * gu).toFixed(3) + ')'; k.font = '560 ' + (dar ? 12 : 15) + 'px ' + FON; k.textAlign = 'center'; k.textBaseline = 'alphabetic';
        k.fillText(ad[0], x, ay + as / 2 + (dar ? 14 : 22));
      });

      // Kayıt noktaları ve etiketleri
      var satir = [0, 0];
      KAYIT.forEach(function (ky, i) {
        var n = m.nokta[i], q = yansit(n[0], n[1], n[2]), o = yan[i], sira = satir[ky.yan]++;
        if (o <= 0.01) return;
        var r = (dar ? 3 : 4.5) * (0.6 + 0.4 * o);
        var gl = k.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 6); gl.addColorStop(0, 'rgba(205,209,255,' + (0.75 * o).toFixed(3) + ')'); gl.addColorStop(1, 'rgba(181,185,240,0)');
        k.fillStyle = gl; k.beginPath(); k.arc(q[0], q[1], r * 6, 0, 7); k.fill();
        k.fillStyle = 'rgba(255,255,255,' + o.toFixed(3) + ')'; k.beginPath(); k.arc(q[0], q[1], r, 0, 7); k.fill();
        var sol = ky.yan === 0, kx = sol ? (dar ? 16 : W * 0.5 - R * 1.16) : (dar ? W - 16 : W * 0.5 + R * 1.16), kyy = oy + R * ([-0.62, -0.06, 0.5][sira]) + (dar ? -4 : 0);
        k.textAlign = sol ? (dar ? 'left' : 'right') : (dar ? 'right' : 'left');
        k.globalAlpha = o;
        if (dar) { // dar ekranda yalnız tür adı, kenarda
          k.font = '560 12px ' + FON; k.fillStyle = '#cdd0f6'; k.fillText(ky.kim ? 'Kural' : ky.tur, kx, kyy);
          var gen = k.measureText(ky.kim ? 'Kural' : ky.tur).width, ux = sol ? kx + gen + 6 : kx - gen - 6;
          k.strokeStyle = 'rgba(181,185,240,.5)'; k.lineWidth = 1; k.beginPath(); k.moveTo(ux, kyy - 4); k.lineTo(q[0], q[1]); k.stroke();
        } else {
          k.font = '530 14px ' + FON; k.fillStyle = '#b5b9f0'; k.fillText(ky.tur, kx, kyy - 9);
          k.font = '600 17px ' + FON; k.fillStyle = '#f2f4f3'; k.fillText(ky.ad, kx, kyy + 13);
          var lx = kx + (sol ? 14 : -14), kir = lx + (sol ? 1 : -1) * Math.min(26, Math.abs(q[0] - lx) * 0.5);
          k.strokeStyle = 'rgba(181,185,240,.55)'; k.lineWidth = 1.25; k.beginPath(); k.moveTo(lx, kyy); k.lineTo(kir, kyy); k.lineTo(q[0], q[1]); k.stroke();
        }
        k.globalAlpha = 1;
      });
    }
    function adim(simdi) { gecen += Math.min(0.05, (simdi - basla) / 1000); basla = simdi; ciz(); kare = requestAnimationFrame(adim); }
    return {
      boyut: boyut,
      ilerle: function (q) { if (q === p) return; p = q; if (!kare) ciz(); },
      yukle: function () { resimler(); model(); },
      // Yalnız görünürken ve hareket açıkken kendi saatiyle çalışır.
      oyna: function (evet) {
        if (evet && !kare) { basla = performance.now(); kare = requestAnimationFrame(adim); }
        else if (!evet && kare) { cancelAnimationFrame(kare); kare = 0; }
      }
    };
  };
})();
