// L'accueil de La Cuisine : le fond choisi (Ambiance) et quatre ardoises,
// une par partie de la carte : apéros, entrées, plats, desserts.
(() => {
  const R = window.RESTO;
  R.mountAmbiance("accueil");
  const icon = (c) =>
    `<svg class="cat-icon" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${c.icon}</svg>`;
  document.getElementById("resto-boards").innerHTML = R.courses.map((c) => `
    <a class="board" href="carte.html?type=${c.id}">
      ${icon(c)}
      <span class="board-text">
        <span class="board-name">${c.name}</span>
      </span>
    </a>`).join("");
})();
