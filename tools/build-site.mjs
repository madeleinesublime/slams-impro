// Genererar showlistorna och event-schemat ur shows.js.
//
// Kör:  node tools/build-site.mjs
//
// Skriptet rör bara det som ligger mellan markörerna i HTML-filerna:
//
//   <!-- cards:start --> ... <!-- cards:end -->      datumkort
//   <!-- shows:start --> ... <!-- shows:end -->      kommande shower
//   <!-- history:start --> ... <!-- history:end -->  tidigare shower
//   <!-- events:start --> ... <!-- events:end -->    JSON-LD med alla event
//
// Allt annat i filerna lämnas orört. Inga beroenden — bara Node.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { COURSES } from "../courses.js";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://slamsimpro.se";

// shows.js är skriven för webbläsaren och sätter window/globalThis. Kör den i
// en tom scope och plocka ut resultatet, så finns datan bara på ett ställe.
function loadShows() {
  const src = readFileSync(join(ROOT, "shows.js"), "utf8");
  const scope = {};
  new Function("globalThis", "window", src)(scope, undefined);
  return scope.SLAMS_SHOWS;
}

const data = loadShows();
const { SHOWS, DESCRIPTIONS, LENGTH_MIN } = data;

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MONTHS_SV = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const MONTHS_LONG = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti",
  "september", "oktober", "november", "december"];

// Läs datumdelarna direkt ur strängen så att den renderade dagen aldrig beror
// på tidszonen där bygget körs.
const parts = (show) => show.date.split("-").map(Number);
const venueLabel = (show) => data.venueOf(show).label.sv;
const clock = (show) => show.time.replace(":", ".");
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August",
  "September", "October", "November", "December"];
// Engelskan läggs i data-en; site.js byter vid språkval.
const en = (text) => `data-en="${esc(text)}"`;

function guestImage(show, base, attrs) {
  return `<img ${attrs}src="${base}assets/guests/${esc(show.guestPhoto)}" alt="Gäst: ${esc(show.sv.replace("Slams Fiction med ", ""))}" width="480" height="480" loading="lazy">`;
}

// -------------------------------------------------------- datumkort och rader

function card(show, base) {
  const [, month, day] = parts(show);
  const picture = show.guestPhoto ? guestImage(show, base, "") : `<span class="tba" ${en("Guest announced soon")}>Gästen avslöjas snart</span>`;
  return [
    `      <a class="card" href="${esc(show.tickets.url)}" target="_blank" rel="noopener" data-start="${data.startTime(show)}">`,
    `        ${picture}`,
    `        <span class="day">${day}</span>`,
    `        <span class="month" ${en(MONTHS_EN[month - 1])}>${MONTHS_LONG[month - 1]}</span>`,
    `        <span class="what" ${en(show.en.replace("Slams Fiction ", ""))}>${esc(show.sv.replace("Slams Fiction ", ""))}</span>`,
    `        <span class="go" ${en("Tickets →")}>Biljett →</span>`,
    `      </a>`
  ].join("\n");
}

function row(show, base, isPast) {
  const [year, month, day] = parts(show);
  const picture = show.guestPhoto
    ? guestImage(show, base, `class="pic" `)
    : isPast ? "" : `<span class="pic pic-empty"></span>`;
  const meta = isPast
    ? `${venueLabel(show)} · ${year}`
    : `${clock(show)} · ${venueLabel(show)} · ${show.price} kr`;
  const metaEn = isPast ? meta : `${clock(show)} · ${data.venueOf(show).label.en} · ${show.price} SEK`;
  let ticket = "";
  if (!isPast) {
    ticket = show.tickets.status === "soon"
      ? `<span class="meta" ${en("Tickets released later")}>Biljetter släpps senare</span>`
      : `<a class="btn btn-ghost" href="${esc(show.tickets.url)}" target="_blank" rel="noopener" ${en("Tickets")}>Biljett</a>`;
  }
  return [
    `      <li class="row" data-start="${data.startTime(show)}">`,
    `        <time class="when" datetime="${show.date}T${show.time}" ${en(`${day} ${MONTHS_EN[month - 1].slice(0, 3)}`)}>${day} ${MONTHS_SV[month - 1]}</time>`,
    picture && `        ${picture}`,
    `        <span class="info"><span class="name" ${en(show.en)}>${esc(show.sv)}</span><span class="meta" ${en(metaEn)}>${esc(meta)}</span></span>`,
    ticket && `        ${ticket}`,
    `      </li>`
  ].filter(Boolean).join("\n");
}

