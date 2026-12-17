# PLAN: Věž v prázdnotě

## 1. Cíl
Hráč stojí v barevném prázdném vesmíru, kolem něj pomalu létají a točí se jednoduché tvary. Před ním na plovoucím podstavci stojí věž z barevných kvádrů (jako Jenga) a hráč z ní rukou vytahuje bloky. Když vytáhne blok, po kterém věž „neudrží“, věž se rozsype a hra končí; skóre je počet vytažených bloků.

## 2. Scéna
- Obloha `a-sky` tmavě fialová (#2b1055), bez podlahy (prázdnota).
- Podstavec: plochý válec (#ffffff, poloměr 0.2 m) na pozici 0 0.45 -0.45.
- Věž: 10 pater po 3 kvádrech, střed na 0 ~0.45–1.05 -0.45; kvádr 0.24 × 0.06 × 0.08 m, patra se střídavě otáčejí o 90°. Barvy cyklicky: #ff595e, #ffca3a, #8ac926, #1982c4, #6a4c93.
- Létající tvary: cca 12 primitiv (koule, kužel, torus, krychle) v pastelových barvách, 2–5 m od hráče, výška 0.5–3 m.
- Texty `a-text` (width 3): skóre na 0 1.7 -1.5, nápis „KONEC“ (skrytý) na 0 1.4 -1.5.
- Tlačítko „Znovu“ (`tlacitko`) vpravo vedle věže na 0.3 0.7 -0.4, zelené.

## 3. Interakce
- Chytí rukou blok věže (`grabbable`) → blok se odpojí od věže, skóre +1, věž zkontroluje stabilitu.
- Puštěný blok (`pusteno`): pomalé puštění = padá dolů; hod skoro přímo na terč (do 15°) = lehká asistence (výšku a sílu dopočítá, do strany opraví jen polovinu chyby); hod jinam = letí směrem hodu a padá. Zásah = blok proletí terčem, zazní zvuk (Web Audio) a přičtou se body.
- Terče (soustředné kruhy, čelem k hráči) létají vesmírem po vlastních drahách: velký zelený kolem -1 0.9 -1.8, střední modrý kolem 1 1.1 -2.1, malý červený kolem 0 1.5 -2.9.
- Když hráč vytáhne poslední blok patra (prostřední), patro zmizí a vše nad ním klesne o patro níž. Když zmizí nejvyšší patro, nejvyšším se stane předposlední.
- Patro je stabilní, když má prostřední blok, nebo oba krajní. Když je některé patro (kromě aktuálně nejvyššího) nestabilní → věž spadne: bloky se rozletí do stran, ukáže se „KONEC“ a další bloky nejdou chytit.
- Zmáčkne prstem tlačítko „Znovu“ → věž se postaví znovu, skóre 0.
- Na PC: bloky mají i `class="clickable"`, klik myší = vytažení a automatický hod do náhodného terče (jen pro testování).

## 4. Komponenty (`js/main.js`)
- `vez` – postaví 10 × 3 bloků, eviduje, které bloky v patrech zbývají, maže prázdná patra (posun dolů), kontroluje stabilitu, počítá skóre a řídí konec/restart.
- `jenga-blok` – na bloku poslouchá `uchopeno`/`click`, oznámí vytažení věži, měří rychlost ruky a po `pusteno` blok hodí (gravitace).
- `terc` – létající terč s popiskem bodů, pozná průlet bloku, přičte body, blikne a zahraje zvuk.
- `poletujici` – tvar obíhá kolem hráče po kružnici a otáčí se (rychlost a poloměr v parametrech).
- `restart-hry` – na tlačítku poslouchá `dotyk` a zavolá restart věže.

## 5. Kroky implementace
1. V `index.html` (část SCÉNA) nahradit ukázku: tmavá obloha, podstavec, prázdná entita `vez`, texty a tlačítko „Znovu“.
2. Přidat cca 12 létajících tvarů s komponentou `poletujici` a ji naprogramovat.
3. Komponenta `vez`: generování pater s bloky (`grabbable`, `clickable`, `jenga-blok`) a pole stavu pater.
4. Komponenta `jenga-blok`: vytažení bloku, odlet po puštění.
5. Ve `vez` kontrola stability, animace rozpadu (bloky se rozletí), text „KONEC“, skóre.
6. Komponenta `restart-hry` a odebrání ukázkové komponenty `zmen-barvu`.

## 6. Předpoklady
- Téma nezadáno → „věž v prázdnotě“; hra je pro jednoho hráče.
- Bez fyziky (A-Frame ji nemá): pád věže řeší jednoduché pravidlo stability, ne simulace.
- Vytažené bloky se nepokládají nahoru na věž (zjednodušení oproti Jenga).
- Velikost věže zmenšená, aby byla na dosah ruky (0,3–0,6 m, výška 0,6–1,0 m).
- Animace pohybu přes `tick` / `animation`, žádné knihovny.

## 7. Mimo rozsah
- Skutečná fyzika, převažování a kývání věže.
- Pokládání bloků na vrch věže, víc hráčů, časomíra.
- Zvuky, nejlepší skóre, menu, vlastní 3D modely.
