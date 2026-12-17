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
    this.skore++;
    this.ukazSkore();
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

// Blok věže: po chycení (nebo kliknutí na PC) se vytáhne, po puštění odletí a zmizí.
AFRAME.registerComponent('jenga-blok', {
  init: function () {
    var self = this;
    var el = this.el;
    this.vytazeny = false;
    this.odlet = 0; // čas odletu v sekundách (0 = neodlétá)

    el.addEventListener('uchopeno', function () { self.vytahni(); });
    el.addEventListener('pusteno', function () {
      if (self.vytazeny) { self.zacniOdlet(); }
    });
    // Klik myší na PC = vytažení. V brýlích se bloky jen chytají rukou.
    el.addEventListener('click', function () {
      if (veBrylich(el.sceneEl)) { return; }
      if (self.vytahni()) { self.zacniOdlet(); }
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

  zacniOdlet: function () {
    if (this.odlet) { return; }
    this.odlet = 0.001;
    // Směr pryč od hráče (hráč stojí v počátku), trochu nahoru.
    var pos = this.el.object3D.position;
    this.smer = new THREE.Vector3(pos.x, 0, pos.z);
    if (this.smer.lengthSq() < 0.0001) { this.smer.set(0, 0, -1); }
    this.smer.normalize().multiplyScalar(0.5);
    this.smer.y = 0.3;
  },

  tick: function (cas, delta) {
    if (!this.odlet) { return; }
    var dt = Math.min(delta, 100) / 1000;
    this.odlet += dt;
    var o = this.el.object3D;
    o.position.addScaledVector(this.smer, dt);
    o.rotation.y += 2 * dt;
    o.rotation.x += 1 * dt;
    // Po 4 s blok zmizí v prázdnotě.
    if (this.odlet > 4 && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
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
