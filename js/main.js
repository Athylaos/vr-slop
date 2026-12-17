/*
 * Věž v prázdnotě – hráč rukou vytahuje bloky z věže, dokud nespadne.
 * Komponenty: vez, jenga-blok, poletujici, restart-hry (viz PLAN.md).
 */

var BARVY_BLOKU = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'];
var POCET_PATER = 10;
var DELKA = 0.24, VYSKA = 0.06, SIRKA = 0.08;

// Věž: postaví bloky, hlídá stabilitu pater, počítá skóre, řídí konec a restart.
AFRAME.registerComponent('vez', {
  schema: {
    skore: { type: 'selector' },
    konec: { type: 'selector' }
  },
  init: function () {
    this.bloky = [];      // všechny vytvořené bloky (kvůli restartu)
    this.padajici = [];   // bloky rozletující se po pádu věže
    this.klesajici = [];  // bloky, které se posouvají o patro níž
    // Bloky čekají, až bude scéna načtená (potřebujeme pozici věže ve světě).
    var self = this;
    if (this.el.sceneEl.hasLoaded) { this.postav(); }
    else { this.el.sceneEl.addEventListener('loaded', function () { self.postav(); }); }
  },

  // Vytvoří 6 pater po 3 blocích. Bloky jsou přímo ve scéně (kvůli chytání rukou).
  postav: function () {
    var stred = new THREE.Vector3();
    this.el.object3D.getWorldPosition(stred);
    this.patra = [];
    this.skore = 0;
    this.spadla = false;
    this.padajici = [];
    this.klesajici = [];
    var index = 0;
    for (var p = 0; p < POCET_PATER; p++) {
      this.patra.push([null, null, null]); // v patře jsou odkazy na bloky
      var otocene = p % 2 === 1; // lichá patra jsou otočená o 90°
      for (var b = 0; b < 3; b++) {
        var posun = (b - 1) * SIRKA;
        var blok = document.createElement('a-box');
        blok.setAttribute('width', otocene ? SIRKA : DELKA);
        blok.setAttribute('depth', otocene ? DELKA : SIRKA);
        blok.setAttribute('height', VYSKA * 0.96); // malá mezera mezi patry
        blok.setAttribute('color', BARVY_BLOKU[index % BARVY_BLOKU.length]);
        blok.setAttribute('position', {
          x: stred.x + (otocene ? posun : 0),
          y: stred.y + VYSKA / 2 + p * VYSKA,
          z: stred.z + (otocene ? 0 : posun)
        });
        blok.setAttribute('class', 'clickable');
        blok.setAttribute('grabbable', '');
        blok.setAttribute('jenga-blok', '');
        this.el.sceneEl.appendChild(blok);
        this.patra[p][b] = blok;
        this.bloky.push(blok);
        index++;
      }
    }
    this.ukazSkore();
    if (this.data.konec) { this.data.konec.setAttribute('visible', false); }
  },

  // Zavolá blok, když ho hráč vytáhne.
  vytazen: function (blok) {
    if (this.spadla) { return false; }
    // Najdi patro a pozici bloku.
    var patro = -1;
    for (var p = 0; p < this.patra.length; p++) {
      var b = this.patra[p].indexOf(blok);
      if (b !== -1) { this.patra[p][b] = null; patro = p; break; }
    }
    if (patro === -1) { return false; }
    // Prázdné patro zmizí. Když nebylo nejvyšší, vše nad ním klesne o patro níž
    // (u nejvyššího patra se jen předposlední stane nejvyšším).
    var pt = this.patra[patro];
    if (!pt[0] && !pt[1] && !pt[2]) {
      this.patra.splice(patro, 1);
      this.posunDolu(patro);
    }
    if (!this.jeStabilni()) { this.spadni(blok); }
    return true;
  },

  // Bloky od patra "odPatra" výš se plynule posunou o jedno patro dolů.
  posunDolu: function (odPatra) {
    for (var p = odPatra; p < this.patra.length; p++) {
      for (var b = 0; b < 3; b++) {
        var blok = this.patra[p][b];
        if (!blok) { continue; }
        var cil = null;
        for (var i = 0; i < this.klesajici.length; i++) {
          if (this.klesajici[i].el === blok) { cil = this.klesajici[i]; }
        }
        if (cil) { cil.y -= VYSKA; }
        else { this.klesajici.push({ el: blok, y: blok.object3D.position.y - VYSKA }); }
      }
    }
  },

  // Patro drží, když má prostřední blok, nebo oba krajní. Nejvyšší patro nic nenese.
  jeStabilni: function () {
    for (var p = 0; p < this.patra.length - 1; p++) {
      var pt = this.patra[p];
      if (!(pt[1] || (pt[0] && pt[2]))) { return false; }
    }
    return true;
  },

  // Věž spadne: zbylé bloky se rozletí do stran, ukáže se KONEC.
  spadni: function (vytazenyBlok) {
    this.spadla = true;
    this.klesajici = [];
    var stred = new THREE.Vector3();
    this.el.object3D.getWorldPosition(stred);
    for (var i = 0; i < this.bloky.length; i++) {
      var blok = this.bloky[i];
      var komp = blok.components['jenga-blok'];
      if (blok === vytazenyBlok || !blok.parentNode || (komp && komp.vytazeny)) { continue; }
      var pos = blok.object3D.position;
      var smer = new THREE.Vector3(pos.x - stred.x, 0, pos.z - stred.z);
      if (smer.lengthSq() < 0.0001) { smer.set(Math.random() - 0.5, 0, Math.random() - 0.5); }
      smer.normalize().multiplyScalar(0.3 + Math.random() * 0.4);
      smer.y = 0.2 + Math.random() * 0.4;
      this.padajici.push({
        el: blok,
        rychlost: smer,
        rotace: new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3)
      });
    }
    if (this.data.konec) { this.data.konec.setAttribute('visible', true); }
  },

  // Postaví věž znovu od začátku.
  restart: function () {
    for (var i = 0; i < this.bloky.length; i++) {
      var blok = this.bloky[i];
      if (blok.parentNode) { blok.parentNode.removeChild(blok); }
    }
    this.bloky = [];
    this.postav();
  },

  // Zavolá koš, když do něj hráč trefí blok.
  pridejBody: function (body) {
    if (this.spadla) { return; }
    this.skore += body;
    this.ukazSkore();
  },

  ukazSkore: function () {
    if (this.data.skore) { this.data.skore.setAttribute('value', 'Skore: ' + this.skore); }
  },

  // Animace klesání o patro a rozletu po pádu věže.
  tick: function (cas, delta) {
    var dt = Math.min(delta, 100) / 1000;
    for (var k = this.klesajici.length - 1; k >= 0; k--) {
      var kl = this.klesajici[k];
      var poz = kl.el.object3D.position;
      poz.y = Math.max(kl.y, poz.y - 0.15 * dt);
      if (poz.y <= kl.y) { this.klesajici.splice(k, 1); }
    }
    for (var i = 0; i < this.padajici.length; i++) {
      var p = this.padajici[i];
      var o = p.el.object3D;
      o.position.addScaledVector(p.rychlost, dt);
      o.rotation.x += p.rotace.x * dt;
      o.rotation.y += p.rotace.y * dt;
      o.rotation.z += p.rotace.z * dt;
    }
  }
});

