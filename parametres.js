"use strict";
// Rubrique « Paramètres » de DicMed : général, apparence, bulle flottante.
// Les réglages sont enregistrés sur l'appareil (localStorage) et, dans l'application Android, envoyés à la bulle
// par un lien dicmed://reglages (uniquement des réglages d'affichage, aucune donnée personnelle).
(function () {
  const zone = document.getElementById("params-zone");
  if (!zone) return;
  const PKG = "io.github.ericsobe01526491_png.twa";
  const root = document.documentElement;

  // Nuances de bleu : c = bleu principal (mode clair), cs = bleu en mode sombre, barre = couleur de la barre du navigateur
  const NUANCES = [
    {id: "original", nom: "Bleu DicMed (d’origine)", c: "#087f8c", cs: "#4fd3d9", barre: "#075e65"},
    {id: "clair", nom: "Bleu clair", c: "#2478b8", cs: "#86c8f7", barre: "#1f6fae"},
    {id: "cyan", nom: "Bleu cyan", c: "#0b7c9e", cs: "#5fdcf7", barre: "#0a6c8a"},
    {id: "turquoise", nom: "Bleu turquoise", c: "#0b8a78", cs: "#5eead4", barre: "#0a7566"},
    {id: "violet", nom: "Bleu légèrement violet", c: "#4c5fc9", cs: "#a9b6fc", barre: "#3b4bb0"},
    {id: "royal", nom: "Bleu royal", c: "#1f4fd1", cs: "#90b2ff", barre: "#1a45c0"},
    {id: "nuit", nom: "Bleu nuit", c: "#1f3b70", cs: "#86a4dc", barre: "#14295a"}
  ];
  const DEF = {recherche: true, bulle: true, persistante: false, garder: true, nuance: "original", transparence: 6, taille: 1, apres: "simple"};
  const TEXTES = [["Normal", 0], ["Grand", 1], ["Très grand", 2]], PCT_TEXTE = [100, 112, 125];

  function lire() {
    try {
      const v = JSON.parse(localStorage.getItem("dicmed_params")) || {};
      const p = Object.assign({}, DEF, v);
      if (!NUANCES.some(n => n.id === p.nuance)) p.nuance = "original";
      p.transparence = Math.min(60, Math.max(0, Number(p.transparence) || 0));
      return p;
    } catch { return Object.assign({}, DEF); }
  }
  let P = lire(), synchro = 0;
  const sauver = () => { try { localStorage.setItem("dicmed_params", JSON.stringify(P)); } catch {} };
  const nuance = () => NUANCES.find(n => n.id === P.nuance) || NUANCES[0];

  const natif = () => {
    try {
      if (/[?&]source=app\b/.test(location.search) || (document.referrer || "").indexOf("android-app://" + PKG) === 0) localStorage.setItem("dicmed_android", "1");
      return localStorage.getItem("dicmed_android") === "1";
    } catch { return false; }
  };

  // ---- apparence : appliquée tout de suite, sans toucher aux données médicales
  function appliquerNuance() {
    if (P.nuance === "original") root.removeAttribute("data-accent"); else root.setAttribute("data-accent", P.nuance);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && !document.body.classList.contains("reflexe")) meta.content = nuance().barre;
  }
  const modeSite = () => {
    try { const v = JSON.parse(localStorage.getItem("dicmed_theme")); return v === "dark" ? "sombre" : v === "light" ? "clair" : "auto"; } catch { return "auto"; }
  };
  function appliquerMode(m) {
    try {
      if (m === "auto") {
        theme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
        localStorage.removeItem("dicmed_theme");
      } else theme(m === "sombre" ? "dark" : "light");
    } catch {}
  }
  const texteActuel = () => { try { return typeof ti === "number" ? ti : 0; } catch { return 0; } };
  function appliquerTexte(i) {
    try { ti = i; taille(); } catch { root.style.fontSize = PCT_TEXTE[i] + "%"; }
  }

  // ---- envoi à l'application Android (doit partir d'un geste de l'utilisateur)
  function sync(extra) {
    if (!natif()) return;
    const n = nuance();
    const q = new URLSearchParams({
      r: P.recherche ? 1 : 0, b: P.bulle ? 1 : 0, p: P.persistante ? 1 : 0, g: P.garder ? 1 : 0,
      t: P.taille, o: 100 - P.transparence, th: modeSite(), c: n.c, cs: n.cs, tx: PCT_TEXTE[texteActuel()] || 100, ap: P.apres
    });
    for (const [k, v] of Object.entries(extra || {})) q.set(k, v);
    synchro = Date.now();
    try { location.href = "intent://reglages?" + q + "#Intent;scheme=dicmed;package=" + PKG + ";end"; } catch {}
  }
  const maj = (cle, valeur) => { P[cle] = valeur; sauver(); sync(); dessiner(); };

  // ---- DicMed Lens : section réservée à l'administrateur
  // Le mode administrateur s'affiche ou se masque en touchant 5 fois de suite le titre « Paramètres ».
  // ATTENTION : ce n'est qu'un affichage discret, pas une protection. La vraie protection est que l'APK public ne contient pas le code de Lens.
  const admin = () => { try { return localStorage.getItem("dicmed_admin") === "1"; } catch { return false; } };
  function actionLens(params) {
    if (!natif()) return;
    const u = "intent://reglages?" + new URLSearchParams(params) + "#Intent;scheme=dicmed;package=" + PKG + ";end";
    try { (window.__ouvrirLien || (x => { location.href = x; }))(u); } catch {}
  }
  // ---- DicMed Studio : lien vers l'espace de rédaction et de publication (la connexion et les droits sont vérifiés par le Studio lui-même)
  function sectionStudio() {
    if (!admin()) return null;
    return h("section", {class: "par-sec"}, h("h2", {}, "DicMed Studio (administrateur)"),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Rédiger et publier les fiches"),
        h("small", {}, "Ouvre DicMed Studio : connexion obligatoire avec votre compte administrateur."),
        h("a", {class: "par-btn", href: "studio/", style: "display:inline-block;text-decoration:none"}, "Ouvrir DicMed Studio")));
  }
  function sectionLens() {
    if (!admin()) return null;
    const app = natif();
    const bouton = (texte, params) => h("button", {type: "button", class: "par-btn", onclick: () => actionLens(params)}, texte);
    return h("section", {class: "par-sec" + (app ? "" : " off")}, h("h2", {}, "DicMed Lens (administrateur)"),
      h("div", {class: "par-ligne bloc"},
        h("small", {}, "Reconnaît les termes médicaux de DicMed dans le texte de vos autres applications, les souligne en bleu et affiche leur définition dans une bulle. Fonctionne hors ligne. Le texte lu à l’écran n’est ni enregistré ni envoyé."),
        app ? null : h("p", {class: "par-note"}, "Disponible dans l’application Android DicMed (version administrateur).")),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Bulle DicMed Lens"),
        h("small", {}, "Ouvre la bulle flottante. La première fois, une aide explique comment activer le service d’accessibilité d’Android."),
        h("div", {class: "par-choix"}, bouton("Ouvrir DicMed Lens", {lens: 1}), bouton("Fermer DicMed Lens", {lens: 0}))),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Soulignement bleu des termes"),
        h("small", {}, "Le trait n’apparaît que dans les applications qui indiquent la position exacte du texte ; sinon les termes restent dans la liste de la bulle."),
        h("div", {class: "par-choix"}, bouton("Activer", {ls: 1}), bouton("Désactiver", {ls: 0}))),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Lecture de l’écran pour souligner (PDF, Word, Notes…)"),
        h("small", {}, "Quand une application ne donne pas la position des mots, DicMed Lens lit l’écran avec la reconnaissance de texte (OCR) faite sur le téléphone, sans Internet. L’image n’est ni enregistrée ni envoyée. Demande Android 11 ou plus."),
        h("div", {class: "par-choix"}, bouton("Activer", {oc: 1}), bouton("Désactiver", {oc: 0}))),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Reconnaissance"),
        h("small", {}, "Suspendre arrête réellement l’analyse du texte."),
        h("div", {class: "par-choix"}, bouton("Activer", {la: 1}), bouton("Suspendre", {la: 0}))),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Service d’accessibilité"),
        h("small", {}, "Ouvre les réglages d’accessibilité d’Android pour activer ou désactiver DicMed Lens. La couleur, la transparence, le thème et la taille du texte de la bulle s’appliquent aussi au panneau de Lens."),
        bouton("Réglages d’accessibilité d’Android", {lens: 2})),
      h("p", {class: "par-aide"}, "Mode administrateur : touchez 5 fois le titre « Paramètres » pour masquer cette section."));
  }

  // ---- éléments d'interface
  function interrupteur(titre, aide, cle, inactif) {
    return h("div", {class: "par-ligne"},
      h("div", {}, h("strong", {}, titre), aide && h("small", {}, aide)),
      h("label", {class: "par-sw"},
        h("input", {type: "checkbox", checked: !!P[cle], disabled: !!inactif, "aria-label": titre, onchange: e => maj(cle, e.target.checked)}),
        h("span")));
  }
  function choix(options, actuel, action) {
    return h("div", {class: "par-choix", role: "group"}, options.map(([lib, val]) =>
      h("button", {type: "button", class: val === actuel ? "on" : null, "aria-pressed": String(val === actuel), onclick: () => action(val)}, lib)));
  }

  function dessiner() {
    const app = natif(), bulleOk = P.recherche && P.bulle;
    const n = nuance();
    const info = !app && h("p", {class: "par-note"}, "Certains réglages (recherche depuis les autres applications, bulle flottante) ne concernent que l’application Android DicMed. Ils sont enregistrés ici et s’appliqueront dans l’application.");

    const general = h("section", {class: "par-sec"}, h("h2", {}, "Général"),
      interrupteur("Recherche depuis les autres applications", "Ajoute « Chercher dans DicMed » au menu qui apparaît quand vous sélectionnez un mot (PDF, navigateur, cours) et dans le partage de texte.", "recherche"),
      interrupteur("Bulle flottante", "Affiche la définition dans une petite fenêtre au-dessus de l’application en cours. Désactivée : DicMed s’ouvre en plein écran.", "bulle", !P.recherche),
      interrupteur("Bulle persistante", "La croix ✕ réduit la bulle en pastille au lieu de la fermer. La fermeture complète se fait depuis la notification « Bulle DicMed ».", "persistante", !bulleOk),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Notifications"),
        h("small", {}, "Les rappels du suivi du cycle se règlent dans la rubrique « Suivi du cycle ». La notification de la bulle est exigée par Android pour garder la bulle active."),
        app ? h("button", {class: "par-btn", type: "button", onclick: () => sync({nt: 1})}, "Gérer les notifications d’Android") : null));

    const apercuStyle = "opacity:" + ((100 - P.transparence) / 100);
    const apparence = h("section", {class: "par-sec"}, h("h2", {}, "Apparence"),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Nuance de bleu"),
        h("small", {}, "Le bleu d’origine reste le thème par défaut. Le choix s’applique à l’accueil, aux menus, aux fiches, aux boutons et à la bulle."),
        h("div", {class: "par-choix par-nuances", role: "group"}, NUANCES.map(x =>
          h("button", {type: "button", class: x.id === P.nuance ? "on" : null, "aria-pressed": String(x.id === P.nuance),
            onclick: () => { P.nuance = x.id; sauver(); appliquerNuance(); sync(); dessiner(); }},
            h("span", {class: "par-pastille", style: "background:" + x.c}), x.nom)))),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Mode d’affichage"),
        choix([["Clair", "clair"], ["Sombre", "sombre"], ["Automatique", "auto"]], modeSite(), m => { appliquerMode(m); sync(); dessiner(); })),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Taille du texte"),
        choix(TEXTES, texteActuel(), i => { appliquerTexte(i); sync(); dessiner(); })),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Transparence de la bulle : " + P.transparence + " %"),
        h("small", {}, "Plus la valeur est haute, plus on voit l’application derrière la bulle (le texte reste lisible)."),
        h("input", {type: "range", min: "0", max: "60", step: "5", value: String(P.transparence), "aria-label": "Transparence de la bulle",
          oninput: e => { P.transparence = Number(e.target.value); e.target.previousSibling.previousSibling.textContent = "Transparence de la bulle : " + P.transparence + " %"; const b = zone.querySelector(".par-bulle"); if (b) b.style.opacity = (100 - P.transparence) / 100; },
          onchange: () => { sauver(); sync(); dessiner(); }}),
        h("div", {class: "par-apercu", "aria-hidden": "true"},
          h("div", {class: "par-bulle", style: apercuStyle}, h("b", {}, "DicMed"), h("div", {}, h("strong", {}, "Paludisme"), " — maladie parasitaire transmise par un moustique.")))));

    const bulle = h("section", {class: "par-sec" + (bulleOk ? "" : " off")}, h("h2", {}, "Bulle DicMed"),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Taille de la bulle"),
        choix([["Petite", 0], ["Moyenne", 1], ["Grande", 2]], P.taille, t => maj("taille", t))),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Après une recherche"),
        h("small", {}, "Ce qui s’affiche quand vous sélectionnez un mot."),
        choix([["Définition simplifiée", "simple"], ["Fiche complète", "complet"], ["Pastille seulement", "pastille"]], P.apres, a => maj("apres", a))),
      interrupteur("Garder la bulle ouverte", "Activé : la bulle reste ouverte pour rechercher plusieurs termes à la suite. Désactivé : elle se ferme (ou se réduit si la bulle est persistante) après 20 secondes sans interaction.", "garder"),
      h("div", {class: "par-ligne bloc"}, h("strong", {}, "Position"),
        h("small", {}, "Pour déplacer la bulle, faites glisser sa barre bleue (ou la pastille) avec le doigt. Sa position est mémorisée."),
        app ? h("button", {class: "par-btn", type: "button", onclick: () => sync({rp: 1})}, "Replacer la bulle au centre") : null),
      app ? h("div", {class: "par-ligne bloc"}, h("small", {}, "Les réglages sont envoyés à la bulle à chaque changement" + (synchro ? " (dernier envoi à " + new Date(synchro).toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"}) + ")" : "") + "."),
        h("button", {class: "par-btn", type: "button", onclick: () => sync()}, "Réappliquer les réglages à la bulle")) : null);

    zone.replaceChildren(h("div", {class: "par"}, info, general, apparence, bulle, sectionStudio(), sectionLens()));
  }

  // Mode administrateur : 5 touchers rapides sur le titre de la rubrique
  const titre = document.querySelector("#vue-params h1");
  let touchers = [];
  if (titre) titre.addEventListener("click", () => {
    const t = Date.now();
    touchers = touchers.filter(x => t - x < 4000);
    touchers.push(t);
    if (touchers.length >= 5) {
      touchers = [];
      try { localStorage.setItem("dicmed_admin", admin() ? "0" : "1"); } catch {}
      dessiner();
    }
  });

  appliquerNuance();
  dessiner();
})();