const isPastShow = (show, now) => data.startTime(show) < now;

// ---------------------------------------------------- DATUM, kurser, evenemang

const WEEKDAYS = ["söndag", "måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag"];
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const longDate = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { sv: `${WEEKDAYS[wd]} ${d} ${MONTHS_LONG[m - 1]} ${y}`, en: `${WEEKDAYS_EN[wd]} ${d} ${MONTHS_EN[m - 1]} ${y}` };
};
const kr = (show) => ({ sv: `${show.price} kr`, en: `SEK ${show.price}` });
const hasPage = (show) => data.isFiction(show) && Boolean(show.intro);
const slug = (show) => `shower/slams-fiction-${show.date}/`;
const venueFull = (show) => show.venue === "kransen"
  ? { sv: "Presens improkällare, Midsommarkransen", en: "Presens Impro Theatre, Midsommarkransen" }
  : { sv: data.venueOf(show).name, en: data.venueOf(show).name };
const t = (tag, sv, enText, attrs = "") => `<${tag}${attrs ? " " + attrs : ""} ${en(enText)}>${esc(sv)}</${tag}>`;

function ticketControl(show) {
  const d = longDate(show.date), price = kr(show), status = show.tickets.status;
  if (status === "soldout") return t("span", "Slutsålt", "Sold out", 'class="soldout"');
  if (status === "soon") return t("span", "Biljetter släpps senare", "Tickets released later", 'class="meta"');
  return `<a class="btn" href="${esc(show.tickets.url)}" target="_blank" rel="noopener" aria-label="Köp biljetter – ${price.sv}, ${d.sv}" data-en-aria-label="Get tickets – ${price.en}, ${d.en}" ${en(`Get tickets – ${price.en}`)}>Köp biljetter – ${price.sv}</a>`;
}

function dateItem(show, base, withIntro) {
  const d = longDate(show.date);
  const guest = show.guestPhoto
    ? guestImage(show, base, "")
    : `<span class="tba" ${en("Guest to be announced")}>Gästen avslöjas snart</span>`;
  const title = hasPage(show) ? `<a href="${base}${slug(show)}" ${en(show.en)}>${esc(show.sv)}</a>` : `<span ${en(show.en)}>${esc(show.sv)}</span>`;
  const meta = { sv: `${clock(show)} · ${venueFull(show).sv}`, en: `${clock(show)} · ${venueFull(show).en}` };
  return [
    `      <article class="show" data-start="${data.startTime(show)}">`,
    `        ${guest}`,
    `        <div class="show-info">`,
    `          <p class="show-date"><time datetime="${show.date}T${show.time}" ${en(d.en)}>${d.sv}</time></p>`,
    `          <h3>${title}</h3>`,
    `          ${t("p", meta.sv, meta.en, 'class="meta"')}`,
    withIntro && show.intro && `          ${t("p", show.intro.sv, show.intro.en, 'class="show-intro"')}`,
    `        </div>`,
    `        ${ticketControl(show)}`,
    `      </article>`
  ].filter(Boolean).join("\n");
}

const EMPTY = {
  sv: 'Nya datum kommer snart. Följ Slams på <a href="https://instagram.com/slamsimpro" target="_blank" rel="noopener">Instagram</a> så får du veta när vi släpper biljetterna.',
  en: 'More dates coming soon. Follow Slams on <a href="https://instagram.com/slamsimpro" target="_blank" rel="noopener">Instagram</a> for ticket releases.'
};

