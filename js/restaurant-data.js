// Données de La Cuisine : la carte (apéros, entrées, plats, desserts) et les fonds au
// choix, tous dessinés (images/restaurant/dessins/).
window.RESTO = {
  // Les ambiances : chaque page retient son fond (voir applyBackdrop)
  backdrops: [
    // Les décors féeriques
    { id: "foret", name: "La forêt enchantée", photo: "images/restaurant/dessins/foret.svg", credit: { drawn: true } },
    { id: "chateau", name: "Le château dans les nuages", photo: "images/restaurant/dessins/chateau.svg", credit: { drawn: true } },
    { id: "chaumiere", name: "La chaumière sous la neige", photo: "images/restaurant/dessins/chaumiere.svg", credit: { drawn: true } },
    { id: "lanternes", name: "Les lanternes", photo: "images/restaurant/dessins/lanternes.svg", credit: { drawn: true } },
    { id: "aurores", name: "Le lac aux aurores", photo: "images/restaurant/dessins/aurores.svg", credit: { drawn: true } },
    // Les décors dessinés (images/restaurant/dessins/)
    { id: "etoiles", name: "La table des étoiles", photo: "images/restaurant/dessins/etoiles.svg", credit: { drawn: true } },
    { id: "grand-salon", name: "Le Grand Salon", photo: "images/restaurant/dessins/grand-salon.svg", credit: { drawn: true } },
    { id: "cuivres", name: "Les cuivres", photo: "images/restaurant/dessins/cuivres.svg", credit: { drawn: true } },
    { id: "pergola", name: "La pergola", photo: "images/restaurant/dessins/pergola.svg", credit: { drawn: true } },
    { id: "bistrot", name: "Le bistrot sous la pluie", photo: "images/restaurant/dessins/bistrot.svg", credit: { drawn: true } },
    { id: "affiche", name: "L'affiche", photo: "images/restaurant/dessins/affiche.svg", credit: { drawn: true } },
    { id: "verriere", name: "La verrière", photo: "images/restaurant/dessins/verriere.svg", credit: { drawn: true } },
  ],

  // La carte : le moment du repas. Chaque recette appartient à une seule partie.
  courses: [
    {
      id: "aperos", name: "Apéros", none: "Aucun apéro",
      // deux verres qui trinquent
      icon: `<path d="M12 8h10l-1 10a4 4 0 0 1-8 0z"/><path d="M17 22v14M12 36h10"/><path d="M26 8h10l-1 10a4 4 0 0 1-8 0z"/><path d="M31 22v14M26 36h10"/><path d="M14 13h6M28 13h6"/>`,
    },
    {
      id: "entrees", name: "Entrées", none: "Aucune entrée",
      icon: `<path d="M8 27h32a16 16 0 0 1-32 0z"/><path d="M15 21c2-3 5-3 7 0M25 18c2-3 6-3 8 1"/><path d="M14 43h20"/>`,
    },
    {
      id: "plats", name: "Plats", none: "Aucun plat",
      icon: `<path d="M9 30a15 15 0 0 1 30 0"/><path d="M6 30h36"/><path d="M24 15v-3"/><circle cx="24" cy="10.5" r="1.8"/><path d="M10 36h28"/>`,
    },
    {
      id: "desserts", name: "Desserts", none: "Aucun dessert",
      icon: `<path d="M10 34l14-20 14 20z"/><path d="M10 34h28v5H10z"/><path d="M17 24h14"/><circle cx="24" cy="10" r="2.4"/>`,
    },
  ],
};

// Petits outils partagés par les pages
window.RESTO.creditHtml = ({ place, author, license, page, drawn }) => drawn
  ? "Dessin pour La Cuisine"
  : `Photo : <a href="${page}" target="_blank" rel="noopener">${place}</a> · ${author} · ${license}`;

// ── Le fond de chaque page ────────────────────────────────────────────
// Chaque page (l'accueil, chaque partie de la carte) retient son propre fond ;
// une page jamais réglée prend celui de l'accueil.
const BACKDROP_KEY = "resto-backdrop";
const backdropKey = (pageId) => (pageId === "accueil" ? BACKDROP_KEY : `${BACKDROP_KEY}:${pageId}`);
const readKey = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
window.RESTO.currentBackdrop = (pageId = "accueil") => {
  const { backdrops } = window.RESTO;
  const id = readKey(backdropKey(pageId)) || readKey(BACKDROP_KEY);
  return backdrops.find((b) => b.id === id) || backdrops[0];
};
window.RESTO.applyBackdrop = (pageId = "accueil", id = null) => {
  if (id) { try { localStorage.setItem(backdropKey(pageId), id); } catch {} }
  const b = window.RESTO.currentBackdrop(pageId);
  document.querySelector(".photo-bg").style.backgroundImage = `url("${b.photo}")`;
  document.getElementById("photo-credit").innerHTML = window.RESTO.creditHtml(b.credit);
  return b;
};

// Bouton « Ambiance » : les vignettes des fonds, un clic change celui de la page
window.RESTO.mountAmbiance = (pageId) => {
  const { backdrops, applyBackdrop, currentBackdrop } = window.RESTO;
  const btn = document.getElementById("ambiance-btn");
  const panel = document.getElementById("ambiance");
  applyBackdrop(pageId);
  function render() {
    const current = currentBackdrop(pageId).id;
    panel.innerHTML = backdrops.map((b) => `
      <button type="button" class="amb${b.id === current ? " is-active" : ""}" data-id="${b.id}"${b.id === current ? ' aria-current="true"' : ""}>
        <span class="amb-photo" style="background-image:url('${b.photo}')"></span>
        <span class="amb-name">${b.name}</span>
      </button>`).join("");
  }
  btn.addEventListener("click", () => {
    panel.hidden = !panel.hidden;
    btn.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) render();
  });
  panel.addEventListener("click", (e) => {
    const b = e.target.closest(".amb");
    if (!b) return;
    applyBackdrop(pageId, b.dataset.id);
    render();
  });
};
