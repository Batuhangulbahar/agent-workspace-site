/* Etkileşim katmanı: yaylar, sürüklenebilir seçici, galeri, pano kaydırıcısı.
   Kural: hareket hep ekrandaki o anki değerden başlar, parmağın hızını devralır, her an tutulup çevrilebilir. */
(function () {
  'use strict';
  var kok = document.documentElement;
  var hareketli = function () { return kok.dataset.hareket === 'acik'; };
  var sinirla = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  // Sınırın ötesine çekildikçe direnç artar, sert durmaz.
  var lastik = function (tasma, boyut) { return (tasma * boyut * 0.55) / (boyut + 0.55 * Math.abs(tasma)); };
  // Bırakma hızından varış noktası (kaydırma yavaşlamasıyla aynı eğri).
  var ongor = function (hiz, d) { return (hiz / 1000) * d / (1 - d); };

  /* ---- Yay: response (sn) ve sönüm oranı ile ---- */
  function Yay(deger, ciz) { this.x = deger; this.v = 0; this.hedef = deger; this.ciz = ciz; this.kare = 0; }
  Yay.prototype.dur = function () { cancelAnimationFrame(this.kare); this.kare = 0; this.v = 0; };
  Yay.prototype.git = function (hedef, s) {
    s = s || {};
    var ben = this, w = 2 * Math.PI / (s.sure || 0.4), z = s.sonum || 1, son = performance.now();
    this.hedef = hedef;
    this.bitince = s.bitince;
    if (s.hiz !== undefined) this.v = s.hiz;
    cancelAnimationFrame(this.kare);
    if (!hareketli()) { this.x = hedef; this.v = 0; this.kare = 0; this.ciz(hedef); if (s.bitince) s.bitince(); return; }
    var hassas = s.hassas || 0.001;
    (function adim(simdi) {
      var dt = sinirla((simdi - son) / 1000, 0, 0.032) / 4;
      son = simdi;
      for (var i = 0; i < 4; i++) { ben.v += (-w * w * (ben.x - ben.hedef) - 2 * z * w * ben.v) * dt; ben.x += ben.v * dt; }
      if (Math.abs(ben.x - ben.hedef) < hassas && Math.abs(ben.v) < hassas * 20) {
        ben.x = ben.hedef; ben.v = 0; ben.kare = 0; ben.ciz(ben.x);
        if (ben.bitince) ben.bitince();
        return;
      }
      ben.ciz(ben.x);
      ben.kare = requestAnimationFrame(adim);
    })(son);
  };

  /* ---- İşaretçi hızı: son ~100 ms ---- */
  function Iz() { this.n = []; }
  Iz.prototype.ekle = function (x) { var t = performance.now(); this.n.push([t, x]); while (this.n.length > 2 && t - this.n[0][0] > 100) this.n.shift(); };
  Iz.prototype.hiz = function () {
    var a = this.n[0], b = this.n[this.n.length - 1];
    if (!a || b[0] - a[0] < 8 || performance.now() - b[0] > 80) return 0;
    return (b[1] - a[1]) / (b[0] - a[0]) * 1000;
  };

  /* ---- Sürüklenebilir seçici ----
     konum: 0..n-1 arası kesirli değer. s.tut / s.surukle / s.birak / s.sec dışarıya haber verir. */
  function Secici(el, s) {
    var dugmeler = [].slice.call(el.querySelectorAll('button')), top = el.querySelector('.secici-top'), n = dugmeler.length;
    var api = { n: n, goster: goster }, secili = -1, konum = 0;
    function goster(k) {
      konum = k;
      var gen = top.offsetWidth, g = k;
      if (k < 0) g = lastik(k * gen, gen) / gen;
      if (k > n - 1) g = n - 1 + lastik((k - n + 1) * gen, gen) / gen;
      top.style.transform = 'translateX(' + g * 100 + '%)';
      var i = sinirla(Math.round(k), 0, n - 1);
      if (i !== secili) { secili = i; dugmeler.forEach(function (d, j) { d.setAttribute('aria-pressed', String(j === i)); }); }
    }
    dugmeler.forEach(function (d, i) { d.addEventListener('click', function () { if (!el._surukle) s.sec(i); }); });

    var bas = null, iz;
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var r = top.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right) return; // topuz dışı: normal dokunma
      bas = { x: e.clientX, konum: s.konum ? s.konum() : konum, basladi: false, id: e.pointerId };
      iz = new Iz(); iz.ekle(e.clientX);
      el.classList.add('basili');
    });
    window.addEventListener('pointermove', function (e) {
      if (!bas || e.pointerId !== bas.id) return;
      iz.ekle(e.clientX);
      var fark = e.clientX - bas.x;
      if (!bas.basladi) {
        if (Math.abs(fark) < 8) return;
        bas.basladi = true; bas.x = e.clientX; bas.konum = s.konum ? s.konum() : konum; fark = 0; el._surukle = true;
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* yok say */ }
        if (s.tut) s.tut();
      }
      s.surukle(bas.konum + fark / top.offsetWidth);
    });
    function bitir(e) {
      if (!bas || e.pointerId !== bas.id) return;
      var b = bas; bas = null; el.classList.remove('basili');
      if (!b.basladi) return;
      var hiz = e.type === 'pointercancel' ? 0 : iz.hiz() / top.offsetWidth;
      var simdi = s.konum ? s.konum() : konum;
      s.birak(sinirla(Math.round(simdi + ongor(hiz, 0.99)), 0, n - 1), hiz);
      setTimeout(function () { el._surukle = false; }, 0);
    }
    window.addEventListener('pointerup', bitir);
    window.addEventListener('pointercancel', bitir);
    goster(0);
    return api;
  }

  /* ---- Pano: aynı seçici, gerçek uygulama karelerini ileri geri sarar ---- */
  (function () {
    var el = document.getElementById('pano-secici'), resim = document.getElementById('pano-resim');
    if (!el) return;
    var DURAK = [0, 4, 9, 20], ADET = 21, kareler = [], gorunen = 0;
    var metinler = [].slice.call(document.querySelectorAll('#pano-metin p'));
    var ad = function (i) { return 'medya/pano/' + String(i).padStart(2, '0') + '.webp'; };
    var gor = new IntersectionObserver(function (g) {
      if (!g[0].isIntersecting) return;
      gor.disconnect();
      for (var i = 0; i < ADET; i++) { kareler[i] = new Image(); kareler[i].src = ad(i); }
    }, { rootMargin: '800px' });
    gor.observe(resim);

    function ciz(k) {
      secici.goster(k);
      var p = sinirla(k, 0, 3), a = Math.min(2, Math.floor(p));
      resim.style.setProperty('--p', p / 3); // telefonda görünen sütunu kaydırır
      var kare = Math.round(DURAK[a] + (DURAK[a + 1] - DURAK[a]) * (p - a));
      if (kare !== gorunen && (!kareler[kare] || kareler[kare].complete)) { gorunen = kare; resim.src = ad(kare); }
      else if (kare !== gorunen) { var bekle = kare; kareler[kare].addEventListener('load', function () { if (Math.round(yay.x) === Math.round(k)) { gorunen = bekle; resim.src = ad(bekle); } }, { once: true }); }
      var i = Math.round(p);
      metinler.forEach(function (m, j) { m.classList.toggle('acik', j === i); m.setAttribute('aria-hidden', String(j !== i)); });
    }
    var yay = new Yay(0, ciz);
    var secici = Secici(el, {
      konum: function () { return yay.x; },
      tut: function () { yay.dur(); },
      surukle: function (k) { yay.x = k; ciz(k); },
      birak: function (i, hiz) { yay.git(i, { hiz: hiz, sonum: 0.85, sure: 0.4 }); },
      // Dokunulunca aradaki kareler okunabilsin diye biraz daha yavaş.
      sec: function (i) { yay.git(i, { sure: 0.9 }); }
    });
    ciz(0);
  })();

  /* ---- Galeri: yerli kaydırma + fareyle sürükleme + seçici ---- */
  (function () {
    var kap = document.getElementById('galeri');
    if (!kap) return;
    var ray = kap.firstElementChild, kartlar = [].slice.call(ray.children), n = kartlar.length;
    var geri = document.getElementById('galeri-geri'), ileri = document.getElementById('galeri-ileri');
    var adim = function () { return kartlar[1].offsetLeft - kartlar[0].offsetLeft; };
    var konum = function () { return yay.kare || surukleniyor ? yay.x : kap.scrollLeft / adim(); };
    var surukleniyor = false;
    function yerlestir(k) {
      var a = adim(), px = k * a, son = (n - 1) * a;
      kap.scrollLeft = sinirla(px, 0, son);
      var tasma = px < 0 ? px : px > son ? px - son : 0;
      ray.style.transform = tasma ? 'translateX(' + -lastik(tasma, kap.clientWidth) + 'px)' : '';
      durum(k);
    }
    function durum(k) {
      secici.goster(k);
      var i = sinirla(Math.round(k), 0, n - 1);
      geri.disabled = i === 0; ileri.disabled = i === n - 1;
    }
    var yay = new Yay(0, yerlestir);
    function git(i, s) {
      s = s || {};
      if (!yay.kare && !surukleniyor) yay.x = kap.scrollLeft / adim();
      kap.classList.add('elde');
      s.bitince = function () { kap.classList.remove('elde'); };
      yay.git(sinirla(i, 0, n - 1), s);
    }
    function birak() { if (yay.kare) { yay.dur(); kap.classList.remove('elde'); } }
    var hedef = function () { return yay.kare ? yay.hedef : Math.round(kap.scrollLeft / adim()); };

    var secici = Secici(document.getElementById('galeri-secici'), {
      konum: konum,
      tut: function () { yay.x = konum(); yay.dur(); surukleniyor = true; kap.classList.add('elde'); },
      surukle: function (k) { yay.x = k; yerlestir(k); },
      birak: function (i, hiz) { surukleniyor = false; git(i, { hiz: hiz, sonum: 0.85, sure: 0.4 }); },
      sec: function (i) { git(i, { sure: 0.5 }); }
    });
    geri.addEventListener('click', function () { git(hedef() - 1, { sure: 0.5 }); });
    ileri.addEventListener('click', function () { git(hedef() + 1, { sure: 0.5 }); });
    kap.addEventListener('scroll', function () { if (!yay.kare && !surukleniyor) durum(kap.scrollLeft / adim()); }, { passive: true });
    kap.addEventListener('wheel', birak, { passive: true });
    kap.addEventListener('touchstart', birak, { passive: true });
    window.addEventListener('resize', function () { durum(kap.scrollLeft / adim()); });

    // Dokunmatikte tarayıcının kendi kaydırması zaten doğru; sürükleme yalnız fare için.
    var bas = null, iz;
    kap.addEventListener('dragstart', function (e) { e.preventDefault(); });
    kap.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button) return;
      var simdi = konum(); yay.dur(); yay.x = simdi;
      bas = { x: e.clientX, konum: simdi, basladi: false }; iz = new Iz(); iz.ekle(e.clientX);
    });
    window.addEventListener('pointermove', function (e) {
      if (!bas) return;
      iz.ekle(e.clientX);
      if (!bas.basladi) {
        if (Math.abs(e.clientX - bas.x) < 6) return;
        bas.basladi = true; bas.x = e.clientX; surukleniyor = true; kap.classList.add('elde', 'tutuldu');
      }
      yay.x = bas.konum - (e.clientX - bas.x) / adim();
      yerlestir(yay.x);
    });
    function bitir() {
      if (!bas) return;
      var b = bas; bas = null; surukleniyor = false; kap.classList.remove('tutuldu');
      if (!b.basladi) { if (kap.classList.contains('elde')) git(Math.round(yay.x)); return; }
      var hiz = -iz.hiz() / adim();
      // Bir savuruş en çok bir kart ilerletir; hedef, hızın götüreceği yere göre seçilir.
      var ilk = Math.round(b.konum), varis = yay.x + ongor(hiz, 0.998);
      git(sinirla(Math.round(varis), ilk - 1, ilk + 1), { hiz: hiz, sonum: 0.85, sure: 0.4 });
    }
    window.addEventListener('pointerup', bitir);
    window.addEventListener('pointercancel', bitir);
    durum(0);
  })();

  /* ---- Kurulum: Windows / Linux ---- */
  (function () {
    var el = document.getElementById('kurulum-secici');
    if (!el) return;
    var paneller = [document.getElementById('kur-windows'), document.getElementById('kur-linux')];
    function ac(i) { paneller.forEach(function (p, j) { p.hidden = i !== j; }); }
    var yay = new Yay(0, function (k) { secici.goster(k); });
    var secici = Secici(el, {
      konum: function () { return yay.x; },
      tut: function () { yay.dur(); },
      surukle: function (k) { yay.x = k; secici.goster(k); },
      birak: function (i, hiz) { yay.git(i, { hiz: hiz, sonum: 0.85, sure: 0.35 }); ac(i); },
      sec: function (i) { yay.git(i, { sure: 0.35 }); ac(i); }
    });
    var linux = /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) ? 1 : 0;
    yay.x = linux; secici.goster(linux); ac(linux);
    [].forEach.call(document.querySelectorAll('[data-kurulum]'), function (a) {
      a.addEventListener('click', function () { var i = Number(a.dataset.kurulum); yay.git(i, { sure: 0.35 }); ac(i); });
    });
  })();

  /* ---- Videolar: yalnız görünürken ve hareket açıkken oynar ---- */
  var videolar = [].slice.call(document.querySelectorAll('video'));
  function oynat(v) {
    if (hareketli() && v._gorunur) { var p = v.play(); if (p) p.catch(function () { /* tarayıcı izin vermedi */ }); }
    else v.pause();
  }
  var vg = new IntersectionObserver(function (g) { g.forEach(function (x) { x.target._gorunur = x.isIntersecting; oynat(x.target); }); }, { threshold: 0.35 });
  videolar.forEach(function (v) { vg.observe(v); });

  /* ---- Hareket düğmesi: sistemde animasyon kapalıysa da kullanıcı açabilir ---- */
  var hd = [].slice.call(document.querySelectorAll('[data-hareket-dugme]'));
  function yaz() {
    hd.forEach(function (d) {
      var t = hareketli() ? 'Hareketi durdur' : 'Hareketi aç', y = d.querySelector('span');
      if (y) y.textContent = t; else d.setAttribute('aria-label', t);
    });
    videolar.forEach(oynat);
  }
  hd.forEach(function (d) {
    d.hidden = false;
    d.addEventListener('click', function () {
      kok.dataset.hareket = hareketli() ? 'kapali' : 'acik';
      try { localStorage.setItem('aw-hareket', kok.dataset.hareket); } catch (_) { /* yok say */ }
      yaz();
    });
  });
  yaz();

  /* ---- Telefon menüsü ---- */
  (function () {
    var d = document.getElementById('menu-dugme'), m = document.getElementById('menu');
    function ayarla(acik, odak) {
      d.setAttribute('aria-expanded', String(acik)); d.setAttribute('aria-label', acik ? 'Menüyü kapat' : 'Menüyü aç');
      m.classList.toggle('acik', acik); m.inert = !acik;
      if (odak) d.focus();
    }
    var acikMi = function () { return m.classList.contains('acik'); };
    d.addEventListener('click', function () { ayarla(!acikMi()); });
    m.addEventListener('click', function (e) { if (e.target.closest('a')) ayarla(false); });
    document.addEventListener('pointerdown', function (e) { if (acikMi() && !m.contains(e.target) && !d.contains(e.target)) ayarla(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && acikMi()) ayarla(false, true); });
    ayarla(false);
  })();
})();
