"use strict";
// Service worker DicMed : permet d'utiliser le dictionnaire sans connexion.
// Stratégie : le RÉSEAU D'ABORD (toujours la dernière version quand on est en ligne), le cache seulement hors connexion.
const CACHE = "dicmed-v16";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "sync.js", "decoder.js", "bio.js", "calculateurs.js", "calculateurs-lot2.js", "fiche-temperature.js", "cycle.js", "parametres.js", "pwa.js", "manifest.webmanifest",
                  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png", "data/termes.json", "data/bio.json"];

self.addEventListener("install", e => e.waitUntil(
  caches.open(CACHE)
    .then(c => Promise.all(FICHIERS.map(f => c.add(new Request(f, {cache: "reload"})).catch(() => {}))))
    .then(() => self.skipWaiting())));

// À l'activation : on supprime les anciens caches ; si c'est une mise à jour, les pages ouvertes sont rechargées pour afficher la nouvelle version.
self.addEventListener("activate", e => e.waitUntil((async () => {
  const noms = await caches.keys();
  const anciens = noms.filter(k => k.startsWith("dicmed-") && k !== CACHE);
  await Promise.all(anciens.map(k => caches.delete(k)));
  await self.clients.claim();
  if (anciens.length) {
    const fenetres = await self.clients.matchAll({type: "window"});
    fenetres.forEach(c => c.navigate(c.url).catch(() => {}));
  }
})()));

self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  // On ne touche ni aux appels vers d'autres sites (Supabase), ni à l'espace administrateur
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/admin/")) return;
  e.respondWith(
    fetch(new Request(r.url, {cache: "no-cache", credentials: "same-origin"}))
      .then(rep => {
        if (rep.ok) {
        // Une recherche venue d'une autre application (?q=mot) ne crée pas d'entrée de cache en plus
        const cle = u.searchParams.has("q") ? u.origin + u.pathname : r.url;
        const copie = rep.clone(); caches.open(CACHE).then(c => c.put(cle, copie)); }
        return rep;
      })
      .catch(() => caches.open(CACHE).then(c => c.match(r.url, {ignoreSearch: true}).then(x => x || (r.mode === "navigate" ? c.match("index.html", {ignoreSearch: true}) : undefined))))
  );
});

// Clic sur un rappel du suivi du cycle : ouvre (ou ramène) DicMed sur la rubrique, sans afficher de donnée intime.
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(l => l.length ? l[0].focus() : self.clients.openWindow("./#cycle")));
});
