"use strict";
// DicMed — synchronisation avec DicMed Studio.
// Fusionne, avec data/termes.json et data/bio.json, les fiches publiées (ou retirées) depuis leur date de génération.
// Hors connexion ou connexion lente : on utilise la dernière mise à jour mémorisée sur l'appareil, sans bloquer l'application.
(function () {
  const URL_BASE = "https://bvtqjrhzndrrctbqdhnn.supabase.co", CLE_PUBLIQUE = "sb_publishable_NxUCxX78CrH-1cL0C2CytA_5Y1jrfpW";
  const STOCK = "dicmed_sync_", LIMITE = 5000;
  const lire = k => { try { return JSON.parse(localStorage.getItem(STOCK + k) || "null"); } catch { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(STOCK + k, JSON.stringify(v)); } catch {} };
  const ms = s => Date.parse(s) || 0;

  async function distant(depuis, bio) {
    const lignes = []; let cur = depuis;
    for (let i = 0; i < 10; i++) {
      const r = await fetch(URL_BASE + "/rest/v1/rpc/changements_depuis", {
        method: "POST", headers: {apikey: CLE_PUBLIQUE, "Content-Type": "application/json"},
        body: JSON.stringify({depuis: cur, seulement_bio: bio})});
      if (!r.ok) throw new Error("erreur " + r.status);
      const d = await r.json(); lignes.push(...d);
      if (d.length < LIMITE) break;
      cur = d[d.length - 1].maj;
    }
    return lignes;
  }

  // d : contenu du fichier JSON ; kind : "termes" ou "bio" ; delai : temps d'attente maximal du réseau (ms)
  window.dicmedFusion = async function (d, kind, delai) {
    try {
      const bio = kind === "bio", cle = bio ? "fiches" : "termes", liste = d && d[cle];
      if (!Array.isArray(liste)) return d;
      const base = ms(d.genere_le) ? new Date(d.genere_le).toISOString() : "1970-01-01T00:00:00.000Z";
      let c = lire(kind);
      if (!c || !c.e) c = {b: base, cur: base, e: {}};
      if (c.b !== base) {   // nouveau fichier de base : on oublie ce qu'il contient déjà
        Object.keys(c.e).forEach(id => { if (ms(c.e[id].m) <= ms(base)) delete c.e[id]; });
        c.b = base; if (ms(c.cur) < ms(base)) c.cur = base;
      }
      const maj = async () => {
        for (const x of await distant(c.cur, bio)) {
          c.e[x.id] = {m: x.maj, c: x.en_ligne ? x.contenu : null};
          if (ms(x.maj) >= ms(c.cur)) c.cur = x.maj;
        }
        ecrire(kind, c);
      };
      await Promise.race([maj().catch(e => console.warn("DicMed : synchronisation impossible (" + e.message + ")")), new Promise(r => setTimeout(r, delai || 3000))]);
      const remplaces = new Set(Object.keys(c.e)), sortie = liste.filter(f => !f || !remplaces.has(f.id));
      Object.values(c.e).forEach(x => { if (x.c) sortie.push(x.c); });
      return {...d, [cle]: sortie};
    } catch (e) { console.warn("DicMed : fusion ignorée", e); return d; }
  };
})();
