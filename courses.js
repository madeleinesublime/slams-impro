// Slams — kursdatan för /ga-kurs/. Kör `node tools/build-site.mjs` efter ändring.
// Passerad kursstart döljs av site.js (tid och knapp byts mot en kort rad).
export const COURSES = [
  { name: "Ville", start: "2027-02-01", image: "kurs-ville.jpg", height: 1196,
    day: { sv: "Måndagar 17.25–19.25", en: "Mondays 5.25–7.25 pm" }, venue: "PIK Vasastan",
    url: "https://presensimpro.culmas.io/class/v83eqEXtP0bSpTWLLsJd",
    text: { sv: "Ville har nästan tio års erfarenhet av impro och många timmar på scen med både Slams och Presens huvudensemble.",
      en: "Ville brings nearly a decade of improv experience from performing with Slams and the Presens main ensemble." } },
  { name: "Bastian", start: "2027-02-02", image: "kurs-bastian.jpg", height: 1200,
    day: { sv: "Tisdagar 19.35–21.35", en: "Tuesdays 7.35–9.35 pm" }, venue: "PIK Vasastan",
    url: "https://presensimpro.culmas.io/class/d9fUcNBhMXTmaeRW3jnv",
    text: { sv: "Stora karaktärer och ett smittande gott humör. Bastian har spelat med Presens i fyra år och får nya improvisatörer att känna sig hemma.",
      en: "Known for big characters and infectious good humour, Bastian has performed with Presens for four years and makes newcomers feel at home." } },
  { name: "Madeleine", start: "2027-02-04", image: "kurs-madeleine.jpg", height: 1200,
    day: { sv: "Torsdagar 18.00–20.00", en: "Thursdays 6–8 pm" }, venue: "Presens improkällare, Midsommarkransen",
    venueEn: "Presens Impro Theatre, Midsommarkransen",
    url: "https://presensimpro.culmas.io/class/nyPFKks6mbma8ZSDBtlQ",
    text: { sv: "Madeleine har spelat i Presens house team och står ofta på scen i Kransen. Hon tar med sig sin improglädje och sin förkärlek för oväntade idéer in i kursrummet.",
      en: "Madeleine has performed with the Presens house team and is a regular on the Kransen stage. She brings a love of improv and unexpected ideas to class." } }
];
