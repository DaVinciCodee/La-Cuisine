// Active le service worker (sw.js) : copies locales des ressources extérieures.
// Seulement en local, là où tourne le serveur de La Cuisine.
if ("serviceWorker" in navigator && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
