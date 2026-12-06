// Les recettes enregistrées de La Cuisine (recipes.json via le serveur).
window.RECIPES = (() => {
  // En ligne (GitHub Pages…), pas de serveur : le site est en lecture seule et
  // lit directement recipes.json. On ajoute et modifie les recettes en local.
  const readOnly = !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (readOnly) document.documentElement.classList.add("is-readonly");
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  let saveChain = Promise.resolve();
  let onError = (text) => alert(text);

  async function load() {
    try {
      const r = await fetch(readOnly ? "recipes.json" : "/api/recipes", { cache: "no-store" });
      if (!r.ok) throw new Error();
      const data = await r.json(); // le serveur : { recipes } ; en ligne : le fichier lui-même
      return (Array.isArray(data) ? data : data.recipes) || [];
    } catch {
      if (readOnly) { onError("Les recettes n'ont pas pu être chargées. Recharge la page."); return []; }
      onError("Serveur local injoignable ou pas à jour : ferme la fenêtre « La Cuisine », puis double-clique sur « lancer-cuisine » pour enregistrer tes recettes.");
      return [];
    }
  }

  function send(id, options) {
    if (readOnly) return Promise.resolve(); // rien à enregistrer en ligne
    saveChain = saveChain
      .then(() => fetch(`/api/recipes/${encodeURIComponent(id)}`, options))
      .then((r) => { if (!r.ok) throw new Error(); })
      .catch(() => onError("Enregistrement impossible : le serveur n'est pas à jour, ferme la fenêtre « La Cuisine », puis double-clique sur « lancer-cuisine »."));
    return saveChain;
  }
  const save = (recipe) => send(recipe.id, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recipe }) });
  const remove = (id) => send(id, { method: "DELETE" });

  // Une image de l'ordinateur : réduite ici (1000 px au plus), puis copiée
  // par le serveur dans le dossier du site. Rend son chemin.
  async function uploadPhoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff"; // le fond des images transparentes
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const r = await fetch("/api/recipe-photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: canvas.toDataURL("image/jpeg", 0.85) }),
      });
      if (!r.ok) throw new Error("server");
      return (await r.json()).photo;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const newId = () => `rc${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  // 75 → « 1 h 15 »
  const duration = (min) => {
    if (!min) return "";
    const h = Math.floor(min / 60), m = min % 60;
    return h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
  };

  return { readOnly, esc, load, save, remove, uploadPhoto, newId, duration, setErrorHandler: (fn) => { onError = fn; } };
})();