// Blok věže: po chycení se vytáhne z věže. Po puštění:
//  - pomalý pohyb ruky (jen pustí) -> blok padá dolů (když je nad košem, trefí ho),
//  - hod skoro přímo na koš (odchylka do 15°) -> lehká asistence: výšku a sílu hodu
//    dopočítá (blok doletí do správné vzdálenosti), do strany opraví jen polovinu chyby,
//  - hod jinam -> blok letí směrem hodu a padá.
// Pozice se měří ve světových souřadnicích (v ruce může být blok připojený k ruce).
// Na PC: klik myší blok vytáhne a sám ho hodí do náhodného koše.
var GRAVITACE = 9.8;
var MIN_RYCHLOST_HODU = 0.5;   // m/s, pomalejší pohyb = jen puštění
var MAX_ODCHYLKA_MIRENI = 15;  // stupně
var OPRAVA_DO_STRANY = 0.5;    // 0 = žádná, 1 = úplná oprava míření do strany
AFRAME.registerComponent('jenga-blok', {
  init: function () {
    var self = this;
    var el = this.el;
    this.vytazeny = false;
    this.drzeny = false;
    this.leti = false;
    this.casLetu = 0;
    this.rychlost = new THREE.Vector3();
    this.historie = []; // poslední pozice v ruce (pro výpočet rychlosti hodu)

    el.addEventListener('uchopeno', function () {
      if (self.leti) { return; }
      if (self.vytazeny || self.vytahni()) {
        self.drzeny = true;
        self.historie = [];
      }
    });
    el.addEventListener('pusteno', function () {
      if (!self.drzeny) { return; }
      self.drzeny = false;
      var v = self.rychlostRuky();
      if (v.length() < MIN_RYCHLOST_HODU) { self.hod(new THREE.Vector3()); return; }
      var kos = self.kosVeSmeru(v);
      self.hod(kos ? self.doletNaKos(kos, v) : v.multiplyScalar(1.3));
    });
    // Klik myší na PC = vytažení a automatický hod. V brýlích se bloky chytají rukou.
    el.addEventListener('click', function () {
      if (veBrylich(el.sceneEl)) { return; }
      if (self.vytahni()) {
        var kose = document.querySelectorAll('[kos]');
        self.hod(self.doletNaKos(kose[Math.floor(Math.random() * kose.length)]));
      }
    });
  },

  // Oznámí věži vytažení. Vrací true, pokud se blok právě vytáhl.
  vytahni: function () {
    if (this.vytazeny) { return false; }
    var vez = document.querySelector('[vez]');
    if (!vez || !vez.components.vez.vytazen(this.el)) { return false; }
    this.vytazeny = true;
    this.el.classList.remove('clickable');
    return true;
  },

  // Rychlost ruky: nejrychlejší úsek pohybu za posledních cca 0,15 s
  // (při štípnutí na puštění se ruka už zpomaluje).
  rychlostRuky: function () {
    var h = this.historie;
    var nejlepsi = new THREE.Vector3();
    for (var i = 0; i + 2 < h.length; i++) {
      var dt = (h[i + 2].cas - h[i].cas) / 1000;
      if (dt <= 0) { continue; }
      var v = h[i + 2].pos.clone().sub(h[i].pos).divideScalar(dt);
      if (v.length() > nejlepsi.length()) { nejlepsi = v; }
    }
    return nejlepsi;
  },

  // Koš, ke kterému hráč hodil (vodorovný směr hodu se liší max. o 35°), nebo null.
  kosVeSmeru: function (v) {
    var smer = new THREE.Vector3(v.x, 0, v.z);
    if (smer.lengthSq() < 0.0001) { return null; }
    smer.normalize();
    var pos = this.svetovaPozice(new THREE.Vector3());
    var kose = document.querySelectorAll('[kos]');
    var nejlepsi = null, nejmensiUhel = MAX_ODCHYLKA_MIRENI;
    var cil = new THREE.Vector3();
    for (var i = 0; i < kose.length; i++) {
      kose[i].object3D.getWorldPosition(cil);
      var kKosi = new THREE.Vector3(cil.x - pos.x, 0, cil.z - pos.z).normalize();
      var uhel = THREE.MathUtils.radToDeg(smer.angleTo(kKosi));
      if (uhel < nejmensiUhel) { nejmensiUhel = uhel; nejlepsi = kose[i]; }
    }
    return nejlepsi;
  },

  // Rychlost, se kterou blok obloukem doletí ke koši. Počítá s tím, kde koš bude,
  // až blok doletí. Bez "hodRuky" (PC) míří přesně, jinak opraví do strany jen část chyby.
  doletNaKos: function (kos, hodRuky) {
    var k = kos.components.kos;
    var pos = this.svetovaPozice(new THREE.Vector3());
    var cil = k.pozice(this.el.sceneEl.time / 1000);
    var T = 0.5 + 0.25 * cil.distanceTo(pos);           // doba letu podle vzdálenosti
    cil = k.pozice(this.el.sceneEl.time / 1000 + T);    // kde bude koš po T sekundách
    cil.y += k.data.vyska * 0.6;
    var h = new THREE.Vector3(cil.x - pos.x, 0, cil.z - pos.z);
    if (hodRuky) {
      // Rozlož vodorovný směr na "ve směru hodu" a "do strany"; do strany oprav jen část.
      var smer = new THREE.Vector3(hodRuky.x, 0, hodRuky.z).normalize();
      var vpred = smer.clone().multiplyScalar(h.dot(smer));
      var bok = h.clone().sub(vpred);
      h = vpred.add(bok.multiplyScalar(OPRAVA_DO_STRANY));
    }
    var v = new THREE.Vector3(h.x / T, (cil.y - pos.y) / T + 0.5 * GRAVITACE * T, h.z / T);
    return v;
  },

  svetovaPozice: function (cil) {
    return this.el.object3D.getWorldPosition(cil);
  },

  hod: function (rychlost) {
    this.leti = true;
    this.prvniSnimek = true;
    this.casLetu = 0;
    this.rychlost.copy(rychlost);
  },

  tick: function (cas, delta) {
    var o = this.el.object3D;
    // Blok v ruce: zapamatuj si pozice za posledních 100 ms.
    if (this.drzeny) {
      this.historie.push({ pos: this.svetovaPozice(new THREE.Vector3()), cas: cas });
      while (this.historie.length > 3 && cas - this.historie[0].cas > 150) { this.historie.shift(); }
      return;
    }
    if (!this.leti) { return; }
    // Pokud blok po puštění zůstal připojený k ruce, vrať ho do scény (se zachováním polohy).
    if (this.prvniSnimek) {
      this.prvniSnimek = false;
      var scena = this.el.sceneEl.object3D;
      if (o.parent && o.parent !== scena) { scena.attach(o); }
    }
    var dt = Math.min(delta, 50) / 1000;
    this.casLetu += dt;
    this.rychlost.y -= GRAVITACE * dt;
    o.position.addScaledVector(this.rychlost, dt);
    o.rotation.y += 2 * dt;
    o.rotation.x += 1 * dt;
    // Zásah koše?
    var kose = document.querySelectorAll('[kos]');
    for (var i = 0; i < kose.length; i++) {
      if (kose[i].components.kos.zasahl(o.position, this.rychlost)) {
        this.odstran();
        return;
      }
    }
    // Netrefil: po 4 s nebo hluboko dole blok zmizí v prázdnotě.
    if (this.casLetu > 4 || o.position.y < -5) { this.odstran(); }
  },

  odstran: function () {
    this.leti = false;
    if (this.el.parentNode) { this.el.parentNode.removeChild(this.el); }
  }
});

