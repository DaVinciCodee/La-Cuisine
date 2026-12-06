// Écran de chargement à l'entrée d'une pièce de la Demeure, comme celui du
// Studio : l'icône de la pièce, son nom, une barre qui avance pendant que la
// photo de fond et les polices arrivent. À charger en premier dans <body> :
//   <script src="js/room-splash.js" data-room="cinema"></script>
(() => {
  const ROOMS = {
    lecture: {
      name: "La Bibliothèque", text: "On allume les lampes…", accent: "#e3b766", bg: "#2a1c10",
      icon: `<path d="M24 13c-4-3-10-4-17-3v26c7-1 13 0 17 3 4-3 10-4 17-3V10c-7-1-13 0-17 3z"/><path d="M24 13v26"/><path d="M11 17c3-.3 6 .2 9 1.4M11 23c3-.3 6 .2 9 1.4M28 18.4c3-1.2 6-1.7 9-1.4M28 24.4c3-1.2 6-1.7 9-1.4"/>`,
    },
    cinema: {
      name: "Le Cinéma", text: "Les lumières s'éteignent…", accent: "#e8a96a", bg: "#2a0b0d",
      icon: `<rect x="7" y="19" width="34" height="21" rx="2"/><path d="M7 19l31-9 2 6.5"/><path d="M15 19.6l4-6.5M24 17l4-6.5M33 14.4l4-6.5"/><path d="M7 26h34"/>`,
    },
    scriptorium: {
      name: "Le Scriptorium", text: "On taille les plumes…", accent: "#e3b766", bg: "#16223f",
      icon: `<path d="M38 6c-9 2-17 9-21 19l-3 9 8-6c9-4 15-12 16-22z"/><path d="M14 34L9 42"/><path d="M22 20c3 0 6 1 8 3"/><path d="M24 42h16"/>`,
    },
    sport: {
      name: "Le Sport", text: "On lace les chaussures…", accent: "#e8c27a", bg: "#1f2a14",
      icon: `<circle cx="30" cy="9" r="3.2"/><path d="M27 15l-5 10 7 5-3 10"/><path d="M17 21l6-5.5 6 3 4 5"/><path d="M22 25l-6 5-6-1"/>`,
    },
    restaurant: {
      name: "Le Grand Restaurant", text: "On dresse les tables…", accent: "#e3b766", bg: "#2a100a",
      icon: `<path d="M8 34h32"/><path d="M11 34a13 13 0 0 1 26 0"/><path d="M24 21v-3"/><circle cx="24" cy="16" r="2"/><path d="M6 38h36"/>`,
    },
  };
  const room = ROOMS[document.currentScript?.dataset.room];
  if (!room) return;
  // Seulement en entrant dans la pièce (depuis la Demeure ou le Studio), pas en
  // revenant d'un de ses rayons
  try {
    const from = document.referrer ? new URL(document.referrer) : null;
    if (from && from.origin === location.origin && !/^\/(index\.html|studio\.html)?$/.test(from.pathname) && from.pathname !== location.pathname) return;
  } catch {}

  const MIN_MS = 800;
  const MAX_MS = 5000;
  const started = performance.now();

  const style = document.createElement("style");
  style.textContent = `
    .room-splash {
      position: fixed; inset: 0; z-index: 1000;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1rem;
      background: radial-gradient(40rem 30rem at 50% 45%, ${room.bg}, #0b0604 70%);
      transition: opacity .7s ease, visibility 0s .7s;
    }
    .room-splash.is-done { opacity: 0; visibility: hidden; pointer-events: none; }
    .room-splash svg { width: 4.2rem; height: 4.2rem; color: ${room.accent}; filter: drop-shadow(0 0 0.8rem ${room.accent}66); animation: rs-glow 2.4s ease-in-out infinite; }
    .room-splash-name { font-family: "Cormorant Garamond", Georgia, serif; font-size: 1.5rem; font-style: italic; font-weight: 600; letter-spacing: 0.04em; color: ${room.accent}; }
    .room-splash-track { width: 12rem; height: 3px; overflow: hidden; border-radius: 2px; background: ${room.accent}26; }
    .room-splash-bar { display: block; width: 0; height: 100%; background: ${room.accent}; box-shadow: 0 0 0.5rem ${room.accent}; transition: width .3s ease; }
    .room-splash-text { font-family: "Inter", system-ui, sans-serif; font-size: 0.72rem; letter-spacing: 0.08em; color: #c8b79c; }
    @keyframes rs-glow { 50% { opacity: .65; } }
    @media (prefers-reduced-motion: reduce) { .room-splash svg { animation: none; } }`;
  document.head.append(style);

  const el = document.createElement("div");
  el.className = "room-splash";
  el.setAttribute("role", "status");
  el.setAttribute("aria-live", "polite");
  el.innerHTML = `
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${room.icon}</svg>
    <span class="room-splash-name">${room.name}</span>
    <span class="room-splash-track"><span class="room-splash-bar"></span></span>
    <span class="room-splash-text">${room.text}</span>`;
  document.body.prepend(el);
  const bar = el.querySelector(".room-splash-bar");

  // La barre avance doucement jusqu'à 90 %, puis termine quand tout est prêt
  let pct = 0;
  const tick = setInterval(() => { pct += (90 - pct) * 0.12; bar.style.width = `${pct}%`; }, 120);

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const photoReady = () => new Promise((resolve) => {
    const bg = document.querySelector(".photo-bg, .ec-decor .dc-photo");
    const url = bg && getComputedStyle(bg).backgroundImage.match(/url\(["']?([^"')]+)["']?\)/)?.[1];
    if (!url) return resolve();
    const img = new Image();
    img.onload = img.onerror = () => resolve();
    img.src = url;
  });

  const ready = new Promise((r) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", r, { once: true }) : r()))
    // La page choisit son fond au démarrage : on laisse son script passer
    .then(() => wait(0))
    .then(() => Promise.all([photoReady(), document.fonts?.ready]));

  Promise.race([ready, wait(MAX_MS)]).then(async () => {
    const elapsed = performance.now() - started;
    if (elapsed < MIN_MS) await wait(MIN_MS - elapsed);
    clearInterval(tick);
    bar.style.width = "100%";
    await wait(250);
    el.classList.add("is-done");
    setTimeout(() => el.remove(), 800);
  });
})();