function dateBlock(page, now, withIntro) {
  const list = SHOWS.filter((show) => !isPastShow(show, now) && (page.filter !== "fiction" || data.isFiction(show)));
  const kransen = list.filter((show) => data.isFiction(show) && show.venue === "kransen");
  const facts = {
    sv: "Insläpp 19.00 · Show 19.30–cirka 21.30 inklusive paus · 150 kr · Spelas på svenska",
    en: "Doors 7 pm · Show 7.30–approx. 9.30 pm including an interval · SEK 150 · Performed in Swedish"
  };
  // Kransens pris och tider skrivs bara ut när det finns datum i Kransen.
  return [
    `<div class="datum${withIntro ? " datum-long" : ""}">`,
    kransen.length && `  ${t("p", facts.sv, facts.en, 'class="datum-facts"')}`,
    `  <div class="shows">`,
    ...list.map((show) => dateItem(show, page.base, withIntro)),
    `  </div>`,
    `  <p class="empty"${list.length ? " hidden" : ""} ${en(EMPTY.en)}>${EMPTY.sv}</p>`,
    `</div>`
  ].filter(Boolean).join("\n");
}

function courseCard(c, base) {
  const open = [
    `      <article class="person"`,
    `        <img src="${base}assets/web/${c.image}" alt="${c.name}, kursledare" data-en-alt="${c.name}, teacher" width="${c.width || 900}" height="${c.height}" loading="lazy">`,
    `        <h3>${c.name}</h3>`,
    `        ${t("p", c.text.sv, c.text.en)}`
  ];
  // Samma uppbyggnad som de bokningsbara: en rad om start och en knapp.
  const subject = (text) => `mailto:slamsimpro@gmail.com?subject=${encodeURIComponent(text)}`;
  const none = (hidden, sv, english) => [
    `        <div class="course-over"${hidden ? " hidden" : ""}>`,
    `          <dl><div>${t("dt", "Start", "Starts")}${t("dd", sv, english)}</div></dl>`,
    `          <a class="btn btn-ghost" href="${subject(`Nästa kurs med ${c.name}`)}" data-href-en="${subject(`Next class with ${c.name}`)}" ${en("Ask about the next class")}>Fråga om nästa kurs</a>`,
    `        </div>`
  ].join("\n");
  // Utan kursstart: samma kort, men utan tider och bokningsknapp.
  if (!c.start) {
    open[0] += ">";
    return [...open, none(false, "Inget datum just nu", "No date right now"), `      </article>`].join("\n");
  }
  const [y, m, d] = c.start.split("-").map(Number);
  const dl = [["Start", "Starts", `${d} ${MONTHS_LONG[m - 1]} ${y}`, `${d} ${MONTHS_EN[m - 1]} ${y}`],
    ["Tid", "Time", c.day.sv, c.day.en], ["Plats", "Venue", c.venue, c.venueEn || c.venue]]
    .map(([k, ken, v, ven]) => `<div>${t("dt", k, ken)}${t("dd", v, ven)}</div>`).join("");
  // Bokningen stängs när första kurstillfället börjar (klockslaget i "day").
  const [, hh, mm] = c.day.sv.match(/(\d{1,2})[.:](\d{2})/) || [null, "23", "59"];
  const until = new Date(`${c.start}T${hh.padStart(2, "0")}:${mm}:00${data.stockholmOffset(c.start)}`).getTime();
  open[0] += ` data-course="${until}">`;
  return [
    ...open,
    `        <dl>${dl}</dl>`,
    `        <a class="btn" href="${c.url}" target="_blank" rel="noopener" ${en(`Book a class with ${c.name}`)}>Boka kurs med ${c.name}</a>`,
    none(true, "Kursen har börjat", "The class has started"),
    `      </article>`
  ].join("\n");
}

