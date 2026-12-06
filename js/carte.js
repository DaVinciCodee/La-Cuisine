// Page d'une partie de la carte (apéros, entrées, plats, desserts) : le menu en pages,
// la recette ouverte, et la fiche pour en ajouter ou en modifier une.
(() => {
  const { courses, mountAmbiance } = window.RESTO;
  const R = window.RECIPES;
  const { esc } = R;
  const type = new URLSearchParams(location.search).get("type");
  const course = courses.find((c) => c.id === type);
  if (!course) { location.replace("index.html"); return; }
  const page = course;

  document.title = `${page.name} · La Cuisine`;
  mountAmbiance(page.id); // chaque partie de la carte a son fond
  document.getElementById("carte-kicker").textContent = "La carte";
  document.getElementById("carte-title").textContent = page.name;

  const errorEl = document.getElementById("carte-error");
  R.setErrorHandler((text) => { errorEl.textContent = text; errorEl.hidden = false; });

  const courseName = (id) => courses.find((c) => c.id === id)?.name || "";

  let recipes = [];
  let openId = null;
  let editId = null;

  // Les recettes de la page, par ordre alphabétique
  const mine = () => recipes
    .filter((r) => r.course === course.id)
    .sort((a, b) => a.title.localeCompare(b.title, "fr"));

  // ── La carte : des pages, une photo par plat ────────────────────────
  const PER_PAGE = 3;
  const wide = matchMedia("(min-width: 900px)");
  const perView = () => (wide.matches ? 2 : 1); // deux pages côte à côte sur grand écran
  let spread = 0;
  // Trois plats par page ; la dernière page prend ce qui reste (7 → 3, 3, 1)
  const menuPages = () => {
    const list = mine(), pages = [];
    for (let at = 0; at < list.length; at += PER_PAGE) pages.push(list.slice(at, at + PER_PAGE));
    return pages.length ? pages : [[]];
  };

  const menuDish = (r) => `
    <button type="button" class="menu-dish${r.id === openId ? " is-open" : ""}" data-id="${esc(r.id)}">
      <span class="menu-dish-photo">${r.photo ? `<img src="${esc(r.photo)}" alt="" loading="lazy" decoding="async">` : `<span class="menu-dish-orn" aria-hidden="true">❦</span>`}</span>
      <span class="menu-dish-text">
        <span class="menu-dish-name">${esc(r.title)}</span>
        <span class="menu-dish-rule" aria-hidden="true"></span>
        <span class="menu-dish-meta">${esc([R.duration(r.time), r.servings ? `${r.servings} pers.` : ""].filter(Boolean).join(" · "))}</span>
      </span>
    </button>`;

  function menuPage(items, index) {
    const dishes = items.map(menuDish).join("");
    return `
      <article class="menu-page">
        ${index === 0 ? `<header class="menu-head"><span class="menu-kicker">La Cuisine</span><h2 class="menu-title">${esc(page.name)}</h2><span class="menu-orn" aria-hidden="true">❦</span></header>` : ""}
        <div class="menu-dishes">${dishes}</div>
        <footer class="menu-folio">${index + 1}</footer>
      </article>`;
  }

  function renderMenu() {
    const pages = menuPages();
    const n = perView();
    const spreads = Math.max(1, Math.ceil(pages.length / n));
    spread = Math.min(Math.max(spread, 0), spreads - 1);
    const shown = pages.slice(spread * n, spread * n + n);
    const first = spread * n + 1, lastPage = spread * n + shown.length;
    // Pour tourner les pages : un bouton rond de chaque côté de la carte
    const side = (step, label, arrow, off) => spreads > 1
      ? `<button type="button" class="menu-side ${step < 0 ? "is-prev" : "is-next"}" data-turn="${step}" aria-label="${label}"${off ? " disabled" : ""}>${arrow}</button>`
      : "";
    listEl.innerHTML = `
      <div class="menu-book">
        <div class="menu-stage">
          ${side(-1, "Page précédente", "‹", spread === 0)}
          <div class="menu-spread${n === 2 ? " is-double" : ""}">${shown.map((p, i) => menuPage(p, spread * n + i)).join("")}${n === 2 && shown.length === 1 ? `<article class="menu-page is-blank"><span class="menu-orn" aria-hidden="true">❦</span></article>` : ""}</div>
          ${side(1, "Page suivante", "›", spread === spreads - 1)}
        </div>
        ${spreads > 1 ? `<span class="menu-pos">${first === lastPage ? `Page ${first}` : `Pages ${first}–${lastPage}`} sur ${pages.length}</span>` : ""}
      </div>`;
  }

  function turn(step) {
    const spreads = Math.ceil(menuPages().length / perView());
    const next = spread + step;
    if (next < 0 || next >= spreads) return;
    spread = next;
    render();
  }
  document.querySelector(".reading-shelf").classList.add("is-menu");
  wide.addEventListener("change", () => { spread = 0; render(); });
  // Flèches ← → pour tourner les pages
  document.addEventListener("keydown", (e) => {
    if (e.target.closest?.("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "ArrowLeft") turn(-1);
    if (e.key === "ArrowRight") turn(1);
  });

  // ── Les recettes ────────────────────────────────────────────────────
  const listEl = document.getElementById("carte-list");
  const countEl = document.getElementById("carte-count");

  function render() {
    const list = mine();
    countEl.textContent = list.length;
    if (list.length) renderMenu();
    else listEl.innerHTML = `<div class="shelf-empty">${course.none} pour l'instant</div>`;
    renderSheet();
  }

  listEl.addEventListener("click", (e) => {
    const turnBtn = e.target.closest("[data-turn]");
    if (turnBtn) { turn(Number(turnBtn.dataset.turn)); return; }
    const card = e.target.closest(".menu-dish");
    if (!card) return;
    openId = openId === card.dataset.id ? null : card.dataset.id;
    closeForm();
    render();
  });

  // ── La recette ouverte ──────────────────────────────────────────────
  const sheetEl = document.getElementById("recipe-sheet");
  // Photos libres copiées depuis Wikimedia Commons : auteur et licence
  const photoCredit = (photo) => {
    const c = window.RECIPE_PHOTO_CREDITS?.[photo];
    return c ? `<p class="rs-credit">Photo : <a href="${esc(c.page)}" target="_blank" rel="noopener">${esc(c.author)}</a> · ${esc(c.license)}</p>` : "";
  };
  function renderSheet() {
    const r = recipes.find((x) => x.id === openId);
    sheetEl.hidden = !r;
    if (!r) { sheetEl.innerHTML = ""; return; }
    const tags = [courseName(r.course)];
    const facts = [R.duration(r.time), r.servings ? `${r.servings} pers.` : ""].filter(Boolean);
    sheetEl.innerHTML = `
      <header class="rs-head">
        ${r.photo ? `<img class="rs-photo" src="${esc(r.photo)}" alt="">` : ""}
        <div class="rs-intro">
          <h2 class="rs-title">${esc(r.title)}</h2>
          <p class="rs-tags">${tags.map((t) => `<span>${esc(t)}</span>`).join("")}</p>
          ${facts.length ? `<p class="rs-facts">${esc(facts.join(" · "))}</p>` : ""}
          ${photoCredit(r.photo)}
          ${r.link ? `<a class="rs-link" href="${esc(r.link)}" target="_blank" rel="noopener">Voir la recette d'origine ↗</a>` : ""}
        </div>
        <div class="rs-tools">
          <button type="button" class="bf-cancel" data-act="edit">Modifier</button>
          <button type="button" class="bf-cancel rs-del" data-act="delete">Supprimer</button>
          <button type="button" class="bf-cancel" data-act="close" aria-label="Fermer la recette">×</button>
        </div>
      </header>
      <div class="rs-body">
        <section>
          <h3 class="rs-label">Ingrédients</h3>
          ${r.ingredients.length ? `<ul class="rs-ingredients">${r.ingredients.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : `<p class="rs-none">—</p>`}
        </section>
        <section>
          <h3 class="rs-label">Préparation</h3>
          ${r.steps.length ? `<ol class="rs-steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : `<p class="rs-none">—</p>`}
        </section>
      </div>`;
  }

  sheetEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const r = recipes.find((x) => x.id === openId);
    if (!r) return;
    if (btn.dataset.act === "close") { openId = null; render(); }
    if (btn.dataset.act === "edit") openForm(r);
    if (btn.dataset.act === "delete") {
      // Deux clics : « Supprimer » puis « Vraiment ? »
      if (!btn.classList.contains("is-confirm")) { btn.classList.add("is-confirm"); btn.textContent = "Vraiment ?"; return; }
      recipes = recipes.filter((x) => x.id !== r.id);
      openId = null;
      R.remove(r.id);
      render();
    }
  });

  // ── Ajout / modification ────────────────────────────────────────────
  const form = document.getElementById("recipe-form");
  const more = document.getElementById("rf-more");
  // Un champ refusé ne doit pas rester caché dans la partie repliée
  form.addEventListener("invalid", () => { more.open = true; }, true);
  document.getElementById("rf-course").innerHTML = courses.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");

  // La photo : un fichier de l'ordinateur, ou une adresse tapée à la main
  const photoInput = form.elements.photo;
  const photoFile = document.getElementById("rf-photo-file");
  const photoPick = document.getElementById("rf-photo-pick");
  const photoClear = document.getElementById("rf-photo-clear");
  const photoPreview = document.getElementById("rf-photo-preview");
  const photoNote = document.getElementById("rf-photo-note");
  const submitBtn = form.querySelector(".bf-submit");

  function showPhotoNote(text = "") {
    photoNote.textContent = text;
    photoNote.hidden = !text;
  }
  function showPhoto() {
    const src = photoInput.value.trim();
    photoClear.hidden = !src;
    photoPreview.hidden = !src;
    if (src) photoPreview.src = src;
    else photoPreview.removeAttribute("src");
  }
  photoPreview.addEventListener("error", () => { photoPreview.hidden = true; });
  photoInput.addEventListener("input", () => { showPhotoNote(); showPhoto(); });
  photoClear.addEventListener("click", () => { photoInput.value = ""; showPhotoNote(); showPhoto(); });
  photoPick.addEventListener("click", () => photoFile.click());
  photoFile.addEventListener("change", async () => {
    const file = photoFile.files[0];
    photoFile.value = ""; // pour pouvoir rechoisir le même fichier
    if (!file) return;
    showPhotoNote("Envoi de l'image…");
    photoPick.disabled = submitBtn.disabled = true;
    try {
      photoInput.value = await R.uploadPhoto(file);
      showPhotoNote();
      showPhoto();
    } catch (err) {
      showPhotoNote(err.message === "server"
        ? "Envoi impossible : le serveur n'est pas à jour, ferme la fenêtre « La Cuisine », puis double-clique sur « lancer-cuisine »."
        : "Ce fichier n'a pas pu être lu comme une image. Essaie un JPEG ou un PNG.");
    } finally {
      photoPick.disabled = submitBtn.disabled = false;
    }
  });

  function openForm(r = null) {
    editId = r?.id || null;
    form.reset();
    document.getElementById("rf-heading").textContent = r ? "Modifier la recette" : "Nouvelle recette";
    const f = form.elements;
    if (r) {
      f.title.value = r.title;
      f.course.value = r.course;
      f.time.value = r.time || "";
      f.servings.value = r.servings || "";
      f.ingredients.value = r.ingredients.join("\n");
      f.steps.value = r.steps.join("\n");
      f.photo.value = r.photo;
      f.link.value = r.link;
    } else {
      // Pré-rempli avec la page où l'on se trouve
      f.course.value = course.id;
    }
    // Replié pour une nouvelle recette ; ouvert s'il y a déjà quelque chose dedans
    more.open = Boolean(r && (r.time || r.servings || r.photo || r.link));
    showPhotoNote();
    showPhoto();
    form.hidden = false;
    f.title.focus({ preventScroll: true });
  }
  function closeForm() { form.hidden = true; editId = null; }

  document.getElementById("recipe-add-btn").addEventListener("click", () => { openId = null; render(); openForm(); });
  document.getElementById("rf-cancel").addEventListener("click", closeForm);

  const lines = (v) => v.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = form.elements;
    const data = {
      title: f.title.value.trim() || "Sans titre",
      course: f.course.value,
      time: Number(f.time.value) || null,
      servings: Number(f.servings.value) || null,
      ingredients: lines(f.ingredients.value),
      steps: lines(f.steps.value),
      photo: f.photo.value.trim(),
      link: f.link.value.trim(),
    };
    if (editId) {
      recipes = recipes.map((r) => (r.id === editId ? { ...r, ...data } : r));
      openId = editId;
    } else {
      const r = { id: R.newId(), ...data, added: Date.now() };
      recipes.push(r);
      openId = r.id;
    }
    R.save(recipes.find((r) => r.id === openId));
    closeForm();
    // La recette a pu quitter cette page (autre partie de la carte)
    const saved = recipes.find((r) => r.id === openId);
    if (saved && !mine().includes(saved)) openId = null;
    render();
  });

  // ── La fenêtre par-dessus la carte ─────────────────────────────────
  // Un voile sombre tant que la recette ou la fiche est ouverte ; un clic
  // dessus ou la touche Échap la referme (la fiche : comme « Annuler »).
  const backdrop = document.getElementById("sheet-backdrop");
  const syncBackdrop = () => { backdrop.hidden = sheetEl.hidden && form.hidden; };
  new MutationObserver(syncBackdrop).observe(sheetEl, { attributes: true, attributeFilter: ["hidden"] });
  new MutationObserver(syncBackdrop).observe(form, { attributes: true, attributeFilter: ["hidden"] });
  const closeTop = () => {
    if (!form.hidden) closeForm();
    else if (!sheetEl.hidden) { openId = null; render(); }
  };
  backdrop.addEventListener("click", closeTop);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeTop(); });

  render();
  R.load().then((list) => {
    recipes = list;
    // Lien direct vers une recette (?recette=…) ou vers la fiche d'ajout (?ajouter)
    const params = new URLSearchParams(location.search);
    const asked = params.get("recette");
    if (asked && mine().some((r) => r.id === asked)) openId = asked;
    render();
    if (params.has("ajouter") && !R.readOnly) openForm();
  });
})();
