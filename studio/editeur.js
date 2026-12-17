"use strict";
// DicMed Studio — phase 3 : éditeur de fiches (utilise sb, h, $, STATUTS, puce définis dans studio.js).
window.Editeur = (function () {
  const TECH = new Set(["src", "relu", "ordre", "ordre_rubriques"]), CORE = new Set(["id", "terme", "type", "illustrations"]);
  const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  const humaniser = k => k.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
  const kindOf = v => typeof v === "string" ? "text" : (Array.isArray(v) && v.every(x => typeof x === "string")) ? "list" : "json";
  const AIDE = {text: "", list: "Un élément par ligne", json: "Format JSON (avancé)"};
  // Même ordre et mêmes titres que la fiche du site (app.js)
  const LABELS = {nom_medical:"Nom médical", etymologie:"Étymologie", situation_anatomique:"Situation anatomique", classification:"Classification", morphologie_generale:"Morphologie générale", orientation_anatomique:"Orientation anatomique", description_anatomique:"Description anatomique", structure_interne:"Structure interne", composition:"Composition", ossification:"Ossification", articulations:"Articulations", insertions_musculaires:"Insertions musculaires", insertions_ligamentaires:"Insertions ligamentaires", nature:"Nature", definition_situation_anatomique:"Situation", fonction:"Fonction", localisation:"Localisation", origine:"Origine", insertion:"Insertion", trajet_rapports_anatomiques:"Trajet et rapports", innervation:"Innervation", vascularisation:"Vascularisation", terminaison:"Terminaison", synergie_antagonisme:"Synergie et antagonisme", variations_anatomiques:"Variations anatomiques", rapports:"Rapports", fonctions:"Fonctions", fractures:"Fractures", abreviation:"Abréviation", nature_chimique:"Nature chimique", glande_ou_organe_producteur:"Producteur", cellules_productrices:"Cellules productrices", explication_medicale:"Explication médicale", contexte_utilisation:"Contexte d’utilisation", synonyme_officiel:"Synonyme ou terme officiel", mecanisme_physiologique:"Mécanisme physiologique", facteurs_declenchants:"Facteurs déclenchants", regulation:"Régulation", role_organisme:"Rôle dans l’organisme", role_physiologique:"Rôle physiologique", origine_production:"Origine et production", valeurs_reference:"Valeurs de référence", facteurs_influencant:"Facteurs influençant les valeurs", causes_augmentation:"Causes d’augmentation", causes_diminution:"Causes de diminution", signes_cliniques_variations:"Signes et manifestations cliniques", methodes_dosage:"Méthodes de dosage", interet_diagnostique:"Intérêt diagnostique", consequences_variations:"Conséquences des variations", prise_en_charge_anomalies:"Prise en charge des anomalies", caracteristiques_biologiques:"Caractéristiques biologiques", antigenes:"Antigènes", anticorps:"Anticorps", genetique_heredite:"Génétique et hérédité", repartition:"Répartition", compatibilite_transfusionnelle:"Compatibilité transfusionnelle", incompatibilite_immunologique:"Incompatibilité immunologique", examens_biologiques:"Examens biologiques", importance_clinique:"Importance clinique", particularites:"Particularités", classification:"Classification", etiologie:"Étiologie", agent_pathogene:"Agent pathogène", physiopathologie:"Physiopathologie", facteurs_risque:"Facteurs de risque", epidemiologie:"Épidémiologie", mode_transmission:"Mode de transmission", periode_incubation:"Période d’incubation", mode_survenue:"Mode de survenue", delai_apparition:"Délai d’apparition", signes_fonctionnels:"Signes fonctionnels", signes_physiques:"Signes physiques", examens_complementaires:"Examens complémentaires", diagnostic_positif:"Diagnostic positif", diagnostic_differentiel:"Diagnostic différentiel", evolution:"Évolution", complications:"Complications", traitement_medical:"Traitement médical", traitement_chirurgical:"Traitement chirurgical", pronostic:"Pronostic", prevention:"Prévention", anomalies_associees:"Anomalies associées", etude_clinique:"Étude clinique", causes_agent_pathogene:"Causes", traitement:"Traitement", pathologies:"Pathologies associées", famille:"Famille botanique", partie_utilisee:"Partie utilisée", composition_nutritionnelle:"Composition nutritionnelle", proprietes_etudiees:"Propriétés étudiées", utilisations_traditionnelles:"Utilisations traditionnelles", interets_physiologiques:"Intérêts physiologiques", mode_consommation:"Mode de consommation", precautions:"Précautions et contre-indications", sources:"Sources indiquées (à vérifier)",absorption_metabolisme:"Absorption et métabolisme",besoins_nutritionnels:"Besoins nutritionnels",carence:"Carence vitaminique",carence_causes_et_facteurs_de_risque:"Carence : causes et facteurs de risque",carence_complications:"Carence : complications",carence_diagnostic:"Carence : diagnostic",carence_manifestations_cliniques:"Carence : manifestations cliniques",carence_prevention_et_prise_en_charge:"Carence : prévention et prise en charge",correspondance_fiches:"Correspondance avec les fiches individuelles",exces_toxicite:"Excès et toxicité",exces_toxicite_causes:"Excès et toxicité : causes",exces_toxicite_complications:"Excès et toxicité : complications",exces_toxicite_manifestations_cliniques:"Excès et toxicité : manifestations cliniques",exces_toxicite_prevention:"Excès et toxicité : prévention",identification:"Identification",interet_clinique:"Intérêt clinique",organes_presents:"Organes présents dans les régions",organisation_anatomique:"Organisation anatomique",regions_et_structures:"Principales régions et structures",reperes_anatomiques:"Repères anatomiques",roles_fonctions:"Rôles et fonctions biologiques",roles_fonctions_croissance_et_developpement:"Rôles et fonctions : croissance et développement",roles_fonctions_maintien_des_tissus_epitheliaux:"Rôles et fonctions : maintien des tissus épithéliaux",roles_fonctions_reproduction:"Rôles et fonctions : reproduction",roles_fonctions_systeme_immunitaire:"Rôles et fonctions : système immunitaire",roles_fonctions_vision:"Rôles et fonctions : vision",sources_alimentaires:"Sources alimentaires",supplementation:"Supplémentation",supplementation_formes_disponibles:"Supplémentation : formes disponibles",supplementation_indications_medicales:"Supplémentation : indications médicales",supplementation_interactions_medicamenteuses:"Supplémentation : interactions médicamenteuses",supplementation_precautions_d_utilisation:"Supplémentation : précautions d'utilisation",termes_associes:"Termes médicaux associés", formes_presentations:"Formes et présentations", mecanisme_action:"Mécanisme d’action", proprietes_pharmacologiques:"Propriétés pharmacologiques", indications:"Indications thérapeutiques", posologie:"Posologie et administration", modalites_administration:"Modalités d’administration", pharmacocinetique:"Pharmacocinétique", contre_indications:"Contre-indications", precautions_emploi:"Précautions d’emploi", effets_indesirables:"Effets indésirables", interactions_medicamenteuses:"Interactions médicamenteuses", grossesse_allaitement:"Grossesse et allaitement", enfant_personne_agee:"Enfant et personne âgée", populations_particulieres:"Populations particulières", surdosage:"Surdosage et intoxication", surveillance:"Surveillance clinique et biologique", conservation:"Conservation", conseils_utilisation:"Conseils d’utilisation et conservation", statut_reglementaire:"Statut réglementaire", utilisation_pratique:"Utilisation pratique", sources_scientifiques:"Sources scientifiques", morphologie:"Morphologie", reservoir:"Réservoir", transmission:"Transmission", maladies_provoquees:"Maladies provoquées", symptomes:"Symptômes", diagnostic:"Diagnostic", manifestations_cliniques:"Manifestations cliniques", causes_possibles:"Causes possibles", signes_associes:"Signes associés", evaluation_clinique:"Évaluation clinique", prise_en_charge_generale:"Prise en charge générale", signes_de_gravite:"Complications ou signes de gravité", organes_impliques:"Organes impliqués", pourquoi:"Pourquoi cela se produit-il ?", signification:"À quoi cela correspond-il ?", autres_questions:"Autres questions", que_faire:"Que faire ?", quand_sinquieter:"Quand faut-il s’inquiéter ?"};
  // Champs dont la place est fixe sur le site ; tous les autres sont déplaçables
  const FIXES = ["categorie", "systeme", "groupe", "latin", "synonymes", "nature", "definition", "resume"];
  const mobile = k => !FIXES.includes(k) && !TECH.has(k);
  let figs = [];
  let rubs = null, cur = null, champs = [], dirty = false, existe = false, timer = null;
  const etat = (t, err) => { const e = $("#e-save"); e.textContent = t || ""; e.className = err ? "err" : "vide"; };

  function texte(v, kind) { return v == null ? "" : kind === "text" ? String(v) : kind === "list" ? v.join("\n") : JSON.stringify(v, null, 1); }
  function liste() {
    const modele = (rubs[cur.type] && rubs[cur.type].modele) || [], vus = new Set(), out = [];
    const ajoute = (k, label, kind) => { if (!vus.has(k)) { vus.add(k); out.push({k, label, kind}); } };
    modele.filter(m => !CORE.has(m.k) && !TECH.has(m.k) && ((m.k in cur.contenu) || (!existe && m.p >= 25))).forEach(m => ajoute(m.k, m.label, m.kind));
    Object.keys(cur.contenu).filter(k => !CORE.has(k) && k !== "ordre_rubriques").forEach(k => ajoute(k, (modele.find(m => m.k === k) || {}).label || LABELS[k] || humaniser(k), kindOf(cur.contenu[k])));
    const ordre = [].concat(cur.contenu.ordre_rubriques || []);
    const base = [...ordre, ...Object.keys(LABELS).filter(k => !ordre.includes(k))];
    const rang = f => { const i = base.indexOf(f.k); return i < 0 ? base.length : i; };
    return out.sort((x, y) => rang(x) - rang(y));
  }
  function champ(f) {
    const requis = f.k === "categorie" || (f.k === "systeme" && cur.type !== "bio");
    f.el = h("textarea", {id: "c-" + f.k, rows: f.kind === "text" ? 4 : 3}); f.el.value = texte(cur.contenu[f.k], f.kind);
    const fixe = f.k === "categorie" || f.k === "systeme" || TECH.has(f.k);
    f.outils = fixe ? null : h("div", {class: "outils-champ"},
      mobile(f.k) ? h("button", {type: "button", title: "Monter", "aria-label": "Monter " + f.label, onclick: () => monter(f, -1)}, "↑") : null,
      mobile(f.k) ? h("button", {type: "button", title: "Descendre", "aria-label": "Descendre " + f.label, onclick: () => monter(f, 1)}, "↓") : null,
      f.el.tagName === "TEXTAREA" && f.kind !== "json" ? h("button", {type: "button", class: "b-tab", onclick: () => {
        const z = f.el, avant = z.value.slice(0, z.selectionEnd), apres = z.value.slice(z.selectionEnd);
        z.value = avant + (avant && !avant.endsWith("\n") ? "\n" : "") + "| Colonne 1 | Colonne 2 |\n| valeur | valeur |" + (apres && !apres.startsWith("\n") ? "\n" : "") + apres;
        z.focus(); changer();
      }}, "+ Tableau") : null,
      h("button", {type: "button", title: "Supprimer ce champ", "aria-label": "Supprimer " + f.label, onclick: () => supprimerChamp(f)}, "✕"),
      f.kind !== "json" ? (f.vers = h("select", {"aria-label": "Déplacer le texte de " + f.label, onchange: e => transferer(f, e.target.value)})) : null);
    return f.bloc = h("div", {class: "champ"}, h("div", {class: "champ-tete"}, h("label", {for: "c-" + f.k}, f.label + (requis ? " *" : ""), AIDE[f.kind] ? h("small", {}, " — " + AIDE[f.kind]) : null), f.outils), f.el);
  }
  // Replace les champs à l'écran (fixes d'abord, comme sur le site) et met à jour les menus « Déplacer vers »
  function ranger() {
    const place = f => TECH.has(f.k) ? 99 : mobile(f.k) ? FIXES.length : FIXES.indexOf(f.k);
    champs.sort((x, y) => place(x) - place(y));
    const modele = (rubs[cur.type] && rubs[cur.type].modele) || [];
    const cibles = new Map([["definition", "Définition"]]);
    modele.forEach(m => cibles.set(m.k, m.label));
    champs.forEach(f => cibles.set(f.k, f.label));
    for (const f of champs) {
      if (TECH.has(f.k)) continue;
      $("#e-champs").append(f.bloc);
      if (f.vers) f.vers.replaceChildren(h("option", {value: ""}, "Déplacer le texte vers…"),
        ...[...cibles].filter(([k]) => k !== f.k && k !== "categorie" && k !== "systeme" && !CORE.has(k) && !TECH.has(k)).map(([k, l]) => h("option", {value: k}, l)));
    }
  }
  function monter(f, sens) {
    const m = champs.filter(x => mobile(x.k)), autre = m[m.indexOf(f) + sens];
    if (!autre) return;
    const i = champs.indexOf(f), j = champs.indexOf(autre);
    [champs[i], champs[j]] = [champs[j], champs[i]];
    ranger(); changer();
  }
  function supprimerChamp(f) {
    if (f.el.value.trim() && !confirm("Supprimer le champ « " + f.label + " » et son texte ?")) return;
    champs.splice(champs.indexOf(f), 1); f.bloc.remove(); delete cur.contenu[f.k];
    ranger(); changer(); etat("Champ « " + f.label + " » supprimé.");
  }
  function creer(k, label, kind) {
    const f = {k, label, kind}; champs.push(f); champ(f); ranger(); return f;
  }
  function transferer(source, k) {
    const texteSource = source.el.value.trim();
    if (!k) return;
    if (!texteSource) { source.vers.value = ""; return etat("Ce champ est vide : rien à déplacer.", true); }
    const m = ((rubs[cur.type] && rubs[cur.type].modele) || []).find(x => x.k === k);
    const cible = champs.find(x => x.k === k) || creer(k, k === "definition" ? "Définition" : (m && m.label) || LABELS[k] || humaniser(k), k === "definition" ? "text" : (m && m.kind) || source.kind);
    if (cible.kind === "json") { source.vers.value = ""; return; }
    const deja = cible.el.value.trim();
    cible.el.value = deja ? deja + "\n" + texteSource : texteSource;
    champs.splice(champs.indexOf(source), 1); source.bloc.remove(); delete cur.contenu[source.k];
    ranger(); changer(); cible.el.focus();
    etat("Texte déplacé de « " + source.label + " » vers « " + cible.label + " ».");
  }
  function formulaire() {
    champs = liste();
    const modele = (rubs[cur.type] && rubs[cur.type].modele) || [], deja = new Set(champs.map(f => f.k));
    const dispo = [...(modele.some(m => m.k === "definition") ? [] : [{k: "definition", label: "Définition", kind: "text"}]), ...modele].filter(m => !CORE.has(m.k) && !TECH.has(m.k) && !deja.has(m.k));
    const normaux = champs.filter(f => !TECH.has(f.k)), tech = champs.filter(f => TECH.has(f.k));
    const id = h("span", {id: "e-id", class: "vide"}, existe ? "Identifiant : " + cur.id : "");
    $("#e-form").replaceChildren(
      h("div", {class: "champ"}, h("label", {for: "e-terme"}, "Terme *"), h("input", {id: "e-terme", value: cur.terme || "", autocomplete: "off"}), id),
      h("div", {class: "champ"}, h("label", {for: "e-type"}, "Rubrique *"),
        h("select", {id: "e-type", disabled: existe}, ...Object.values(rubs).map(r => h("option", {value: r.id, selected: r.id === cur.type}, r.nom)))),
      h("div", {id: "e-champs"}),
      h("div", {class: "champ"}, h("label", {for: "e-img"}, "Illustrations ", h("small", {}, "— réduites à 1200 px avant l’envoi")), h("div", {id: "e-figs", class: "figs"}),
        h("input", {id: "e-img", type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true})),
      h("div", {class: "champ"}, h("label", {for: "e-add"}, "Ajouter un champ"),
        h("select", {id: "e-add"}, h("option", {value: ""}, "Choisir…"), ...dispo.map(m => h("option", {value: m.k}, m.label)), h("option", {value: "__autre"}, "Autre champ…"))),
      tech.length ? h("details", {}, h("summary", {}, "Champs techniques (sources, relecture, ordre)"), ...tech.map(champ)) : "");
    normaux.forEach(champ); ranger();
    figs = Array.isArray(cur.contenu.illustrations) ? [...cur.contenu.illustrations] : []; rendreFigs();
    $("#e-img").onchange = ajouterImages;
    $("#e-terme").oninput = () => { if (!existe) $("#e-id").textContent = "Identifiant : " + slug($("#e-terme").value); };
    $("#e-type").onchange = e => { const {c} = lire(); cur.contenu = c; cur.type = e.target.value; cur.terme = $("#e-terme").value; formulaire(); };
    $("#e-add").onchange = e => {
      let k = e.target.value; if (!k) return;
      const m = dispo.find(x => x.k === k);
      if (k === "__autre") { k = slug(prompt("Nom du champ (lettres minuscules, sans accents) :") || "").replace(/-/g, "_"); if (!k) { e.target.value = ""; return; } }
      if (champs.some(f => f.k === k)) { e.target.value = ""; return; }
      e.target.value = ""; creer(k, m ? m.label : LABELS[k] || humaniser(k), m ? m.kind : "text").el.focus(); changer();
    };
    majApercu();
  }
  function rendreFigs() {
    $("#e-figs").replaceChildren(...figs.map(u => h("figure", {class: "fig"}, h("img", {src: u, alt: "Illustration de la fiche"}),
      h("button", {type: "button", class: "btn ghost", onclick: () => { figs = figs.filter(x => x !== u); rendreFigs(); changer(); }}, "Retirer"))));
  }
  async function reduire(f) {
    const bmp = await createImageBitmap(f), k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise(ok => c.toBlob(ok, "image/webp", 0.82));
  }
  async function ajouterImages(e) {
    const dossier = (existe ? cur.id : slug($("#e-terme").value)) || "divers";
    for (const f of [...e.target.files]) {
      etat("Envoi de l’image « " + f.name + " »…");
      try {
        const blob = await reduire(f), ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
        const chemin = `${dossier}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const r = await sb.storage.from("illustrations").upload(chemin, blob, {contentType: blob.type, cacheControl: "31536000"});
        if (r.error) throw r.error;
        figs.push(sb.storage.from("illustrations").getPublicUrl(chemin).data.publicUrl);
      } catch (err) { etat("Image non envoyée : " + (err.message || err) + (/bucket|not found/i.test(err.message || "") ? " (exécutez phase11_illustrations.sql)" : ""), true); }
    }
    e.target.value = ""; rendreFigs(); changer();
  }
  function lire() {
    const c = structuredClone(cur.contenu), erreurs = [];
    for (const f of champs) {
      const v = f.el.value; f.el.removeAttribute("aria-invalid");
      if (f.kind === "text") { v.trim() ? c[f.k] = v.trim() : delete c[f.k]; }
      else if (f.kind === "list") { const a = v.split("\n").map(x => x.trim()).filter(Boolean); a.length ? c[f.k] = a : delete c[f.k]; }
      else if (!v.trim()) delete c[f.k];
      else try { c[f.k] = JSON.parse(v); } catch { f.el.setAttribute("aria-invalid", "true"); erreurs.push(f.label); }
    }
    const ordre = champs.filter(f => mobile(f.k) && f.kind !== "json" && c[f.k] != null).map(f => f.k);
    ordre.length ? c.ordre_rubriques = ordre : delete c.ordre_rubriques;
    figs.length ? c.illustrations = [...figs] : delete c.illustrations;
    return {c, erreurs, terme: $("#e-terme").value.trim()};
  }
  function entete() {
    $("#e-titre").textContent = cur.terme || "Nouvelle fiche";
    const nonPubliee = cur.en_ligne && JSON.stringify(cur.contenu) !== JSON.stringify(cur.contenu_publie);
    $("#e-statut").replaceChildren(puce(cur.statut || "brouillon"), existe ? h("span", {class: "vide"}, " version " + cur.version) : null,
      cur.publication_prevue ? h("span", {class: "puce p-a_verifier"}, "Programmée le " + new Date(cur.publication_prevue).toLocaleString("fr-FR", {dateStyle: "short", timeStyle: "short"})) : null, nonPubliee ? h("span", {class: "puce p-a_verifier"}, "Modifications non publiées") : null);
  }
  // Une ligne « | a | b | » devient un tableau, « • a » ou « - a » une puce, le reste un paragraphe
  function blocs(v, t = x => x) {
    const out = []; let ul = null, tab = null;
    for (const l of [].concat(v).join("\n").split("\n").map(x => x.trim()).filter(Boolean)) {
      const puce = l.match(/^(?:[•·▪–*-])\s+(.*)$/);
      if (/^\|.*\|$/.test(l)) {
        ul = null;
        if (/^[|\s:-]+$/.test(l) && l.includes("-")) continue;
        const titre = !tab;
        if (titre) { tab = h("table", {}); out.push(h("div", {class: "tableau"}, tab)); }
        tab.append(h("tr", {}, l.slice(1, -1).split("|").map(c => h(titre ? "th" : "td", {}, t(c.trim())))));
      } else if (puce) {
        tab = null; if (!ul) out.push(ul = h("ul", {}));
        ul.append(h("li", {}, t(puce[1])));
      } else { ul = tab = null; out.push(h("p", {}, t(l))); }
    }
    return out;
  }
  function corps(v) { return typeof v === "string" || kindOf(v) === "list" ? h("div", {}, blocs(v)) : h("pre", {}, JSON.stringify(v, null, 1)); }
  function majApercu() {
    if ($("#e-apercu").hidden) return;
    const {c, terme} = lire(), rub = rubs[$("#e-type").value];
    $("#e-apercu").replaceChildren(...[
      h("p", {class: "ap-etiq"}, "Aperçu de la fiche"),
      h("p", {}, h("span", {class: "rub"}, rub ? rub.nom : ""), c.systeme ? " " + c.systeme : ""),
      h("h2", {}, terme || "Terme à saisir"),
      c.latin ? h("p", {class: "vide"}, h("i", {}, c.latin)) : null,
      c.synonymes ? h("p", {class: "vide"}, "Aussi : " + [].concat(c.synonymes).join(", ")) : null,
      c.nature ? h("p", {}, "Nature : " + [].concat(c.nature).join(", ")) : null,
      c.definition ? h("div", {class: "ap-def"}, blocs(c.definition)) : h("p", {class: "ap-manque"}, "Pas encore de définition"),
      ...figs.map(u => h("img", {src: u, alt: "Illustration", style: "max-width:100%;border-radius:8px"})),
      ...(c.ordre_rubriques || []).map(k => h("section", {}, h("h3", {}, (champs.find(f => f.k === k) || {}).label), corps(c[k]))),
      c.categorie ? h("p", {class: "vide"}, "Catégorie : " + c.categorie) : null].filter(Boolean));
  }
  function changer() { dirty = true; etat("Modifications non enregistrées…"); clearTimeout(timer); timer = setTimeout(() => { if ($("#e-terme").value.trim()) enregistrer(null, true); }, 2000); majApercu(); }

  async function enregistrer(statut, auto) {
    clearTimeout(timer);
    const {c, erreurs, terme} = lire(), type = $("#e-type").value, id = existe ? cur.id : slug(terme);
    if (!terme) return etat("Saisissez d’abord le terme.", true), false;
    if (!id) return etat("Le terme doit contenir des lettres ou des chiffres.", true), false;
    if (erreurs.length) return etat("JSON invalide dans : " + erreurs.join(", "), true), false;
    etat("Enregistrement…");
    const ligne = {terme, type, contenu: c}; if (statut) ligne.statut = statut;
    const r = existe ? await sb.from("fiches").update(ligne).eq("id", id).select().single()
                     : await sb.from("fiches").insert({...ligne, id, statut: statut || "brouillon"}).select().single();
    if (r.error) return etat(r.error.code === "23505" ? `Une fiche « ${terme} » existe déjà dans cette rubrique.` : "Non enregistré : " + r.error.message, true), false;
    cur = r.data; existe = true; dirty = false;
    history.replaceState(null, "", "#fiche/" + encodeURIComponent(id));
    $("#e-id").textContent = "Identifiant : " + id; $("#e-type").disabled = true; entete();
    etat((auto ? "Sauvegarde automatique à " : "Enregistré à ") + new Date().toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"}));
    return true;
  }
  const localeISO = d => d ? new Date(new Date(d) - new Date(d).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
  async function programmer() {
    const v = $("#e-prog").value;
    if (v && new Date(v) <= new Date()) return etat("Choisissez une date et une heure futures.", true);
    if (!await enregistrer()) return;
    const r = await sb.from("fiches").update({publication_prevue: v ? new Date(v).toISOString() : null}).eq("id", cur.id).select().single();
    if (r.error) return etat("Programmation impossible : " + r.error.message, true);
    cur = r.data; entete(); etat(v ? "Publication programmée : elle sera effective à l’heure dite, dès qu’un appareil se synchronise." : "Programmation annulée.");
  }
  async function publier() {
    if (!await enregistrer()) return;
    if (!confirm(`Publier « ${cur.terme} » dans DicMed ?`)) return;
    const r = await sb.rpc("publier_lot", {ids: [cur.id]});
    if (r.error) return etat("Non publié : " + r.error.message, true);
    const n = await sb.from("fiches").select("*").eq("id", cur.id).single(); if (n.data) cur = n.data;
    $("#e-prog").value = ""; entete(); etat("Publié. DicMed le recevra à sa prochaine mise à jour.");
  }
  async function dupliquer() {
    if (!await enregistrer()) return;
    for (let i = 1; i <= 6; i++) {
      const terme = cur.terme + (i === 1 ? " (copie)" : ` (copie ${i})`), id = slug(terme);
      const r = await sb.from("fiches").insert({id, terme, type: cur.type, statut: "brouillon", contenu: {...cur.contenu, terme}}).select("id").single();
      if (!r.error) { location.hash = "#fiche/" + encodeURIComponent(id); return; }
      if (r.error.code !== "23505") return etat("Duplication impossible : " + r.error.message, true);
    }
  }
  async function supprimer() {
    if (!existe) { location.hash = "#fiches"; return; }
    if (cur.en_ligne) return etat("Cette fiche est en ligne : retirez-la d’abord de DicMed (liste des fiches).", true);
    if (!confirm(`Supprimer définitivement « ${cur.terme} » et son historique ?`)) return;
    const r = await sb.from("fiches").delete().eq("id", cur.id);
    if (r.error) return etat("Suppression impossible : " + r.error.message, true);
    await sb.from("journal").insert({operation: "suppression", details: {id: cur.id, terme: cur.terme}});
    dirty = false; location.hash = "#fiches";
  }

  async function quitter() { if (dirty && cur && $("#e-terme") && $("#e-terme").value.trim()) await enregistrer(null, true); dirty = false; clearTimeout(timer); }
  // Ancienne fiche encore dans les fichiers de DicMed : ajoutée à Supabase comme « déjà publiée » à sa première ouverture
  async function reprendre(id) {
    for (const chemin of ["../data/termes.json", "../data/bio.json", "../termes.json", "../bio.json"]) {
      const rep = await fetch(chemin).catch(() => null);
      if (!rep || !rep.ok) continue;
      const json = await rep.json(), f = (Array.isArray(json) ? json : json.termes || json.fiches || []).find(x => x.id === id);
      if (!f) continue;
      const date = new Date(json.genere_le || Date.now()).toISOString();
      const r = await sb.from("fiches").insert({id, terme: f.terme.trim(), type: f.type, contenu: f, statut: "publie", contenu_publie: f, en_ligne: true, publie_le: date, maj_publique: date}).select().single();
      if (r.error) throw r.error;
      return r.data;
    }
    return null;
  }

  async function ouvrir(id) {
    await quitter();
    if (!rubs) { const r = await sb.from("rubriques").select("id,nom,modele").order("ordre"); rubs = Object.fromEntries((r.data || []).map(x => [x.id, x])); }
    VUES.forEach(v => $("#v-" + v).hidden = v !== "editeur");
    document.querySelectorAll("#menu button").forEach(b => b.classList.toggle("on", b.dataset.v === "fiches"));
    info(""); $("#e-hist").hidden = true;
    if (id) {
      const r = await sb.from("fiches").select("*").eq("id", id).maybeSingle();
      let ligne = r.data, motif = r.error && r.error.message;
      if (!ligne && !motif) { info("Ouverture de la fiche…"); try { ligne = await reprendre(id); info(""); } catch (e) { motif = e.message; } }
      if (!ligne) { vue("fiches"); return info("Impossible d’ouvrir la fiche « " + id + " » : " + (motif || "introuvable dans Supabase et dans les fichiers de DicMed."), true); }
      cur = ligne; existe = true;
    } else { cur = {type: Object.keys(rubs)[0] || "jargon", terme: "", contenu: {}, statut: "brouillon", version: 1}; existe = false; }
    dirty = false; $("#e-apercu").hidden = false; $(".e-grille").classList.add("avec"); formulaire(); $("#e-prog").value = localeISO(cur.publication_prevue); entete(); etat("");
  }

  async function historique() {
    const z = $("#e-hist");
    if (!existe) return etat("Enregistrez d’abord la fiche.", true);
    if (!z.hidden) { z.hidden = true; return; }
    const r = await sb.from("fiches_versions").select("id,version,contenu,cree_le").eq("fiche_id", cur.id).order("version", {ascending: false}).limit(30);
    if (r.error) return etat("Historique indisponible : " + r.error.message, true);
    const diff = c => [...new Set([...Object.keys(c), ...Object.keys(cur.contenu)])].filter(k => JSON.stringify(c[k]) !== JSON.stringify(cur.contenu[k]))
      .map(k => (champs.find(f => f.k === k) || {}).label || humaniser(k));
    z.hidden = false;
    z.replaceChildren(h("h2", {}, "Versions précédentes"), ...(r.data.length ? r.data.map(v => h("div", {class: "item"},
      h("span", {}, `Version ${v.version} — ${new Date(v.cree_le).toLocaleString("fr-FR")} `, h("small", {class: "vide"}, "Champs différents : " + (diff(v.contenu).join(", ") || "aucun"))),
      h("button", {class: "btn ghost", type: "button", onclick: () => restaurer(v)}, "Restaurer")))
      : [h("p", {class: "vide"}, "Aucune version précédente : la fiche n’a pas encore été modifiée.")]));
  }
  async function restaurer(v) {
    if (!confirm(`Restaurer la version ${v.version} ? La version actuelle est conservée dans l’historique.`)) return;
    if (dirty && !await enregistrer()) return;
    const r = await sb.from("fiches").update({terme: v.contenu.terme || cur.terme, contenu: v.contenu}).eq("id", cur.id);
    if (r.error) return etat("Restauration impossible : " + r.error.message, true);
    await sb.from("journal").insert({operation: "restauration", details: {id: cur.id, version: v.version, nombre: 1}});
    dirty = false; await ouvrir(cur.id); etat("Version " + v.version + " restaurée. Pensez à la publier si nécessaire.");
  }
  $("#e-form").addEventListener("input", e => { if (e.target.id !== "e-add" && !e.target.closest(".outils-champ")) changer(); });
  $("#e-save-b").onclick = () => enregistrer();
  $("#e-verif").onclick = () => enregistrer("a_verifier");
  $("#e-prog-b").onclick = programmer; $("#e-hist-b").onclick = historique; $("#e-pub").onclick = publier; $("#e-dup").onclick = dupliquer; $("#e-sup").onclick = supprimer;
  $("#e-prev").onclick = () => { const a = $("#e-apercu"); a.hidden = !a.hidden; $(".e-grille").classList.toggle("avec", !a.hidden); majApercu(); };
  window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  return {ouvrir, quitter, rafraichir: () => { rubs = null; }};
})();