// Koš: otevřený válec, který létá vesmírem po vlastní dráze kolem bodu "stred".
// Menší koš = víc bodů. Při zásahu blikne a přičte body.
AFRAME.registerComponent('kos', {
  schema: {
    stred: { type: 'vec3', default: { x: 0, y: 0.5, z: -1.5 } },
    rozsah: { type: 'vec3', default: { x: 0.4, y: 0.2, z: 0.3 } }, // jak daleko se vzdálí od středu
    rychlost: { type: 'number', default: 0.4 },
    faze: { type: 'number', default: 0 },
    polomer: { type: 'number', default: 0.25 },
    vyska: { type: 'number', default: 0.3 },
    body: { type: 'int', default: 1 },
    barva: { default: '#ffca3a' },
    vez: { type: 'selector', default: '#vez' }
  },
  init: function () {
    var d = this.data;
    var el = this.el;
    // Stěna (otevřený válec, vidět zevnitř i zvenku)
    var stena = document.createElement('a-cylinder');
    stena.setAttribute('radius', d.polomer);
    stena.setAttribute('height', d.vyska);
    stena.setAttribute('position', '0 ' + d.vyska / 2 + ' 0');
    stena.setAttribute('open-ended', true);
    stena.setAttribute('material', { color: d.barva, side: 'double', opacity: 0.85, transparent: true });
    el.appendChild(stena);
    // Dno
    var dno = document.createElement('a-cylinder');
    dno.setAttribute('radius', d.polomer);
    dno.setAttribute('height', 0.02);
    dno.setAttribute('color', d.barva);
    el.appendChild(dno);
    // Obruč nahoře (bliká při zásahu)
    this.obruc = document.createElement('a-torus');
    this.obruc.setAttribute('radius', d.polomer);
    this.obruc.setAttribute('radius-tubular', 0.015);
    this.obruc.setAttribute('rotation', '90 0 0');
    this.obruc.setAttribute('position', '0 ' + d.vyska + ' 0');
    this.obruc.setAttribute('color', '#ffffff');
    el.appendChild(this.obruc);
    // Popisek s počtem bodů
    this.popisek = document.createElement('a-text');
    this.popisek.setAttribute('value', this.textBodu());
    this.popisek.setAttribute('align', 'center');
    this.popisek.setAttribute('width', 2);
    this.popisek.setAttribute('color', '#ffffff');
    this.popisek.setAttribute('position', '0 ' + (d.vyska + 0.15) + ' 0');
    el.appendChild(this.popisek);
    this.stred = new THREE.Vector3();
  },

  // Poloha koše v čase t (sekundy) – používá ji i blok pro výpočet hodu.
  pozice: function (t) {
    var d = this.data;
    var u = t * d.rychlost + d.faze;
    return new THREE.Vector3(
      d.stred.x + Math.sin(u) * d.rozsah.x,
      d.stred.y + Math.sin(u * 1.7) * d.rozsah.y,
      d.stred.z + Math.cos(u) * d.rozsah.z
    );
  },

  tick: function (cas) {
    this.el.object3D.position.copy(this.pozice(cas / 1000));
    this.el.object3D.rotation.y = cas / 1000 * 0.5; // pomalé otáčení
  },

  textBodu: function () {
    var b = this.data.body;
    return b + (b === 1 ? ' bod' : (b < 5 ? ' body' : ' bodu'));
  },

  // Je bod uvnitř koše a padá dolů? Když ano, přičte body.
  zasahl: function (pos, rychlost) {
    var d = this.data;
    this.el.object3D.getWorldPosition(this.stred);
    var dx = pos.x - this.stred.x, dz = pos.z - this.stred.z;
    var dy = pos.y - this.stred.y;
    if (rychlost.y > 0 || dy < 0 || dy > d.vyska || dx * dx + dz * dz > d.polomer * d.polomer) {
      return false;
    }
    if (d.vez) { d.vez.components.vez.pridejBody(d.body); }
    this.blikni();
    return true;
  },

  blikni: function () {
    var self = this;
    this.obruc.setAttribute('color', '#2ecc71');
    this.popisek.setAttribute('value', '+' + this.data.body + '!');
    clearTimeout(this.casovac);
    this.casovac = setTimeout(function () {
      self.obruc.setAttribute('color', '#ffffff');
      self.popisek.setAttribute('value', self.textBodu());
    }, 800);
  }
});

