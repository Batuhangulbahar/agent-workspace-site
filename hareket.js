/* Etkileşim katmanı: gezilebilir ofis, kaydırmaya bağlı film, sürüklenebilir seçici, kurulum.
   Kural: film kaydırma konumunun saf fonksiyonudur, kendi saati yoktur; durunca durur, geri kaydırınca geri gider.
   Kaydırma hiç kilitlenmez. Yaylar o anki değerden başlar, parmağın hızını devralır, her an kesilebilir. */
(function () {
  'use strict';
  var kok = document.documentElement;
  var hareketli = function () { return kok.dataset.hareket === 'acik'; };
  var sinirla = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var karis = function (a, b, t) { return a + (b - a) * t; };
  var yumusa = function (t) { t = sinirla(t, 0, 1); return t * t * (3 - 2 * t); };
  // Sınırın ötesine çekildikçe direnç artar, sert durmaz.
  var lastik = function (tasma, boyut) { return (tasma * boyut * 0.55) / (boyut + 0.55 * Math.abs(tasma)); };
  // Ekrandaki taşmadan parmağın gerçek yolu: yarıda tutulunca sıçrama olmasın.
  var tersLastik = function (f, boyut) { return f * boyut / (0.55 * Math.max(1, boyut - Math.abs(f))); };
  // Bırakma hızından varış noktası (kaydırma yavaşlamasıyla aynı eğri).
  var ongor = function (hiz, d) { return (hiz / 1000) * d / (1 - d); };

  /* ---- Yay: response (sn) ve sönüm oranı ile ---- */
  function Yay(deger, ciz) { this.x = deger; this.v = 0; this.hedef = deger; this.ciz = ciz; this.kare = 0; }
  Yay.prototype.dur = function () { cancelAnimationFrame(this.kare); this.kare = 0; this.v = 0; };
  Yay.prototype.git = function (hedef, s) {
    s = s || {};
    var ben = this, w = 2 * Math.PI / (s.sure || 0.4), z = s.sonum || 1, son = performance.now();
    this.hedef = hedef;
    if (s.hiz !== undefined) this.v = s.hiz;
    cancelAnimationFrame(this.kare);
    if (!hareketli()) { this.x = hedef; this.v = 0; this.kare = 0; this.ciz(hedef); return; }
    var hassas = s.hassas || 0.001;
    (function adim(simdi) {
      // Kare düşse de süre gerçek kalsın: geçen zaman 4 ms'lik adımlara bölünür.
      var dt = sinirla((simdi - son) / 1000, 0, 0.1), n = Math.max(1, Math.ceil(dt / 0.004));
      dt /= n; son = simdi;
      for (var i = 0; i < n; i++) { ben.v += (-w * w * (ben.x - ben.hedef) - 2 * z * w * ben.v) * dt; ben.x += ben.v * dt; }
      if (Math.abs(ben.x - ben.hedef) < hassas && Math.abs(ben.v) < hassas * 20) {
        ben.x = ben.hedef; ben.v = 0; ben.kare = 0; ben.ciz(ben.x);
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
    var secili = -1;
    function goster(k) {
      var gen = top.offsetWidth || 1, g = k;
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
      bas = { x: e.clientX, konum: 0, basladi: false, id: e.pointerId };
      iz = new Iz(); iz.ekle(e.clientX);
      el.classList.add('basili');
    });
    window.addEventListener('pointermove', function (e) {
      if (!bas || e.pointerId !== bas.id) return;
      iz.ekle(e.clientX);
      if (!bas.basladi) {
        if (Math.abs(e.clientX - bas.x) < 8) return;
        bas.basladi = true; bas.x = e.clientX; bas.konum = s.konum(); el._surukle = true;
        try { el.setPointerCapture(e.pointerId); } catch (_) { /* yok say */ }
        s.tut();
      }
      bas.son = bas.konum + (e.clientX - bas.x) / top.offsetWidth;
      s.surukle(bas.son);
    });
    function bitir(e) {
      if (!bas || e.pointerId !== bas.id) return;
      var b = bas; bas = null; el.classList.remove('basili');
      if (!b.basladi) return;
      var hiz = e.type === 'pointercancel' ? 0 : iz.hiz() / top.offsetWidth;
      s.birak(sinirla(Math.round(b.son + ongor(hiz, 0.99)), 0, n - 1), hiz, b.son);
      setTimeout(function () { el._surukle = false; }, 0);
    }
    window.addEventListener('pointerup', bitir);
    window.addEventListener('pointercancel', bitir);
    goster(0);
    return { goster: goster };
  }

  /* ---- Ofis haritası ----
     Kamera üç bağımsız yay: tx, ty (px) ve s (ölçek). Dururken bütün ofis .alan kutusuna sığar;
     yaklaşınca sahnenin tamamını kaplar. Oda, bakılan noktadan bulunur. */
  var ofis = (function () {
    var sahne = document.getElementById('ofis'), kap = document.getElementById('harita-kap'), icerik = sahne.querySelector('.ofis-ic');
    var harita = document.getElementById('harita'), alan = kap.querySelector('.alan');
    var karsila = sahne.querySelector('.karsila');
    var levhalar = [].slice.call(sahne.querySelectorAll('.levha')), izler = [].slice.call(sahne.querySelectorAll('.oda-iz'));
    var oda = document.getElementById('odalar'), dugmeler = [].slice.call(oda.querySelectorAll('button')), top = oda.querySelector('.odalar-top');
    var arti = document.getElementById('yakinlas'), eksi = document.getElementById('uzaklas');
    var W = 960, H = 720;
    // Odalar ve yaklaşınca çerçevelenen yer: x, y, genişlik, yükseklik (harita pikseli)
    var ODA = [[0, 0, 640, 720], [640, 0, 320, 280], [640, 280, 320, 240], [640, 520, 320, 200]];
    var ODAK = [[290, 26, 360, 330], [640, 0, 320, 290], [640, 280, 320, 240], [640, 506, 320, 214]];
    var EN_COK = 3.2;
    var dar = matchMedia('(max-width:60rem)');
    // Büyütülen video kareyi düşürüyor. Kare tuvale çizilir (uygulamanın pikselinin iki katı), kamera yalnız onu oynatır.
    (function () {
      var v = harita.querySelector('video'), t = document.createElement('canvas'), c = t.getContext('2d'), sirada = false;
      t.width = 1536; t.height = 1152;
      t.setAttribute('role', 'img'); t.setAttribute('aria-label', v.getAttribute('aria-label'));
      harita.insertBefore(t, v.nextSibling);
      function kare() {
        sirada = false;
        if (v.readyState >= 2) c.drawImage(v, 0, 0, t.width, t.height);
        if (!v.paused) bekle();
      }
      function bekle() {
        if (sirada) return;
        sirada = true;
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(kare); else requestAnimationFrame(kare);
      }
      v.addEventListener('playing', bekle);
    })();
    var ipucu = document.getElementById('ipucu');
    var secili = -1, enAz = 1, kutu = {}, tutulan = null;
    var yx = new Yay(0, ciz), yy = new Yay(0, ciz), ys = new Yay(1, function () { if (tutulan) tasi(); else ciz(); });

    function olc() {
      var k = kap.getBoundingClientRect(), a = alan.getBoundingClientRect();
      kutu = { w: k.width, h: k.height, l: a.left - k.left, t: a.top - k.top, r: a.right - k.left, b: a.bottom - k.top };
      var sig = Math.min((kutu.r - kutu.l) / W, (kutu.b - kutu.t) / H);
      // Telefonda bütün ofis okunmaz; okunur bir parçayla başlanır.
      enAz = dar.matches ? Math.max(kutu.h / H, kutu.w / W, 0.62) : sig;
      // Kumanda, duran ofisin kenarlarıyla hizalı durur.
      var a0 = kutu.r - kutu.l, g = Math.min(a0, Math.max(W * enAz, 690)), kum = sahne.querySelector('.kumanda').style;
      kum.left = dar.matches ? '' : kutu.l + (a0 - g) / 2 + 'px';
      kum.right = dar.matches ? '' : kutu.w - kutu.r + (a0 - g) / 2 + 'px';
      ipucu.style.left = (kutu.l + kutu.r) / 2 + 'px';
      ipucu.style.top = dar.matches ? kutu.b - 36 + 'px' : (kutu.t + kutu.b + H * enAz) / 2 + 'px'; // masaüstünde haritanın alt kenarında
    }
    // Haritanın görünmesi gereken bölge. Yaklaştıkça sağ kenara dayanır; telefonda levhanın üstünde kalır.
    function bolge(s) {
      var p = sinirla((s / enAz - 1) / 0.3, 0, 1), b = kutu.b;
      if (dar.matches && secili >= 0) b -= levhalar[secili].offsetHeight + 12;
      return { l: kutu.l, t: dar.matches ? kutu.t : kutu.t - 12 * p, r: kutu.r + (kutu.w - kutu.r) * p, b: b, w: kutu.w, h: kutu.h };
    }
    function sinir(a, z, boy) { var o = (a + z - boy) / 2; return boy <= z - a ? [o, o] : [z - boy, a]; }
    function sinirlar(s) { var b = bolge(s); return { x: sinir(b.l, b.r, W * s), y: sinir(b.t, b.b, H * s), b: b }; }
    var bandla = function (v, s, boy) { return v < s[0] ? s[0] + lastik(v - s[0], boy) : v > s[1] ? s[1] + lastik(v - s[1], boy) : v; };
    var ham = function (v, s, boy) { return v < s[0] ? s[0] + tersLastik(v - s[0], boy) : v > s[1] ? s[1] + tersLastik(v - s[1], boy) : v; };

    function ciz() {
      var s = ys.x, p = sinirla((s / enAz - 1) / 0.35, 0, 1);
      harita.style.transform = 'translate(' + yx.x + 'px,' + yy.x + 'px) scale(' + s + ')';
      harita.classList.toggle('piksel', s >= 1.4);
      sahne.style.setProperty('--p', dar.matches ? 0 : p.toFixed(3));
      var yakin = p > 0.55 && !dar.matches;
      if (yakin !== sahne.classList.contains('yakin')) { sahne.classList.toggle('yakin', yakin); karsila.inert = yakin; }
      arti.disabled = s >= EN_COK - 0.01; eksi.disabled = s <= enAz * 1.01;
    }

    var ty = new Yay(0, topCiz), tw = new Yay(80, topCiz);
    function topCiz() { top.style.transform = 'translateX(' + ty.x + 'px)'; top.style.width = tw.x + 'px'; }
    function odaYaz(i) {
      if (i === secili) return;
      var ilk = secili < 0;
      secili = i;
      levhalar.forEach(function (l, j) { l.classList.toggle('acik', j === i); l.inert = j !== i; });
      izler.forEach(function (l, j) { l.classList.toggle('acik', j === i); });
      dugmeler.forEach(function (d, j) { d.setAttribute('aria-pressed', String(j === i)); });
      top.classList.toggle('acik', i >= 0);
      if (i < 0) return;
      var d = dugmeler[i];
      if (ilk) { ty.dur(); tw.dur(); ty.x = d.offsetLeft; tw.x = d.offsetWidth; topCiz(); }
      else { ty.git(d.offsetLeft, { sure: 0.38, hassas: 0.1 }); tw.git(d.offsetWidth, { sure: 0.38, hassas: 0.1 }); }
    }
    function hangiOda(x, y) {
      for (var i = 0; i < ODA.length; i++) { var o = ODA[i]; if (x >= o[0] && x < o[0] + o[2] && y >= o[1] && y < o[1] + o[3]) return i; }
      return -1;
    }
    // Animasyon kapalıyken kayma yerine kısa bir solma.
    function yumusat() { if (!hareketli() && harita.animate) harita.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); }

    /* Kamerayı bir hedefe götür. Hedef sınıra takılırsa yay sertleşir ve hafifçe seker,
       takılmazsa hız kendi yavaşlama eğrisiyle söner. */
    function gotur(s, x, y, v) {
      if (s < enAz * 1.12) s = enAz;
      s = sinirla(s, enAz, EN_COK);
      var c = sinirlar(s), hx = sinirla(x, c.x[0], c.x[1]), hy = sinirla(y, c.y[0], c.y[1]);
      v = v || {};
      function eksen(yay, hedef, istenen, hiz) {
        var firlat = Math.abs(hiz || 0) > 60;
        if (firlat && Math.abs(hedef - istenen) < 0.5) yay.git(hedef, { hiz: hiz, sure: Math.PI / 2, hassas: 0.2 });
        else yay.git(hedef, { hiz: hiz, sure: firlat ? 0.5 : v.sure || 0.6, sonum: firlat ? 0.86 : 1, hassas: 0.1 });
      }
      if (s > enAz) ipucu.classList.add('gitti');
      if (!v.sessiz) yumusat();
      eksen(yx, hx, x, v.x); eksen(yy, hy, y, v.y);
      ys.git(s, { sure: v.sure || 0.6, hassas: 0.0004 });
    }
    function odayaGit(i, sure) {
      odaYaz(i);
      var o = ODAK[i], b = bolge(9);
      var s = sinirla(Math.min((b.r - b.l) / o[2], (b.b - b.t) / o[3]) * 0.98, enAz * 1.3, EN_COK);
      gotur(s, (b.l + b.r) / 2 - (o[0] + o[2] / 2) * s, (b.t + b.b) / 2 - (o[1] + o[3] / 2) * s, { sure: sure || 0.75 });
    }
    function butunOfis(sure) {
      odaYaz(-1);
      // Telefonda açılış, ajanların toplandığı sağ yarıya bakar.
      gotur(enAz, kutu.w / 2 - 610 * enAz, kutu.h / 2 - 380 * enAz, { sure: sure || 0.7 });
    }
    // Bakılan yer hangi odaysa levha onu anlatır.
    function odaBul(s, x, y) {
      if (s < enAz * 1.12) { odaYaz(-1); return; }
      var b = bolge(s), c = sinirlar(s);
      x = sinirla(x, c.x[0], c.x[1]); y = sinirla(y, c.y[0], c.y[1]);
      var i = hangiOda(sinirla(((b.l + b.r) / 2 - x) / s, 0, W - 1), sinirla(((b.t + b.b) / 2 - y) / s, 0, H - 1));
      odaYaz(i);
    }
    // Bir noktayı yerinde tutarak yakınlaş (kare: anında, tekerlek için).
    function yakinlas(kat, px, py, sure) {
      var b = bolge(ys.hedef);
      if (px === undefined) { px = (b.l + b.r) / 2; py = (b.t + b.b) / 2; }
      var s0 = ys.hedef, x0 = yx.kare ? yx.hedef : yx.x, y0 = yy.kare ? yy.hedef : yy.x, s = sinirla(s0 * kat, enAz, EN_COK);
      if (s < enAz * 1.12 && kat < 1) { butunOfis(); return; }
      var x = px - (px - x0) / s0 * s, y = py - (py - y0) / s0 * s;
      odaBul(s, x, y);
      gotur(s, x, y, { sure: sure || 0.45, sessiz: sure === 0.2 });
    }

    /* ---- Tutma, savurma, iki parmakla yakınlaşma ---- */
    var parmak = new Map(), ix, iy;
    function orta() {
      var n = [], x = 0, y = 0;
      parmak.forEach(function (p) { n.push(p); x += p.x; y += p.y; });
      return { x: x / n.length, y: y / n.length, d: n.length > 1 ? Math.hypot(n[0].x - n[1].x, n[0].y - n[1].y) : 0 };
    }
    function kavra() { // tutulan harita noktasını sabitle
      var c = sinirlar(ys.x), o = orta();
      yx.dur(); yy.dur();
      tutulan = { mx: (o.x - ham(yx.x, c.x, kutu.w)) / ys.x, my: (o.y - ham(yy.x, c.y, kutu.h)) / ys.x, d: o.d, s: ys.x };
    }
    function tasi() {
      var o = orta(), c = sinirlar(ys.x);
      yx.x = bandla(o.x - tutulan.mx * ys.x, c.x, kutu.w);
      yy.x = bandla(o.y - tutulan.my * ys.x, c.y, kutu.h);
      ciz();
    }
    var bas = null, gosterilenOda = -1;
    function yer(e) { var k = kap.getBoundingClientRect(); return { x: e.clientX - k.left, y: e.clientY - k.top }; }
    function isaretle(i) { if (i === gosterilenOda) return; gosterilenOda = i; izler.forEach(function (z, j) { z.classList.toggle('uzerinde', j === i); }); }

    kap.addEventListener('dragstart', function (e) { e.preventDefault(); });
    kap.addEventListener('pointerdown', function (e) {
      if (e.button || e.target.closest('.levha')) return;
      var y = yer(e);
      parmak.set(e.pointerId, y);
      if (parmak.size === 1) {
        // Hareket eden kamera dokunulduğu anda durur ve elde kalır.
        bas = { x: y.x, y: y.y, basladi: false, ucuyordu: Math.hypot(yx.v, yy.v) > 120 };
        yx.dur(); yy.dur(); ys.dur();
        ix = new Iz(); iy = new Iz(); ix.ekle(y.x); iy.ekle(y.y);
        if (e.pointerType !== 'mouse') isaretle(hangiOda((y.x - yx.x) / ys.x, (y.y - yy.x) / ys.x));
      } else { ys.dur(); bas.basladi = true; isaretle(-1); kavra(); }
    });
    window.addEventListener('pointermove', function (e) {
      if (!parmak.has(e.pointerId)) return;
      var y = yer(e);
      parmak.set(e.pointerId, y);
      if (!bas.basladi) {
        if (Math.hypot(y.x - bas.x, y.y - bas.y) < 7) return;
        bas.basladi = true; ipucu.classList.add('gitti');
        try { kap.setPointerCapture(e.pointerId); } catch (_) { /* yok say */ }
        kap.classList.add('tutuldu'); isaretle(-1);
        kavra();
        // Bütün ofisi tutan, onu eline almış olur: harita tutulan noktadan büyür.
        if (!dar.matches && ys.x < enAz * 1.12) ys.git(Math.min(enAz * 1.75, EN_COK), { sure: 0.5, hassas: 0.0004 });
      }
      var o = orta();
      ix.ekle(o.x); iy.ekle(o.y);
      if (tutulan.d && o.d) {
        var s = tutulan.s * o.d / tutulan.d;
        // Yakınlık sınırında da direnç var.
        ys.x = s > EN_COK ? EN_COK * Math.pow(s / EN_COK, 0.3) : s < enAz ? enAz * Math.pow(s / enAz, 0.3) : s;
      }
      tasi();
    });
    function birak(e) {
      if (!parmak.has(e.pointerId)) return;
      var y = parmak.get(e.pointerId);
      parmak.delete(e.pointerId);
      if (parmak.size) { ix = new Iz(); iy = new Iz(); kavra(); return; }
      kap.classList.remove('tutuldu'); isaretle(-1);
      var b = bas; bas = null; tutulan = null;
      if (!b.basladi) {
        if (e.type === 'pointerup' && !b.ucuyordu) {
          var i = hangiOda((y.x - yx.x) / ys.x, (y.y - yy.x) / ys.x);
          if (i >= 0 && i !== secili) { odayaGit(i); return; }
        }
        gotur(ys.x, yx.x, yy.x, { sessiz: true, sure: 0.4 });
        return;
      }
      var iptal = e.type === 'pointercancel', vx = iptal ? 0 : ix.hiz(), vy = iptal ? 0 : iy.hiz();
      var s = ys.kare ? ys.hedef : ys.x;
      // Ölçek hâlâ büyüyorsa varış, tutulan noktaya göre son ölçekte hesaplanır.
      var x = y.x - (y.x - yx.x) / ys.x * s, yk = y.y - (y.y - yy.x) / ys.x * s;
      if (hareketli()) { x += ongor(vx, 0.996); yk += ongor(vy, 0.996); } else { vx = vy = 0; }
      odaBul(s, x, yk);
      gotur(s, x, yk, { x: vx, y: vy, sessiz: true, sure: 0.5 });
    }
    window.addEventListener('pointerup', birak);
    window.addEventListener('pointercancel', birak);
    kap.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || parmak.size) return;
      if (e.target.closest('.levha')) { isaretle(-1); return; }
      var y = yer(e);
      isaretle(hangiOda((y.x - yx.x) / ys.x, (y.y - yy.x) / ys.x));
    });
    kap.addEventListener('pointerleave', function () { if (!parmak.size) isaretle(-1); });
    // Düz tekerlek sayfayı kaydırır; Ctrl + tekerlek (dokunmatik yüzeyde kıstırma) haritaya yakınlaşır.
    kap.addEventListener('wheel', function (e) {
      if (!e.ctrlKey || e.target.closest('.levha')) return;
      e.preventDefault();
      var y = yer(e);
      yakinlas(Math.exp(-sinirla(e.deltaY, -60, 60) * 0.009), y.x, y.y, 0.2);
    }, { passive: false });
    // Escape, odak haritada da oda düğmelerinde de olsa bütün ofise döner.
    sahne.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || (secili < 0 && ys.hedef < enAz * 1.12)) return;
      var d = dugmeler[secili]; butunOfis();
      if (d && e.target.closest('.levha')) d.focus({ preventScroll: true });
    });
    kap.addEventListener('keydown', function (e) {
      if (e.target !== kap || e.ctrlKey || e.metaKey || e.altKey) return;
      var yon = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (yon && (ys.hedef >= enAz * 1.12 || dar.matches)) {
        e.preventDefault();
        var x = (yx.kare ? yx.hedef : yx.x) + yon[0] * 140, y = (yy.kare ? yy.hedef : yy.x) + yon[1] * 140;
        odaBul(ys.hedef, x, y); gotur(ys.hedef, x, y, { sessiz: true, sure: 0.4 });
      } else if (e.key === '+' || e.key === '=') { e.preventDefault(); yakinlas(1.5); }
      else if (e.key === '-') { e.preventDefault(); yakinlas(1 / 1.5); }
    });

    dugmeler.forEach(function (d, i) { d.addEventListener('click', function () { odayaGit(i); }); });
    arti.addEventListener('click', function () { yakinlas(1.5); });
    eksi.addEventListener('click', function () { yakinlas(1 / 1.5); });
    levhalar.forEach(function (l) {
      l.querySelector('.levha-kapat').addEventListener('click', function () { var d = dugmeler[Math.max(0, secili)]; butunOfis(); d.focus({ preventScroll: true }); });
    });
    // Oda açıkken sayfa kaydırılırsa kamera geri çekilir, anlatım devam eder.
    var girisY = 0;
    window.addEventListener('scroll', function () {
      if (dar.matches || kok.dataset.film !== 'var') return;
      if (ys.hedef < enAz * 1.12) girisY = window.scrollY;
      else if (!parmak.size && Math.abs(window.scrollY - girisY) > 70) butunOfis(0.55);
    }, { passive: true });

    /* Video: ofis ekrandayken ve kararmamışken oynar */
    var video = harita.querySelector('video'), ekranda = false, parlak = 1;
    function oynat() {
      if (hareketli() && ekranda && parlak > 0) { var p = video.play(); if (p) p.catch(function () { /* tarayıcı izin vermedi */ }); }
      else video.pause();
    }
    new IntersectionObserver(function (g) { ekranda = g[g.length - 1].isIntersecting; oynat(); }, { threshold: 0.1 }).observe(kap);
    // Film ofisi buradan karartır: 1 açık, 0 görünmez.
    function parlaklik(o) {
      if (o === parlak) return;
      var once = parlak > 0; parlak = o;
      icerik.style.opacity = o === 1 ? '' : o; icerik.style.visibility = o > 0 ? '' : 'hidden';
      if (once !== o > 0) oynat();
    }

    // Boyut değişince kamera aynı yere yeniden kurulur, araya animasyon girmez.
    function kur() {
      olc();
      [yx, yy, ys].forEach(function (y) { y.dur(); });
      var i = secili, m = kok.dataset.hareket;
      kok.dataset.hareket = 'kapali';
      secili = -2;
      if (i >= 0) odayaGit(i); else butunOfis();
      kok.dataset.hareket = m;
    }
    var genislik = 0, yukseklik = 0;
    new ResizeObserver(function () {
      var g = kap.clientWidth, y = kap.clientHeight;
      if (g === genislik && y === yukseklik) return;
      genislik = g; yukseklik = y; kur();
    }).observe(kap);
    kur();
    return { parlaklik: parlaklik, oynat: oynat, metin: function (o) { karsila.style.setProperty('--metin', o); } };
  })();

  /* ---- Film ---- */
  var film = (function () {
    var kap = document.getElementById('film'), sahne = kap.querySelector('.sahne'), pencere = kap.querySelector('.pencere'), ray = kap.querySelector('.ray'), giris = document.getElementById('ofis');
    var vuruslar = [].slice.call(kap.querySelectorAll('.vurus'));
    var kat = {}, tuval = kap.querySelector('canvas'), kalem = tuval.getContext('2d');
    [].forEach.call(kap.querySelectorAll('.kat'), function (k) { kat[k.dataset.kat] = { el: k, video: k.querySelector('video'), gor: -1 }; });
    var SIRA = ['plan', 'pano', 'terminal', 'canli', 'beyin', 'hafiza'];
    var beyinT = document.getElementById('beyin'), beyin = window.awBeyin(beyinT);
    var duranT = document.getElementById('beyin-duran'), duran = window.awBeyin(duranT);
    kat.beyin = { el: beyinT, video: null, gor: -1 };
    /* Kamera [yakınlık, merkez x, merkez y]: baştan sona. g = geniş ekran, d = telefon. */
    var KAMERA = {
      plan: { g: [[1, .3, .3], [1, .8, .3]], d: [[2.3, .28, .33], [2.3, .8, .4]] },
      terminal: { g: [[1.6, .28, .34], [1, .42, .4]], d: [[2.4, .27, .38], [2.4, .74, .38]] },
      hafiza: { g: [[1.3, .36, .3], [1.3, .36, .55]], d: [[2.05, .27, .3], [2.05, .27, .55]] }
    };
    var PANO = { // giriş, dört aşama
      g: [[1, .3, .4], [1.5, .3, .44], [1.5, .42, .4], [1.5, .66, .42], [1, .85, .4]],
      d: [[1.9, .25, .42], [2.75, .176, .5], [2.75, .408, .42], [2.75, .64, .44], [2.75, .85, .46]]
    };
    /* Canlı İzle: kamera videonun kendi saatini izler. Ofis → ajan → kart → yazılan kod. */
    var CANLI = {
      sn: [0, .9, 1.9, 4.28, 4.62, 8, 12.5],
      g: [[1, .5, .5], [1, .5, .5], [1.62, .52, .5], [1.62, .54, .52], [1.2, .47, .42], [1.2, .47, .42], [1.2, .47, .58]],
      d: [[1.75, .46, .52], [1.75, .46, .52], [2.45, .54, .5], [2.45, .55, .53], [2.35, .315, .33], [2.35, .315, .33], [2.35, .315, .56]]
    };
    function canliBak() {
      var t = kat.canli.video.currentTime || 0, i = 0;
      while (i < CANLI.sn.length - 2 && t > CANLI.sn[i + 1]) i++;
      bak('canli', ara(boy(CANLI, i), boy(CANLI, i + 1), yumusa((t - CANLI.sn[i]) / (CANLI.sn[i + 1] - CANLI.sn[i]))));
    }
    var DURAK = [0, 4, 9, 20], ADET = 21, kareler = [], cizilen = -1;
    var W = 1, H = 1, UST = 0, T = [], bas = [], son = [], orta = [], sabit = 0, simdiK = 0, genislik = 0;

    // Telefonda pencerenin üst kısmı çubuğun altında kalır; kamera ona göre nişan alır.
    var ustPay = function () { return matchMedia('(max-width:60rem)').matches ? 66 : 0; };

    /* Her adımın metninin durduğu kaydırma aralığı. Bütün film bu ölçülerden türer. */
    function olc() {
      if (kok.dataset.film !== 'var') return;
      W = pencere.offsetWidth; H = pencere.offsetHeight; UST = ustPay();
      beyin.boyut(beyinT.offsetWidth, beyinT.offsetHeight, UST);
      genislik = sinirla((W - 390) / 560, 0, 1);
      // Dar ekranda pencere ofisin altından başlar ve üste gelince durur.
      sabit = UST ? giris.offsetHeight : 0;
      ray.style.top = sabit + 'px';
      vuruslar.forEach(function (v, i) {
        var m = v.querySelector('.metin'), s = getComputedStyle(v), ust = v.getBoundingClientRect().top + scrollY;
        T[i] = parseFloat(getComputedStyle(m).top) || 0;
        bas[i] = ust - T[i];
        son[i] = Math.max(bas[i], bas[i] + v.offsetHeight - parseFloat(s.paddingBottom) - m.offsetHeight);
      });
      orta = [2, 3, 4, 5].map(function (i) { return (bas[i] + son[i]) / 2; });
    }
    var no = { plan: 0, pano: 1, terminal: 6, canli: 7, beyin: 8, hafiza: 9 }, SON = 9;

    function bak(ad, c) { // kamerayı uygula; görüntü pencereyi her zaman kaplar
      var s = Math.max(c[0], H / (W * 0.625)), iw = s * W, ih = iw * 0.625;
      var x = sinirla(W / 2 - c[1] * iw, W - iw, 0), y = sinirla((H + UST) / 2 - c[2] * ih, H - ih, 0);
      kat[ad].el.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px) scale(' + s.toFixed(4) + ')';
    }
    var ara = function (a, b, t) { return [karis(a[0], b[0], t), karis(a[1], b[1], t), karis(a[2], b[2], t)]; };
    var boy = function (o, i) { return ara(o.d[i], o.g[i], genislik); };

    function gorunur(ad, o) {
      var k = kat[ad]; if (k.gor === o) return;
      k.gor = o; k.el.style.opacity = o; k.el.style.visibility = o > 0 ? 'visible' : 'hidden';
    }
    /* Kareler arası sert kesme: uygulamada da kart sütunlar arasında tek anda yer değiştirir. */
    function kareCiz(f) {
      var a = Math.round(f);
      while (a >= 0 && !(kareler[a] && kareler[a].hazir)) a--; // inmemişse en yakın önceki
      if (a < 0 || a === cizilen) return;
      kalem.drawImage(kareler[a], 0, 0);
      cizilen = a;
    }
    function panoK(y) { // kaydırma → 0..3
      for (var i = 0; i < 3; i++) if (y < orta[i + 1]) return i + sinirla((y - orta[i]) / (orta[i + 1] - orta[i]), 0, 1);
      return 3;
    }
    function panoY(k) { // 0..3 → kaydırma
      var i = sinirla(Math.floor(k), 0, 2);
      return karis(orta[i], orta[i + 1], sinirla(k, 0, 3) - i);
    }

    function ciz() {
      if (kok.dataset.film !== 'var') return;
      var y = scrollY;
      // İlk geçiş: ofis yerinde kararır, sonra aynı yerde pencere aydınlanır.
      var g0 = y / bas[0], pen = UST ? 1 : +yumusa((g0 - 0.56) / 0.24).toFixed(3);
      ofis.parlaklik(UST ? 1 : +(1 - yumusa((g0 - 0.28) / 0.28)).toFixed(3));
      ofis.metin(UST ? 1 : (1 - yumusa((g0 - 0.2) / 0.3)).toFixed(3));
      sahne.style.setProperty('--i', (g0 < 1 ? karis(0.42, 0, yumusa(g0)) : sinirla((y - bas[0]) / (son[SON] - bas[0]), 0, 1)).toFixed(4));

      // Katmanlar üst üste binmez: eskisi koyuya iner, sonra yenisi aydınlanır.
      var gecis = SIRA.map(function (ad, s) { // bu katmana geçişin ilerleyişi
        var i = no[ad]; return s ? (y - son[i - 1]) / (bas[i] - son[i - 1]) : 1;
      }), aktif = 0;
      SIRA.forEach(function (ad, s) {
        var gelis = s ? yumusa((gecis[s] - 0.49) / 0.28) : 1, gidis = s < SIRA.length - 1 ? 1 - yumusa((gecis[s + 1] - 0.23) / 0.28) : 1;
        if (gecis[s] > 0.5) aktif = s;
        gorunur(ad, +Math.min(gelis, gidis).toFixed(3));
      });
      // Beyin sahnesinde pencere çekilir, listeyle geri gelir.
      pen *= +Math.max(1 - yumusa((gecis[4] - 0.23) / 0.28), yumusa((gecis[5] - 0.49) / 0.28)).toFixed(3);
      if (pen !== pencereO) { pencereO = pen; pencere.style.opacity = pen; }
      if (kat.beyin.gor) beyin.ilerle(sinirla((y - karis(son[7], bas[8], 0.75)) / (son[8] - karis(son[7], bas[8], 0.75)), 0, 1));
      // Okunan metin öne çıkar, gelen ve giden metin söner. Telefonda gideni pencere eşiği söndürür.
      vuruslar.forEach(function (v, i) {
        var u = y < bas[i] ? bas[i] - y : UST || i === SON ? 0 : y - son[i];
        var o = (1 - yumusa((u / innerHeight - 0.13) / 0.24)).toFixed(3);
        if (metinO[i] !== o) { metinO[i] = o; v.firstElementChild.style.opacity = o; }
      });
      sahne.style.setProperty('--esik', sinirla((y - sabit) / 32, 0, 1).toFixed(3));

      SIRA.forEach(function (ad) {
        if (!kat[ad].gor || ad === 'pano' || ad === 'beyin') return;
        if (ad === 'canli') { canliBak(); return; }
        var i = no[ad], a = i ? karis(son[i - 1], bas[i], 0.5) : bas[0], b = i < SON ? son[i] + (bas[i + 1] - son[i]) * 0.5 : son[i];
        var t = sinirla((y - a) / (b - a), 0, 1);
        // Dar ekranda önce sol parça okunur, sonra kamera sağa geçer.
        if (genislik < 0.95) t = yumusa((t - 0.52) / 0.3);
        bak(ad, ara(boy(KAMERA[ad], 0), boy(KAMERA[ad], 1), t));
      });

      if (kat.pano.gor) {
        var k = panoK(y), n = sinirla(Math.floor(k), 0, 2);
        kareCiz(DURAK[n] + (DURAK[n + 1] - DURAK[n]) * (k - n));
        // Kamera: önce bütün pano, sonra işin bulunduğu sütun, en sonda yine bütünü.
        var g = y < orta[0] ? yumusa((y - son[1]) / (orta[0] - son[1])) : 1 + n + yumusa(k - n);
        var q = Math.min(3, Math.floor(g));
        bak('pano', ara(boy(PANO, q), boy(PANO, q + 1), g - q));
        if (!tutuluyor) secici.goster(k);
        simdiK = k;
      }
      var acik = y > karis(son[1], bas[2], 0.6) && y < karis(son[5], bas[6], 0.35);
      if (sarici.classList.contains('acik') !== acik) { sarici.classList.toggle('acik', acik); sarici.inert = !acik; }
      if (aktif !== suAn) { suAn = aktif; oynatHepsi(); }
      yukle(y);
    }
    var suAn = 0, metinO = [], pencereO = -1;

    /* Görüntüler sırası yaklaşınca iner */
    var yuklendi = {};
    function yukle(y) {
      SIRA.forEach(function (ad) {
        if (yuklendi[ad] || y < bas[no[ad]] - innerHeight * 2.5) return;
        yuklendi[ad] = true;
        if (ad === 'beyin') { beyin.yukle(); return; }
        if (ad === 'canli') kat.canli.video.preload = 'auto';
        var e = kat[ad].el.firstElementChild;
        if (e.dataset.src) e.src = e.dataset.src;
        if (e.dataset.poster) e.poster = e.dataset.poster;
        if (ad !== 'pano') return;
        for (var i = 0; i < ADET; i++) (function (im) {
          im.onload = function () { im.hazir = true; cizilen = -1; iste(); };
          im.src = 'medya/pano/' + String(i).padStart(2, '0') + '.webp';
          kareler[i] = im;
        })(new Image());
      });
    }

    /* Sarıcı: panonun altındaki çizgi. Sürüklemek sayfayı 1:1 kaydırır. */
    var sarici = document.getElementById('pano-secici'), tutuluyor = false;
    var kaydir = function (k) { secici.goster(k); scrollTo({ top: panoY(k), behavior: 'instant' }); };
    var yay = new Yay(0, function (k) { tutuluyor = !!yay.kare; kaydir(k); });
    var secici = Secici(sarici, {
      konum: function () { return yay.kare ? yay.x : simdiK; },
      tut: function () { yay.dur(); tutuluyor = true; },
      surukle: kaydir,
      birak: function (i, hiz, k) { yay.x = k; yay.git(i, { hiz: hiz, sonum: 0.85, sure: 0.4 }); },
      sec: function (i) { if (!yay.kare) { yay.x = simdiK; yay.v = 0; } tutuluyor = true; yay.git(i, { sure: 0.9 }); }
    });
    sarici.inert = true;
    // Kullanıcı kaydırmaya başladığı anda yay bırakır.
    var kes = function () { if (yay.kare) { yay.dur(); tutuluyor = false; } };
    ['wheel', 'touchstart', 'keydown'].forEach(function (o) { addEventListener(o, kes, { passive: true }); });

    /* Videolar: yalnız ekrandaki katman oynar */
    var sahnede = true;
    function oynatHepsi() {
      var acikMi = hareketli() && sahnede && kok.dataset.film === 'var';
      beyin.oyna(acikMi && SIRA[suAn] === 'beyin');
      SIRA.forEach(function (ad, s) {
        var v = kat[ad].video; if (!v) return;
        if (acikMi && s === suAn) {
          if (ad === 'canli' && v.paused) { v.currentTime = 0; canliSur(); } // yolculuk hep baştan izlenir
          var p = v.play(); if (p) p.catch(function () { /* tarayıcı izin vermedi */ }); }
        else v.pause();
      });
    }
    new IntersectionObserver(function (g) { sahnede = g[g.length - 1].isIntersecting; oynatHepsi(); }).observe(sahne);

    var canliKare = 0;
    function canliSur() {
      cancelAnimationFrame(canliKare);
      canliKare = requestAnimationFrame(function don() {
        if (kat.canli.gor) canliBak();
        canliKare = SIRA[suAn] === 'canli' && sahnede && hareketli() ? requestAnimationFrame(don) : 0;
      });
    }
    // Film kapalıyken beyin kendi bölümünde, bütün kayıtlar yanmış hâlde durur.
    new IntersectionObserver(function (g) { if (g[g.length - 1].isIntersecting) { duran.yukle(); duranBoyut(); } }, { rootMargin: '600px' }).observe(duranT);
    function duranBoyut() { if (kok.dataset.film !== 'var') { duran.ilerle(1); duran.boyut(duranT.clientWidth, duranT.clientHeight, 0); } }

    var bekleyen = 0;
    function iste() { if (!bekleyen) bekleyen = requestAnimationFrame(function () { bekleyen = 0; ciz(); }); }

    /* Film kapalıyken pencere yok, ofis hep aydınlık */
    function kur() {
      if (kok.dataset.film === 'var') { olc(); ciz(); }
      else {
        kes(); suAn = 0; metinO = [];
        vuruslar.forEach(function (v) { v.firstElementChild.style.opacity = ''; });
        ofis.parlaklik(1); ofis.metin(1); duranBoyut();
      }
      oynatHepsi();
    }
    addEventListener('scroll', iste, { passive: true });
    addEventListener('load', kur);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(kur);
    return { kur: kur, vuruslar: vuruslar, basi: function (i) { return bas[i]; } };
  })();

  /* ---- Düzen değişince okuyucu aynı yerde kalır ---- */
  function duzen(film_) {
    if (kok.dataset.film === film_) { film.kur(); return; }
    var durak = film.vuruslar.concat([].slice.call(document.querySelectorAll('.film ~ section')));
    var yer = null, ust = 0;
    if (scrollY > innerHeight * 0.4) durak.forEach(function (d) { var t = d.getBoundingClientRect().top; if (t < innerHeight * 0.75 && (!yer || t > ust + 1)) { yer = d; ust = t; } });
    kok.dataset.film = film_;
    film.kur();
    if (!yer) return;
    var i = film.vuruslar.indexOf(yer);
    var y = i < 0 ? yer.getBoundingClientRect().top + scrollY - ust
      : film_ === 'var' ? film.basi(i) + 2 : yer.getBoundingClientRect().top + scrollY - 80;
    scrollTo({ top: y, behavior: 'instant' });
    film.kur();
  }
  var uygun = function () { return hareketli() && innerHeight >= 540 ? 'var' : 'yok'; };
  addEventListener('resize', function () { duzen(uygun()); });

  /* ---- Kurulum: Windows / Linux ---- */
  (function () {
    var el = document.getElementById('kurulum-secici');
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

  /* ---- Hareket düğmesi: sistemde animasyon kapalıysa da kullanıcı açabilir ---- */
  var hd = [].slice.call(document.querySelectorAll('[data-hareket-dugme]'));
  function yaz() { hd.forEach(function (d) { d.querySelector('span').textContent = hareketli() ? 'Hareketi durdur' : 'Hareketi aç'; }); }
  hd.forEach(function (d) {
    d.hidden = false;
    d.addEventListener('click', function () {
      kok.dataset.hareket = hareketli() ? 'kapali' : 'acik';
      try { localStorage.setItem('aw-hareket', kok.dataset.hareket); } catch (_) { /* yok say */ }
      yaz(); duzen(uygun()); ofis.oynat();
    });
  });
  yaz();
  film.kur();

  /* ---- Telefon menüsü ---- */
  (function () {
    var d = document.getElementById('menu-dugme'), m = document.getElementById('menu');
    var dar = matchMedia('(max-width:60rem)');
    var acikMi = function () { return m.classList.contains('acik'); };
    function ayarla(acik, odak) {
      d.setAttribute('aria-expanded', String(acik)); d.setAttribute('aria-label', acik ? 'Menüyü kapat' : 'Menüyü aç');
      m.classList.toggle('acik', acik); m.inert = !acik;
      if (odak) d.focus();
    }
    d.addEventListener('click', function () { ayarla(!acikMi()); });
    m.addEventListener('click', function (e) { if (e.target.closest('a')) ayarla(false); });
    document.addEventListener('pointerdown', function (e) { if (acikMi() && !m.contains(e.target) && !d.contains(e.target)) ayarla(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && acikMi()) ayarla(false, true); });
    dar.addEventListener('change', function () { ayarla(false); });
    ayarla(false);
  })();
})();
