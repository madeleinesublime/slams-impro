# slamsimpro.se

Statisk sajt, ingen ramverksbyggkedja. Öppna `index.html` i en webbläsare så
funkar den — med ett undantag: showdatan genereras.

## Lägga till eller ändra en show

1. Redigera **`shows.js`**. Det är den enda platsen showdata finns.
2. Kör:

   ```
   node tools/build-site.mjs
   ```

3. Committa både `shows.js` och de genererade filerna.

Byggskriptet skriver om det som ligger mellan markörerna

```
<!-- datum:start -->  …  <!-- datum:end -->     kommande datum med köpknapp
<!-- datumrows:start --> … <!-- datumrows:end --> datum med ingress (/shower/)
<!-- courses:start --> … <!-- courses:end -->   kurskorten, ur courses.js
<!-- history:start --> … <!-- history:end -->   tidigare shower
<!-- events:start --> …  <!-- events:end -->    JSON-LD med alla event
```

på sidorna som listas i `PAGES` i byggskriptet, skapar en evenemangssida per
Slams Fiction-datum med `intro` (`shower/slams-fiction-ÅÅÅÅ-MM-DD/`) och
regenererar `sitemap.xml`. Slutsålt: sätt `tickets.status: "soldout"`.
Kursdata ligger i `courses.js`.
Rör inget annat i filerna — resten är handskrivet och lämnas orört.

**Varför ett byggsteg?** Showdatan behöver finnas i HTML:en även för besökare
och crawlers utan JavaScript. Innan detta stod varje show på tre ställen
(listan, en array i `script.js` och JSON-LD:n), vilket gled isär: passerade
shower låg kvar i strukturerad data som köpbara.

Vid körning döljer `site.js` shower som redan börjat, även om ingen kört
bygget.

## Sidor

| Fil | URL |
| --- | --- |
| `index.html` | `/` |
| `shower/index.html` | `/shower/` |
| `slams-fiction/index.html` | `/slams-fiction/` |
| `ensemblen/index.html` | `/ensemblen/` |
| `om-impro/index.html` | `/om-impro/` |
| `fragor-och-svar/index.html` | `/fragor-och-svar/` |
| `ga-kurs/index.html` | `/ga-kurs/` |
| `anlita-oss/index.html` | `/anlita-oss/` |
| `rolig-dejt-stockholm/index.html` | `/rolig-dejt-stockholm/` |
| `rolig-fredag-stockholm/index.html` | `/rolig-fredag-stockholm/` |
| `alternativ-till-standup-stockholm/index.html` | `/alternativ-till-standup-stockholm/` |
| `presentkort-improteater-stockholm/index.html` | `/presentkort-improteater-stockholm/` |
| `404.html` | felsida |

Sidorna delar `site.css` och `site.js`. Bilderna ligger i `assets/web/`.
`intro.html` (showintrot) nås via namnet Slams i sidfoten.

De gamla filerna `styles.css` och `script.js` används bara av `404.html`.

## Svenska och engelska

Svenskan står direkt i HTML-filerna och engelskan i `data-en` (samt
`data-en-alt` och `data-en-aria-label`) på samma element. Ändrar du en text,
ändra båda. `site.js` byter språk och kommer ihåg valet. Titel och beskrivning
på engelska står på `<html>`. Showblocken får engelskan ur `shows.js`.