// Tvar, který obíhá kolem hráče po kružnici, mírně se vlní nahoru a dolů a otáčí se.
AFRAME.registerComponent('poletujici', {
  schema: {
    polomer: { type: 'number', default: 3 },
    vyska: { type: 'number', default: 1.5 },
    rychlost: { type: 'number', default: 0.15 }, // rad/s, záporná = opačný směr
    faze: { type: 'number', default: 0 }
  },
  tick: function (cas) {
    var t = cas / 1000;
    var d = this.data;
    var uhel = d.faze + t * d.rychlost;
    var o = this.el.object3D;
    o.position.set(
      Math.cos(uhel) * d.polomer,
      d.vyska + Math.sin(t * 0.7 + d.faze) * 0.3,
      Math.sin(uhel) * d.polomer
    );
    o.rotation.x = t * 0.5 + d.faze;
    o.rotation.y = t * 0.8;
  }
});

// Tlačítko Znovu: po zmáčknutí postaví věž znovu.
AFRAME.registerComponent('restart-hry', {
  schema: {
    vez: { type: 'selector' }
  },
  init: function () {
    var self = this;
    this.el.addEventListener('dotyk', function () {
      if (self.data.vez) { self.data.vez.components.vez.restart(); }
    });
  }
});

// Hvězdné nebe: mnoho barevných bodů na velké kouli kolem hráče, pomalu se otáčí.
// Všechny hvězdy jsou jeden objekt (THREE.Points), takže to v brýlích nezpomaluje.
AFRAME.registerComponent('hvezdy', {
  schema: {
    pocet: { type: 'int', default: 1500 },
    polomer: { type: 'number', default: 60 }
  },
  init: function () {
    var barvy = ['#ffffff', '#ffffff', '#ffe9a8', '#a8d8ff', '#ffb3e6'];
    var pozice = [];
    var barvyBodu = [];
    var c = new THREE.Color();
    for (var i = 0; i < this.data.pocet; i++) {
      // Náhodný bod na kouli
      var v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      if (v.lengthSq() < 0.0001) { continue; }
      v.normalize().multiplyScalar(this.data.polomer);
      pozice.push(v.x, v.y, v.z);
      c.set(barvy[i % barvy.length]);
      barvyBodu.push(c.r, c.g, c.b);
    }
    var geometrie = new THREE.BufferGeometry();
    geometrie.setAttribute('position', new THREE.Float32BufferAttribute(pozice, 3));
    geometrie.setAttribute('color', new THREE.Float32BufferAttribute(barvyBodu, 3));
    var material = new THREE.PointsMaterial({ size: 0.25, vertexColors: true, sizeAttenuation: true, fog: false });
    this.el.setObject3D('mesh', new THREE.Points(geometrie, material));
  },
  tick: function (cas, delta) {
    this.el.object3D.rotation.y += 0.005 * Math.min(delta, 100) / 1000;
  }
});