const EVENT_TEXT = {
  sv: 'Vi zappar mellan såpa, film och bloopers. Du får gärna ropa ett förslag eller bara luta dig tillbaka. Ingen behöver gå upp på scen. Ät middag innan du kommer. I baren finns dryck med och utan alkohol, chips och ibland godis. Lokalen ligger en trappa ner och saknar hiss.',
  en: 'We flip between soap operas, films and bloopers. Suggest something or sit back and watch. You’ll never have to get on stage. Have dinner first. The bar sells alcoholic and non-alcoholic drinks, crisps and sometimes sweets. The theatre is down one flight of stairs with no lift.'
};
const FACTS = [
  ["Slams Fiction · Improviserad komedi med Slams i Stockholm", "Slams Fiction · Live improv comedy by Slams in Stockholm"],
  ["Presens improkällare · Tegelbruksvägen 28, Midsommarkransen", "Presens Impro Theatre · Tegelbruksvägen 28, Midsommarkransen"],
  ["150 kr per person", "SEK 150 per person"],
  ["Insläpp 19.00 · Show 19.30–cirka 21.30 inklusive paus", "Doors 7 pm · Show 7.30–approx. 9.30 pm including an interval"],
  ["Spelas på svenska · Frivilliga publikförslag · Inga förkunskaper behövs", "Performed in Swedish · Suggestions optional · No experience needed"]
];

