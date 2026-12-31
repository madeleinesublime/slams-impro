// Slams – småfunktioner. Sidorna fungerar utan JavaScript.
(() => {
  "use strict";

  // Gamla länkar till ankare på startsidan går nu till egna sidor.
  const OLD = { "#shows": "shower/", "#fiction": "slams-fiction/", "#ensemble": "ensemblen/",
    "#impro": "om-impro/", "#faq": "fragor-och-svar/", "#hire": "anlita-oss/" };
  const home = document.querySelector(".hero-home");
  if (home && OLD[location.hash]) location.replace(OLD[location.hash]);

  // Dölj shower som redan börjat, även om sajten inte byggts om sedan dess.
  const upcoming = (el) => Number(el.dataset.start) > Date.now();
  for (const block of document.querySelectorAll(".datum")) {
    let left = 0;
    for (const show of block.querySelectorAll(".show")) {
      show.hidden = !upcoming(show);
      if (!show.hidden) left++;
    }
    block.querySelector(".empty").hidden = left > 0;
    const facts = block.querySelector(".datum-facts");
    if (facts) facts.hidden = left === 0;
  }
  for (const el of document.querySelectorAll("[data-until]")) el.hidden = Date.parse(el.dataset.until) < Date.now();
  const event = document.querySelector(".event");
  if (event && !upcoming(event)) {
    event.querySelector(".upcoming")?.remove();
    event.querySelector(".ended").hidden = false;
  }
  for (const card of document.querySelectorAll("[data-course]")) {
    if (Number(card.dataset.course) > Date.now()) continue;
    card.querySelector("dl").hidden = true;
    card.querySelector(".btn").hidden = true;
    card.querySelector(".course-over").hidden = false;
  }
  for (const row of document.querySelectorAll(".rows:not(.rows-past) .row")) row.hidden = !upcoming(row);

  // Köpknappen längst ner i mobilen visas när sidhuvudet har rullat förbi,
  // och göms igen när datumen syns.
  const bar = document.querySelector(".buybar");
  const head = document.querySelector("header");
  if (bar && head && "IntersectionObserver" in window) {
    const seen = new Set();
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) seen[entry.isIntersecting ? "add" : "delete"](entry.target);
      bar.classList.toggle("is-on", seen.size === 0);
    });
    for (const el of [head, document.getElementById("datum"), document.querySelector(".footer")]) if (el) watch.observe(el);
  }

  // Hamburgermenyn i mobilen.
  const toggle = document.querySelector(".nav-toggle");
  const menu = document.getElementById("nav-list");
  const setMenu = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("open", open);
  };
  toggle?.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu?.classList.contains("open")) { setMenu(false); toggle.focus(); }
  });

  // Språkval SV/EN. Svenskan står i HTML:en, engelskan i data-en-attribut.
  const root = document.documentElement;
  const description = document.querySelector('meta[name="description"]');
  const swedish = { title: document.title, desc: description?.content };
  const stored = () => { try { return localStorage.getItem("slams-lang"); } catch { return null; } };
  let lang = new URLSearchParams(location.search).get("lang") || stored() || "sv";
  const setLang = (next) => {
    lang = next === "en" ? "en" : "sv";
    const en = lang === "en";
    root.lang = lang;
    for (const el of document.querySelectorAll("[data-en]")) {
      el.dataset.sv ??= el.innerHTML;
      el.innerHTML = en ? el.dataset.en : el.dataset.sv;
    }
    for (const [attr, key] of [["alt", "Alt"], ["aria-label", "AriaLabel"]]) {
      for (const el of document.querySelectorAll(`[data-en-${attr}]`)) {
        el.dataset["sv" + key] ??= el.getAttribute(attr);
        el.setAttribute(attr, en ? el.getAttribute(`data-en-${attr}`) : el.dataset["sv" + key]);
      }
    }
    for (const el of document.querySelectorAll("[data-href-en]")) {
      el.dataset.svHref ??= el.getAttribute("href");
      el.setAttribute("href", en ? el.dataset.hrefEn : el.dataset.svHref);
    }
    document.title = en && root.dataset.titleEn ? root.dataset.titleEn : swedish.title;
    if (description) description.content = en && root.dataset.descEn ? root.dataset.descEn : swedish.desc;
    for (const button of document.querySelectorAll("[data-lang]")) {
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
    }
  };
  for (const button of document.querySelectorAll("[data-lang]")) {
    button.addEventListener("click", () => {
      setLang(button.dataset.lang);
      try { localStorage.setItem("slams-lang", lang); } catch { /* valet gäller då bara den här sidan */ }
    });
  }
  if (lang === "en") setLang("en");

  // Publikcitaten på startsidan turas om. Pausar när musen ligger över,
  // och vid minskad rörelse visas båda under varandra.
  const quotes = document.querySelector(".quotes");
  if (quotes && quotes.children.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let current = 0;
    quotes.classList.add("rotating");
    quotes.children[current].classList.add("is-on");
    setInterval(() => {
      if (quotes.matches(":hover")) return;
      quotes.children[current].classList.remove("is-on");
      current = (current + 1) % quotes.children.length;
      quotes.children[current].classList.add("is-on");
    }, 8000);
  }

  // Ensemblen: väljaren byter alla porträtt på en gång (porträtt, leopard, scen).
  const people = document.querySelector(".people[data-look]");
  const looks = document.querySelectorAll(".look-picker button");
  for (const button of looks) {
    button.addEventListener("click", () => {
      people.dataset.look = button.dataset.look;
      for (const other of looks) other.setAttribute("aria-pressed", String(other === button));
    });
  }

  // Kopiera-knappen (meddelandet till kompisarna).
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(document.getElementById(button.dataset.copy).textContent);
      } catch { return; }
      const label = button.textContent;
      button.textContent = button.dataset[lang === "en" ? "doneEn" : "doneSv"];
      setTimeout(() => { button.textContent = label; }, 2000);
    });
  }

  // Scengeneratorn på Om impro.
  const SUGG = { sv: {
    a: ["En tvättstuga kl 03:00", "Ett kassaskåp inifrån", "Midsommarkransens tunnelbaneperrong", "En bilprovning", "Ett bröllop utan brudpar", "En rymdfärja med dålig wifi", "En saloon i Norrland", "En parkbänk i regn"],
    b: ["Två syskon som inte pratat på tolv år", "Chefen och den nyanställda", "Bankrånare och deras terapeut", "Ett gammalt par på första dejten igen", "Rivaliserande primadonnor", "Kapten och en väldigt trött besättning"],
    c: ["dyker en kexchoklad upp", "börjar alla tala i rim", "kommer banditen tillbaka", "visar det sig att någon är utomjording", "tar strömmen slut", "bryter någon ut i opera", "rånas banken tvärs över gatan"]
  }, en: {
    a: ["A laundry room at 3 AM", "The inside of a safe", "A subway platform in Midsommarkransen", "A car inspection", "A wedding with no couple", "A space shuttle with bad wifi", "A saloon up north", "A park bench in the rain"],
    b: ["Two siblings who haven't spoken in twelve years", "The boss and the new hire", "Bank robbers and their therapist", "An old couple on a first date again", "Rival prima donnas", "A captain and a very tired crew"],
    c: ["a chocolate bar shows up", "everyone starts speaking in rhyme", "the bandit rides back in", "someone turns out to be an alien", "the power goes out", "someone bursts into opera", "the bank across the street gets robbed"]
  } };
  document.getElementById("gen-btn")?.addEventListener("click", () => {
    for (const key of ["a", "b", "c"]) {
      const el = document.querySelector(`[data-gen="${key}"]`);
      const current = SUGG[lang][key].indexOf(el.textContent);
      let i = Math.floor(Math.random() * SUGG[lang][key].length);
      if (i === current) i = (i + 1) % SUGG[lang][key].length;
      el.textContent = SUGG[lang][key][i];
      // Håll båda språken i takt, så att förslaget står kvar vid språkbyte.
      el.dataset.sv = SUGG.sv[key][i];
      el.dataset.en = SUGG.en[key][i];
    }
  });

  // Bokningsformuläret öppnar besökarens mejlprogram.
  document.getElementById("hire-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const [n, m, o, s] = lang === "en"
      ? ["Name", "Email", "Occasion", "Booking request for Slams – "]
      : ["Namn", "E-post", "Tillfälle", "Förfrågan till Slams – "];
    const body = [`${n}: ${data.get("name")}`, `${m}: ${data.get("email")}`,
      `${o}: ${data.get("occasion")}`, "", data.get("message")].join("\n");
    const subject = s + data.get("name");
    location.href = `mailto:slamsimpro@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
})();