// Tančící zlobr: poskakuje do rytmu, kroutí boky, mává rukama a kýve hlavou.
// Animuje díly podle tříd: .telo, .ruka-l, .ruka-p, .hlava, .noha-l, .noha-p.
AFRAME.registerComponent('tancici-zlobr', {
  schema: {
    tempo: { type: 'number', default: 2 } // dob za sekundu
  },
  init: function () {
    var el = this.el;
    this.dily = {};
    ['telo', 'ruka-l', 'ruka-p', 'hlava', 'noha-l', 'noha-p'].forEach(function (nazev) {
      var d = el.querySelector('.' + nazev);
      if (d) { this.dily[nazev] = d.object3D; }
    }, this);
  },
  tick: function (cas) {
    var t = cas / 1000 * this.data.tempo * Math.PI; // jedna doba = půl periody
    var d = this.dily;
    // Poskakování celého zlobra
    this.el.object3D.position.y = Math.abs(Math.sin(t)) * 0.12;
    this.el.object3D.rotation.y = Math.sin(t * 0.25) * 0.6;
    if (d.telo) {
      d.telo.rotation.y = Math.sin(t) * 0.35;
      d.telo.rotation.z = Math.sin(t * 0.5) * 0.12;
    }
    // Ruce střídavě nahoru (disco pohyb)
    if (d['ruka-l']) {
      d['ruka-l'].rotation.z = -2.2 - Math.sin(t) * 0.6;
      d['ruka-l'].rotation.x = Math.sin(t * 0.5) * 0.5;
    }
    if (d['ruka-p']) {
      d['ruka-p'].rotation.z = 0.4 + Math.max(0, Math.sin(t * 0.5)) * 1.8;
      d['ruka-p'].rotation.x = -Math.cos(t) * 0.4;
    }
    if (d.hlava) {
      d.hlava.rotation.x = Math.sin(t * 2) * 0.12;
      d.hlava.rotation.z = Math.sin(t) * 0.15;
    }
    // Nohy se střídavě zvedají
    if (d['noha-l']) { d['noha-l'].rotation.x = Math.max(0, Math.sin(t)) * -0.4; }
    if (d['noha-p']) { d['noha-p'].rotation.x = Math.max(0, -Math.sin(t)) * -0.4; }
  }
});