// Egna evenemangssidor. Meny och sidfot lånas från /shower/.
function writeEventPages(now) {
  const source = readFileSync(join(ROOT, "shower/index.html"), "utf8");
  const deeper = (html) => html.replace(/(href|src)="\.\.\//g, '$1="../../').replace(/ aria-current="page"/g, "");
  const nav = deeper(source.match(/<nav class="nav"[\s\S]*?<\/nav>/)[0]);
  const footer = deeper(source.match(/<footer class="footer">[\s\S]*?<\/footer>/)[0]);
  const urls = [];
  for (const show of SHOWS.filter(hasPage)) {
    const d = longDate(show.date), path = slug(show), url = `${SITE}/${path}`, past = isPastShow(show, now);
    const title = { sv: `${show.sv}, ${d.sv}`, en: `${show.en}, ${d.en}` };
    const event = { "@context": "https://schema.org", ...eventOf(show, now) };
    const ended = `<div class="ended"${past ? "" : " hidden"}>${t("p", "Föreställningen har spelats", "This show has ended", 'class="lead strong"')}<a class="btn" href="../" ${en("See upcoming shows")}>Se kommande shower</a></div>`;
    const html = `<!DOCTYPE html>
<html lang="sv" data-title-en="${esc(title.en)} – Slams" data-desc-en="${esc(show.intro.en)}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>document.documentElement.classList.add("js");</script>
<title>${esc(title.sv)} – Slams</title>
<meta name="description" content="${esc(show.intro.sv)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(title.sv)} – Slams">
<meta property="og:description" content="${esc(show.intro.sv)}">
<meta property="og:image" content="${SITE}/assets/web/bild-101.jpg">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="Slams">
<meta property="og:locale" content="sv_SE">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../../assets/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="../../assets/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600&amp;display=swap">
<link rel="stylesheet" href="../../assets/fonts/fonts.css">
<link rel="stylesheet" href="../../site.css">
</head>
<body>
<a class="skip-link" href="#main" data-en="Skip to content">Hoppa till innehållet</a>
<header class="top">${nav}</header>
<main id="main">
<section class="section event" data-start="${data.startTime(show)}">
  ${t("h1", show.sv, show.en)}
  <p class="show-date"><time datetime="${show.date}T${show.time}" ${en(d.en)}>${d.sv}</time> · ${clock(show)}</p>
  ${show.guestPhoto ? guestImage(show, "../../", 'class="event-guest" ') : ""}
  ${t("p", show.intro.sv, show.intro.en, 'class="lead"')}
  <ul class="facts">${FACTS.map(([a, b]) => t("li", a, b)).join("")}</ul>
  ${past ? "" : `<div class="upcoming">${ticketControl(show)}</div>`}
  ${ended}
  ${t("p", EVENT_TEXT.sv, EVENT_TEXT.en)}
  <p class="links"><a href="../../fragor-och-svar/" ${en("Plan your visit")}>Mer inför besöket</a><a href="../" ${en("All shows and tickets")}>Alla shower och biljetter</a></p>
</section>
</main>
${footer}
<script type="application/ld+json">
${JSON.stringify(event, null, 2)}
</script>
<script src="../../site.js"></script>
</body>
</html>
`;
    mkdirSync(join(ROOT, path), { recursive: true });
    writeFileSync(join(ROOT, path, "index.html"), html);
    urls.push([path, "0.7"]);
    console.log(`skrev ${path}index.html`);
  }
  return urls;
}

const BLOCKS = {
  cards: (page, now) => SHOWS
    .filter((show) => !isPastShow(show, now) && (page.filter !== "fiction" || data.isFiction(show)))
    .map((show) => card(show, page.base)).join("\n"),
  shows: (page, now) => SHOWS
    .filter((show) => !isPastShow(show, now))
    .map((show) => row(show, page.base, false)).join("\n"),
  history: (page, now) => SHOWS
    .filter((show) => isPastShow(show, now))
    .reverse()
    .map((show) => row(show, page.base, true)).join("\n"),
  events: (page, now) => eventsJsonLd(page.filter, now),
  datum: (page, now) => dateBlock(page, now, false),
  datumrows: (page, now) => dateBlock(page, now, true),
  courses: (page) => COURSES.map((c) => courseCard(c, page.base)).join("\n")
};

// ------------------------------------------------------------ strukturerad data

const FICTION_ID = `${SITE}/slams-fiction/#series`;

function placeOf(show) {
  const venue = data.venueOf(show);
  const place = { "@type": "Place", name: venue.name };
  if (venue.alternateName) place.alternateName = venue.alternateName;
  place.address = { "@type": "PostalAddress", ...venue.address };
  return place;
}

// Passerade shower behåller sitt event — det är riktig historik — men tappar
// sitt erbjudande. Att ligga kvar som InStock på en show som varit är det som
// gjorde den gamla, handskrivna JSON-LD:n fel.
function offersOf(show, isPast) {
  if (isPast) return null;
  const t = show.tickets;
  const offer = {
    "@type": "Offer",
    price: String(show.price),
    priceCurrency: "SEK",
    url: t.url,
    availability: t.status === "soon" ? "https://schema.org/PreOrder" : t.status === "soldout" ? "https://schema.org/SoldOut" : "https://schema.org/InStock"
  };
  if (t.validFrom) offer.validFrom = t.validFrom;
  if (t.status !== "soon") offer.category = "primary";
  return offer;
}

function eventOf(show, now) {
  const venue = data.venueOf(show);
  const isPast = data.startTime(show) < now;

  const event = {
    "@type": "TheaterEvent",
    name: show.sv
  };
  if (data.isFiction(show)) event.superEvent = { "@id": FICTION_ID };

  Object.assign(event, {
    startDate: data.startISO(show),
    endDate: data.endISO(show),
    doorTime: data.doorISO(show),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    inLanguage: "sv",
    url: hasPage(show) ? `${SITE}/${slug(show)}` : data.isFiction(show) ? `${SITE}/slams-fiction/` : `${SITE}/shower/`,
    image: `${SITE}/assets/hero-slams.jpg`,
    description: show.intro ? show.intro.sv : DESCRIPTIONS[show.desc].sv,
    location: placeOf(show),
    performer: { "@id": `${SITE}/#slams` },
    organizer: { "@type": "Organization", ...venue.organizer }
  });

  const offers = offersOf(show, isPast);
  if (offers) event.offers = offers;
  return event;
}

function seriesNode() {
  const venue = data.VENUES.kransen;
  return {
    "@type": "EventSeries",
    "@id": FICTION_ID,
    name: "Slams Fiction",
    url: `${SITE}/slams-fiction/`,
    description:
      "Slams Fiction är Slams egen återkommande show i Presens improkällare i Midsommarkransen i Stockholm. Ingenting är skrivet i förväg — hela kvällen byggs på publikens förslag och spelas bara en gång. Varje föreställning har en inbjuden gäst. Start 19:30, cirka två timmar inklusive paus, biljett 150 kr.",
    inLanguage: "sv",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: venue.name,
      alternateName: venue.alternateName,
      address: { "@type": "PostalAddress", ...venue.address }
    },
    performer: { "@id": `${SITE}/#slams` },
    organizer: { "@type": "Organization", ...venue.organizer },
    offers: {
      "@type": "Offer",
      price: "150",
      priceCurrency: "SEK",
      url: "https://presensimpro.se/forestallningar/?#kransenshower"
    }
  };
}

