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
  for (const list of document.querySelectorAll(".cards")) {
    const max = Number(list.dataset.max || 5);
    let shown = 0;
    for (const card of list.children) card.hidden = !(upcoming(card) && ++shown <= max);
  }
  for (const row of document.querySelectorAll(".rows:not(.rows-past) .row")) row.hidden = !upcoming(row);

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

  // Porträtten på Ensemblen: 1 → 2 → 1, och för dem med tre bilder 1 → 2 → 1 → 3.
  for (const flip of document.querySelectorAll(".flip")) {
    const hasThird = Boolean(flip.querySelector(".alt-c"));
    flip.addEventListener("click", () => {
      flip.classList.add("is-tapped");
      if (flip.dataset.show) {
        delete flip.dataset.show;
        if (hasThird) flip.dataset.alt = flip.dataset.alt === "c" ? "b" : "c";
        return;
      }
      flip.dataset.show = hasThird && flip.dataset.alt === "c" ? "c" : "b";
    });
    // Nästa gång musen kommer tillbaka förhandsvisar hover igen.
    flip.addEventListener("mouseleave", () => {
      if (!flip.dataset.show) flip.classList.remove("is-tapped");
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
      : ["Namn", "Mejl", "Tillfälle", "Förfrågan till Slams – "];
    const body = [`${n}: ${data.get("name")}`, `${m}: ${data.get("email")}`,
      `${o}: ${data.get("occasion")}`, "", data.get("message")].join("\n");
    const subject = s + data.get("name");
    location.href = `mailto:slamsimpro@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
})();
