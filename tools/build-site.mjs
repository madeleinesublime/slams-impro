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

import { readFileSync, writeFileSync } from "node:fs";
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
  events: (page, now) => eventsJsonLd(page.filter, now)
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
    availability: t.status === "soon" ? "https://schema.org/PreOrder" : "https://schema.org/InStock"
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
    url: data.isFiction(show) ? `${SITE}/slams-fiction/` : `${SITE}/shower/`,
    image: `${SITE}/assets/hero-slams.jpg`,
    description: DESCRIPTIONS[show.desc].sv,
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
  { file: "index.html", base: "", filter: null, blocks: ["cards", "events"] },
  { file: "shower/index.html", base: "../", filter: null, blocks: ["shows", "history", "events"] },
  { file: "slams-fiction/index.html", base: "../", filter: "fiction", blocks: ["cards", "events"] }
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
const today = new Date().toISOString().slice(0, 10);
const URLS = [
  ["", "1.0"], ["shower/", "0.9"], ["slams-fiction/", "0.8"], ["ensemblen/", "0.6"], ["om-impro/", "0.6"],
  ["fragor-och-svar/", "0.6"], ["ga-kurs/", "0.6"], ["anlita-oss/", "0.7"]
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
