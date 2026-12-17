"use strict";
// DicMed Studio — phase 4 : import non destructif de fiches JSON, rapport, export compatible DicMed.
(function () {
  const NB = 50;
  let prevu = null, rapport = null;
  const txt = (s, err) => { const e = $("#i-msg"); e.textContent = s || ""; e.className = err ? "err" : "vide"; };
  const lireFichier = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ko(new Error("lecture impossible")); r.readAsText(f); });
  function telecharger(nom, obj) {
    const a = h("a", {href: URL.createObjectURL(new Blob([JSON.stringify(obj)], {type: "application/json"})), download: nom});
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function existants() {
    const ids = new Set(), termes = new Set();
    for (let d = 0; ; d += 1000) {
      const r = await sb.from("fiches").select("id,type,terme").range(d, d + 999);
      if (r.error) throw r.error;
      r.data.forEach(x => { ids.add(x.id); termes.add(x.type + "|" + x.terme.toLowerCase()); });
      if (r.data.length < 1000) break;
    }
    return {ids, termes};
  }

  async function analyser() {
    const fichiers = [...$("#i-fic").files];
    if (!fichiers.length) return txt("Choisissez d’abord un ou plusieurs fichiers JSON.", true);
    if (fichiers.some(f => /\.docx$/i.test(f.name)) && $("#i-rub").value === "__nouvelle") return txt("Choisissez une rubrique pour le document Word.", true);
    if (fichiers.some(f => /\.docx$/i.test(f.name)) && !$("#i-cat").value.trim()) return txt("Pour un document Word, renseignez d’abord la catégorie (par exemple « Hématologie »).", true);
    $("#i-go").hidden = true; $("#i-res").replaceChildren(); txt("Analyse en cours…");
    try {
      const rub = new Set(((await sb.from("rubriques").select("id")).data || []).map(x => x.id));
      const ex = await existants(), vusId = new Set(), vusTerme = new Set();
      const ok = [], erreurs = [], doublons = [], presentes = [], illisibles = [];
      for (const fic of fichiers) {
        let json; try { json = /\.docx$/i.test(fic.name) ? {termes: await depuisWord(fic)} : JSON.parse(await lireFichier(fic)); } catch (e) { illisibles.push(fic.name + (e.message ? " (" + e.message + ")" : "")); continue; }
        const liste = Array.isArray(json) ? json : json.termes || json.fiches;
        if (Array.isArray(liste) && !liste.length && liste.apercu) { illisibles.push(`${fic.name} : aucune fiche reconnue. Début du document : « ${liste.apercu.join(" ¶ ").slice(0, 300)} »`); continue; }
        if (!Array.isArray(liste)) { illisibles.push(fic.name + " (aucune liste « termes » ou « fiches »)"); continue; }
        const date = json.genere_le ? new Date(json.genere_le).toISOString() : new Date().toISOString();
        for (const f of liste) {
          const pb = [];
          if (!f || typeof f !== "object") pb.push("n’est pas une fiche");
          else {
            if (!/^[a-z0-9-]+$/.test(f.id || "")) pb.push("identifiant invalide");
            if (!String(f.terme || "").trim()) pb.push("terme manquant");
            if (!rub.has(f.type)) pb.push(`rubrique inconnue « ${f.type} »`);
            if (!String(f.categorie || "").trim()) pb.push("catégorie manquante");
          }
          const nom = (f && (f.terme || f.id)) || "?";
          if (pb.length) { erreurs.push({fiche: nom, motif: pb.join(", ")}); continue; }
          const cle = f.type + "|" + f.terme.toLowerCase();
          if (ex.ids.has(f.id) || vusId.has(f.id)) { presentes.push(nom); continue; }
          if (ex.termes.has(cle) || vusTerme.has(cle)) { doublons.push(nom); continue; }
          vusId.add(f.id); vusTerme.add(cle); ok.push({f, date});
        }
      }
      prevu = {ok, erreurs, doublons, presentes, illisibles, fichiers: fichiers.map(f => f.name), word: fichiers.some(f => /\.docx$/i.test(f.name))};
      const ligne = (n, t) => h("li", {}, h("b", {}, String(n)), " " + t);
      $("#i-res").replaceChildren(h("ul", {class: "bilan"}, ligne(ok.length, "fiche(s) prêtes à être importées"), ligne(presentes.length, "déjà présente(s) : ignorées, jamais écrasées"),
        ligne(doublons.length, "doublon(s) de terme : ignoré(s)"), ligne(erreurs.length, "fiche(s) invalide(s) : ignorée(s)"), illisibles.length ? ligne(illisibles.length, "fichier(s) illisible(s) : " + illisibles.join(", ")) : null),
        erreurs.length ? h("details", {}, h("summary", {}, "Voir les fiches invalides"), ...erreurs.slice(0, 30).map(e => h("p", {}, `${e.fiche} : ${e.motif}`))) : null,
        doublons.length ? h("details", {}, h("summary", {}, "Voir les doublons"), h("p", {}, doublons.slice(0, 30).join(", "))) : null);
      txt(ok.length ? "Vérifiez le bilan, puis lancez l’import." : "Rien à importer.");
      $("#i-go").hidden = !ok.length; $("#i-go").textContent = `② Importer ${ok.length} fiche(s)`; if (ok.length) $("#i-go").scrollIntoView({behavior: "smooth", block: "center"});
    } catch (e) { txt("Analyse impossible : " + (e.message || e), true); }
  }

  async function importer() {
    if (!prevu || !prevu.ok.length) return;
    const enLigne = document.querySelector("input[name=i-st]:checked").value === "publie" && !prevu.word;
    if (!confirm(`Importer ${prevu.ok.length} fiche(s) ${enLigne ? "comme déjà publiées" : "en brouillon"} ?`)) return;
    $("#i-go").disabled = $("#i-an").disabled = true; const bar = $("#i-prog"); bar.hidden = false; bar.max = prevu.ok.length; bar.value = 0;
    const ligne = ({f, date}) => {
      const r = {id: f.id, terme: f.terme.trim(), type: f.type, contenu: f, statut: enLigne ? "publie" : "brouillon"};
      if (enLigne) Object.assign(r, {contenu_publie: f, en_ligne: true, publie_le: date, maj_publique: date});
      return r;
    };
    let faites = 0; const echecs = [];
    for (let i = 0; i < prevu.ok.length; i += NB) {
      const lot = prevu.ok.slice(i, i + NB), r = await sb.from("fiches").insert(lot.map(ligne));
      if (!r.error) faites += lot.length;
      else for (const x of lot) { const u = await sb.from("fiches").insert(ligne(x)); u.error ? echecs.push({fiche: x.f.terme, motif: u.error.message}) : faites++; }
      bar.value = Math.min(i + NB, prevu.ok.length); txt(`Import en cours : ${bar.value} / ${prevu.ok.length}`);
    }
    rapport = {date: new Date().toISOString(), fichiers: prevu.fichiers, statut: enLigne ? "publie" : "brouillon", importees: faites, ignorees_presentes: prevu.presentes.length,
               doublons: prevu.doublons, invalides: prevu.erreurs, echecs};
    await sb.from("journal").insert({operation: "import", ok: !echecs.length, details: {nombre: faites, fichiers: prevu.fichiers, echecs: echecs.length}});
    bar.hidden = true; $("#i-go").hidden = true; $("#i-an").disabled = false; $("#i-go").disabled = false; prevu = null;
    $("#i-res").replaceChildren(h("p", {}, h("b", {}, `${faites} fiche(s) importée(s)`), echecs.length ? `, ${echecs.length} échec(s).` : ". Aucune erreur."),
      h("button", {class: "btn ghost", type: "button", onclick: () => telecharger("rapport-import.json", rapport)}, "Télécharger le rapport"));
    txt(echecs.length ? "Certaines fiches n’ont pas pu être importées : voir le rapport." : "Terminé. Retrouvez-les dans « Fiches ».", !!echecs.length);
  }

  async function exporter(mode) {
    txt("Préparation de l’export…");
    try {
      const fich = Object.fromEntries(((await sb.from("rubriques").select("id,fichier")).data || []).map(x => [x.id, x.fichier]));
      const tout = mode === "tout", sortie = [];
      for (let d = 0; ; d += 1000) {
        let q = sb.from("fiches").select(tout ? "id,type,statut,contenu" : "id,type,contenu_publie");
        if (!tout) q = q.eq("en_ligne", true);
        const r = await q.order("id").range(d, d + 999);
        if (r.error) throw r.error;
        r.data.forEach(x => { if (tout || (fich[x.type] === "bio") === (mode === "bio")) sortie.push(x); });
        if (r.data.length < 1000) break;
      }
      const jour = new Date().toISOString().slice(0, 10);
      if (tout) telecharger(`sauvegarde-studio-${jour}.json`, {genere_le: jour, nombre_fiches: sortie.length, fiches: sortie.map(x => ({statut: x.statut, contenu: x.contenu}))});
      else if (mode === "bio") telecharger("bio.json", {titre: "Alimentation et plantes médicinales", genere_le: jour, fiches: sortie.map(x => x.contenu_publie)});
      else telecharger("termes.json", {titre: "Dictionnaire médical DICMED — dictionnaire mis à jour", langue: "fr", genere_le: jour, source: "DicMed Studio", nombre_fiches: sortie.length, termes: sortie.map(x => x.contenu_publie)});
      txt(`${sortie.length} fiche(s) exportée(s).`);
    } catch (e) { txt("Export impossible : " + (e.message || e), true); }
  }
  // ---- Documents Word : Titre 1 = terme, Titre 2 = nom du champ, texte et listes dessous = contenu
  const norm = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const slug = s => norm(s).replace(/ /g, "-").slice(0, 80);
  let RUBM = null;
  const SANS_PUCE = ["synonymes", "nature", "categorie", "systeme", "latin"];
  // Texte propre à une puce (sans ses sous-puces, lues à leur tour)
  const texteLi = li => { const c = li.cloneNode(true); c.querySelectorAll("ul,ol").forEach(x => x.remove()); c.querySelectorAll("br").forEach(x => x.replaceWith(" ")); return c.textContent.trim(); };
  const puces = el => [...el.querySelectorAll("li")].map(li => [li, texteLi(li)]).filter(x => x[1]).map(([li, t]) => (li.parentNode.tagName === "OL" ? ([...li.parentNode.children].indexOf(li) + 1) + ". " : "• ") + t);
  // Puces tapées à la main (•, ●, ➢, -…) et retours à la ligne (Maj + Entrée) : une ligne = un paragraphe
  const PUCE = /^\s*(?:[•●○◦▪▫■□‣⁃∙·➢➤►✓✔❖\uF0B7\uF0A7\uF0D8\uF0FC]\s*|[-–—*]\s+)/;
  function preparer(doc) {
    for (const el of [...doc.body.children]) {
      if (el.tagName === "TABLE") { el.querySelectorAll("br,p + p").forEach(x => x.tagName === "BR" ? x.replaceWith(" ") : x.prepend(" ")); continue; }
      if (el.tagName !== "P" || !(el.querySelector("br") || PUCE.test(el.textContent))) continue;
      el.querySelectorAll("br").forEach(x => x.replaceWith("\n"));
      const lignes = el.textContent.split("\n").filter(l => l.trim());
      el.replaceWith(...lignes.map(l => { const p = doc.createElement("p"); p.textContent = l.replace(PUCE, "• "); return p; }));
    }
    return doc;
  }
  const rangs = el => [...el.querySelectorAll("tr")].map(tr => "| " + [...tr.children].map(td => td.textContent.replace(/[|\s]+/g, " ").trim()).join(" | ") + " |");
  // Mode « numéroté » : « 1. Nom : … », « 2. Synonymes : … » (chaque fiche commence par « 1. Nom… », une ligne vide la termine)
  const SKIP = new Set(["id", "ordre_rubriques", "terme", "latin", "type", "systeme", "categorie", "resume", "synonymes", "definition", "nature", "src", "groupe", "ordre", "relu"]);
  // Libellés reconnus même sans « : » ni numéro, pour éviter qu'un champ avale le suivant
  const ALIAS = {def: "definition", definitions: "definition", "definition medicale": "definition", abreviations: "abreviation"};
  const CONNUS = ["definition", "abreviation", "synonymes", "nom latin", "latin", "nature", "etymologie", "causes", "symptomes", "signes", "traitement", "diagnostic", "fonction", "role", "signification", "complications", "prevention"];
  const connu = (lib, modele) => { let n = norm(lib).replace(/[.\s]+$/, ""); n = ALIAS[n] || n; return CONNUS.includes(n) || modele.some(x => norm(x.label) === n) ? n : null; };
  // Une phrase rangée dans un champ court est presque toujours la définition
  const COURTS = /^(nom|terme|mot|titre|abreviation|latin|nom latin|synonymes|nature)$/;
  const phrase = t => { const n = t.split(/\s+/).length; return n >= 9 || (n >= 6 && /[.!?]$/.test(t)); };
  function etiquette(t, modele) {
    const deux = t.match(/^([^:：]{2,60}?)\s*[:：]\s*(.*)$/);
    if (deux) return deux;
    const tiret = t.match(/^(.{2,40}?)(?:\s+-\s+|\s*[–—]\s*)(.+)$/);
    if (tiret && connu(tiret[1], modele)) return tiret;
    return connu(t, modele) ? [t, t, ""] : null;
  }
  function construireNumerote(doc, rubId, cat, sys, modele) {
    const cle = lib => { const n = norm(lib), m = modele.find(x => norm(x.label) === n || x.k === n.replace(/ /g, "_")); return m ? {k: m.k, kind: m.kind} : {k: n.replace(/ /g, "_"), kind: null}; };
    const brutes = []; let b = null, c = null, n = 0, prec = "", vide = false;
    // Des champs saisis en liste Word (« • Définition : … ») redeviennent des lignes
    const elements = [...doc.body.children].flatMap(el => (el.tagName === "UL" || el.tagName === "OL") && [...el.querySelectorAll("li")].some(li => { const x = texteLi(li).match(/^([^:：]{2,40}?)\s*[:：]/); return x && connu(x[1], modele); })
      ? [...el.querySelectorAll("li")].map(li => { const q = doc.createElement("p"); q.textContent = texteLi(li); return q; }) : [el]);
    for (const el of elements) {
      const t = el.textContent.replace(/\s+/g, " ").trim(), tag = el.tagName, liste = tag === "UL" || tag === "OL";
      if (tag === "TABLE" && b && c) { c.lignes.push(...rangs(el)); continue; }
      if (!t) { vide = true; continue; }
      if (tag === "TABLE") { b = null; continue; }
      const m = liste ? null : t.match(/^(\d+)[.)]\s*(.*)$/), corps = m ? m[2] : t;
      const lab = liste ? null : etiquette(corps, modele);
      const reconnu = lab && connu(lab[1], modele);
      const debut = !liste && /^(nom|terme|mot|titre)\b/i.test(corps) && (m ? +m[1] === 1 : !!lab);
      if (debut) { b = {titre: prec, champs: []}; brutes.push(b); n = 0; vide = false; }
      const champ = b && !liste && (reconnu || (m && +m[1] === n + 1) || (!m && lab && lab[1].split(/\s+/).length <= 5 && /^[A-ZÀ-ÝÉ]/.test(lab[1])));
      if (champ) {
        n++; c = {lib: (lab ? lab[1] : corps).trim(), lignes: lab && lab[2].trim() ? [lab[2].trim()] : [], liste: false}; b.champs.push(c); vide = false;
      } else if (b && c) {
        if (liste) { c.lignes.push(...puces(el)); c.liste = true; }
        else if (COURTS.test(norm(c.lib)) && phrase(t)) {
          c = {lib: "Définition", lignes: [t], liste: false}; b.champs.push(c); vide = false;
        } else if (!vide || !c.lignes.length) { c.lignes.push(t); vide = false; }
      }
      if (!liste) prec = t;
    }
    return brutes.map(b => {
      const f = {type: rubId, categorie: cat, ...(sys ? {systeme: sys} : {})}, ordre = [];
      for (const c of b.champs) if (/^abreviations?$/.test(norm(c.lib)) && c.lignes[0] && phrase(c.lignes[0])) c.lib = "Définition";
      for (const c of b.champs) {
        const nl = norm(c.lib);
        if (/^(nom|terme|mot|titre)( du parametre biologique)?$/.test(nl)) { f.terme = c.lignes.join(" ").replace(/[.\s]+$/, ""); continue; }
        const {k, kind} = cle(connu(c.lib, modele) === "definition" ? "Définition" : c.lib); if (!k || !c.lignes.length) continue;
        const genre = kind || (c.liste ? "list" : "text");
        if (SANS_PUCE.includes(k)) c.lignes = c.lignes.map(l => l.replace(/^(•|\d+\.)\s+/, ""));
        if (genre === "list") f[k] = c.lignes.flatMap(l => c.liste ? [l] : l.split(";")).map(l => l.trim().replace(k === "synonymes" ? /\.$/ : /$^/, "")).filter(Boolean);
        else if (genre === "text") f[k] = [f[k], c.lignes.join("\n")].filter(Boolean).join("\n");
        if (k in f && !SKIP.has(k)) ordre.push(k);
      }
      if (!f.terme) f.terme = b.titre.replace(/^(\d+\.|FICHE \d+ —)\s*/, "");
      f.id = slug(f.terme); if (ordre.length) f.ordre_rubriques = ordre;
      return {id: f.id, terme: f.terme, ...f};
    });
  }
  function construire(doc, rubId, cat, sys, modele) {
    if (![...doc.body.children].some(e => e.tagName === "H1")) return construireNumerote(doc, rubId, cat, sys, modele);
    const cle = lib => { const n = norm(lib), m = modele.find(x => norm(x.label) === n || x.k === n.replace(/ /g, "_")); return m ? {k: m.k, kind: m.kind} : {k: n.replace(/ /g, "_"), kind: "text"}; };
    const fiches = []; let f = null, ch = null;
    const ajoute = items => {
      if (!f || !ch || !items.length) return;
      if (ch.kind === "list") f[ch.k] = [...(f[ch.k] || []), ...items];
      else if (ch.kind === "text") f[ch.k] = [f[ch.k], items.join("\n")].filter(Boolean).join("\n");
    };
    for (const el of doc.body.children) {
      const t = el.textContent.trim(), tag = el.tagName;
      if (!t) continue;
      if (tag === "H1") { f = {id: slug(t), terme: t, type: rubId, categorie: cat, ...(sys ? {systeme: sys} : {})}; fiches.push(f); ch = null; }
      else if (!f) continue;
      else if (tag === "H2" || tag === "H3") { ch = cle(t); if (!ch.k) ch = null; }
      else if (tag === "UL" || tag === "OL") ajoute(ch && SANS_PUCE.includes(ch.k) ? [...el.querySelectorAll("li")].map(li => li.textContent.trim()).filter(Boolean) : puces(el));
      else if (tag === "TABLE") ajoute(rangs(el));
      else if (ch && COURTS.test(norm(ch.k.replace(/_/g, " "))) && phrase(t)) { ch = cle("Définition"); ajoute([t]); }
      else ajoute([t]);
    }
    return fiches;
  }
  const chargerMammoth = () => window.mammoth ? Promise.resolve() : new Promise((ok, ko) => {
    const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js";
    s.onload = ok; s.onerror = () => ko(new Error("bibliothèque Word indisponible : vérifiez la connexion")); document.head.append(s);
  });
  async function chargerRubriques() {
    const r = await sb.from("rubriques").select("id,nom,modele").order("ordre"); RUBM = {};
    (r.data || []).forEach(x => RUBM[x.id] = x.modele || []);
    $("#i-rub").replaceChildren(...(r.data || []).map(x => h("option", {value: x.id}, x.pluriel || x.nom)), h("option", {value: "__nouvelle"}, "➕ Nouvelle rubrique…"));
    for (const [champ, dl] of [["categorie", "#dl-cat"], ["systeme", "#dl-sys"]]) {   // propose les valeurs déjà utilisées
      const v = await sb.rpc("valeurs_champ", {nom: champ});
      if (!v.error) $(dl).replaceChildren(...(v.data || []).map(x => h("option", {value: x})));
    }
  }
  let rubPrec = "";
  async function nouvelleRubrique() {
    const plur = (prompt("Nom de la nouvelle rubrique, au pluriel (ex. Examens médicaux) :") || "").trim();
    if (!plur) return false;
    const sing = (prompt("Nom au singulier (ex. Examen médical) :", plur) || "").trim() || plur;
    const id = slug(plur).replace(/-/g, "_");
    if (!id) { txt("Nom de rubrique invalide.", true); return false; }
    if (!RUBM[id]) {
      const modele = [["systeme", "Système", "text", 100], ["categorie", "Catégorie", "text", 100], ["latin", "Nom latin", "text", 30], ["synonymes", "Synonymes", "list", 60], ["definition", "Définition", "text", 100]]
        .map(([k, label, kind, p]) => ({k, label, kind, p}));
      const r = await sb.from("rubriques").insert({id, nom: plur, pluriel: plur, singulier: sing, ordre: 20 + Object.keys(RUBM).length, modele});
      if (r.error) { txt("Création impossible : " + r.error.message + (/pluriel|singulier/.test(r.error.message) ? " (exécutez phase9_rubriques.sql dans Supabase)" : ""), true); return false; }
      RUBM[id] = modele; RUB[id] = plur;
      $("#f-rub").append(h("option", {value: id}, plur)); if (window.Editeur) Editeur.rafraichir();
      $("#i-rub").insertBefore(h("option", {value: id}, plur), $("#i-rub").lastChild);
      txt(`Rubrique « ${plur} » créée. Vous pourrez ajuster ses champs dans le menu Rubriques.`);
    }
    $("#i-rub").value = id; return true;
  }
  $("#i-rub").onchange = async e => { if (e.target.value === "__nouvelle") { if (!await nouvelleRubrique()) e.target.value = rubPrec; } rubPrec = e.target.value; };
  async function depuisWord(fic) {
    await chargerMammoth(); if (!RUBM) await chargerRubriques();
    const r = await mammoth.convertToHtml({arrayBuffer: await fic.arrayBuffer()},
      {ignoreEmptyParagraphs: false, styleMap: ["p[style-name='Titre 1'] => h1:fresh", "p[style-name='Titre 2'] => h2:fresh", "p[style-name='Titre 3'] => h3:fresh"]});
    const rub = $("#i-rub").value;
    const doc = preparer(new DOMParser().parseFromString(r.value, "text/html"));
    const fiches = construire(doc, rub, $("#i-cat").value.trim(), $("#i-sys").value.trim(), RUBM[rub] || []);
    fiches.apercu = [...doc.body.children].map(e => e.textContent.trim()).filter(Boolean).slice(0, 8);
    return fiches;
  }
  $("#i-fic").onchange = () => {
    const w = [...$("#i-fic").files].some(f => /\.docx$/i.test(f.name)); $("#i-word").hidden = !w;
    if (w && !RUBM) chargerRubriques();
    if ($("#i-fic").files.length) { txt(w ? "Fichier choisi. Réglez la rubrique et la catégorie ci-dessus, puis cliquez sur « Analyser le fichier »." : "Fichier choisi. Cliquez sur « Analyser le fichier »."); $("#i-an").scrollIntoView({behavior: "smooth", block: "center"}); }
  };
  window.__construireWord = construire; window.__preparerWord = preparer;

  // ---- Contrôle des doublons (accents, majuscules et ponctuation ignorés ; synonymes compris)
  async function doublons() {
    $("#d-res").replaceChildren(); txt("Recherche des doublons…");
    try {
      const tous = [];
      for (let d = 0; ; d += 1000) {
        const r = await sb.from("fiches").select("id,terme,type,syn:contenu->synonymes").order("id").range(d, d + 999);
        if (r.error) throw r.error; tous.push(...r.data); if (r.data.length < 1000) break;
      }
      const parTerme = new Map(), groupes = [], liens = [];
      tous.forEach(f => { const k = norm(f.terme); if (k) parTerme.set(k, [...(parTerme.get(k) || []), f]); });
      parTerme.forEach(l => { if (l.length > 1) groupes.push(l); });
      tous.forEach(f => (Array.isArray(f.syn) ? f.syn : []).forEach(s => { (parTerme.get(norm(s)) || []).filter(g => g.id !== f.id).forEach(g => liens.push([f, s, g])); }));
      const lien = f => h("a", {href: "#fiche/" + encodeURIComponent(f.id)}, f.terme + " (" + f.type + ")");
      $("#d-res").replaceChildren(
        h("p", {}, h("b", {}, String(groupes.length)), " terme(s) en double · ", h("b", {}, String(liens.length)), " synonyme(s) identique(s) au terme d’une autre fiche"),
        ...groupes.slice(0, 60).map(g => h("div", {class: "item"}, h("span", {}, ...g.flatMap((f, i) => [i ? " ↔ " : "", lien(f)])))),
        ...liens.slice(0, 60).map(([f, s, g]) => h("div", {class: "item"}, h("span", {}, lien(f), ` a pour synonyme « ${s} », terme de `, lien(g)))));
      txt(groupes.length + liens.length ? "Ouvrez chaque fiche pour fusionner, renommer ou supprimer." : "Aucun doublon détecté.");
    } catch (e) { txt("Contrôle impossible : " + (e.message || e), true); }
  }
  $("#d-go").onclick = doublons;
  $("#i-an").onclick = analyser; $("#i-go").onclick = importer;
  $("#x-termes").onclick = () => exporter("termes"); $("#x-bio").onclick = () => exporter("bio"); $("#x-tout").onclick = () => exporter("tout");
})();