function eventsJsonLd(filter, now) {
  const list = filter === "fiction" ? SHOWS.filter(data.isFiction) : SHOWS;
  const graph = [seriesNode(), ...list.map((s) => eventOf(s, now))];
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 2);
  return `<script type="application/ld+json" id="events-schema">\n${json}\n</script>`;
}

// ------------------------------------------------------------------- skrivning

function replaceBlock(source, marker, body, file) {
  const start = `<!-- ${marker}:start -->`;
  const end = `<!-- ${marker}:end -->`;
  const pattern = new RegExp(`${start}[\\s\\S]*?${end}`);
  if (!pattern.test(source)) {
    throw new Error(`Hittade inte markören ${start} … ${end} i ${file}`);
  }
  return source.replace(pattern, `${start}\n${body}\n${end}`);
}

const now = Date.now();

// blocks: vilka markörer sidan har och som ska fyllas i.
const PAGES = [
  { file: "index.html", base: "", filter: null, blocks: ["datum", "events"] },
  { file: "shower/index.html", base: "../", filter: null, blocks: ["datumrows", "history", "events"] },
  { file: "slams-fiction/index.html", base: "../", filter: "fiction", blocks: ["datum", "events"] },
  { file: "rolig-dejt-stockholm/index.html", base: "../", filter: "fiction", blocks: ["datum"] },
  { file: "rolig-fredag-stockholm/index.html", base: "../", filter: "fiction", blocks: ["datum"] },
  { file: "alternativ-till-standup-stockholm/index.html", base: "../", filter: "fiction", blocks: ["datum"] },
  { file: "ga-kurs/index.html", base: "../", filter: null, blocks: ["courses"] }
];

for (const page of PAGES) {
  const path = join(ROOT, page.file);
  let html = readFileSync(path, "utf8");
  for (const name of page.blocks) html = replaceBlock(html, name, BLOCKS[name](page, now), page.file);
  writeFileSync(path, html);
  console.log(`skrev ${page.file}`);
}

// Sitemapen får dagens datum som lastmod — den ändras i praktiken varje gång
// showlistan gör det.
const eventUrls = writeEventPages(now);

const today = new Date().toISOString().slice(0, 10);
const URLS = [
  ["", "1.0"], ["shower/", "0.9"], ["slams-fiction/", "0.8"], ["ensemblen/", "0.6"], ["om-impro/", "0.6"],
  ["fragor-och-svar/", "0.6"], ["ga-kurs/", "0.6"], ["anlita-oss/", "0.7"],
  ["rolig-dejt-stockholm/", "0.6"], ["rolig-fredag-stockholm/", "0.6"], ["alternativ-till-standup-stockholm/", "0.6"],
  ["presentkort-improteater-stockholm/", "0.6"], ...eventUrls
];
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...URLS.flatMap(([path, priority]) => [
    "  <url>",
    `    <loc>${SITE}/${path}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    "    <changefreq>monthly</changefreq>",
    `    <priority>${priority}</priority>`,
    "  </url>"
  ]),
  "</urlset>",
  ""
].join("\n");

writeFileSync(join(ROOT, "sitemap.xml"), sitemap);
console.log("skrev sitemap.xml");
