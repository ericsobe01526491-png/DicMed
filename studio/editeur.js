"use strict";
// DicMed Studio — phase 3 : éditeur de fiches (utilise sb, h, $, STATUTS, puce définis dans studio.js).
window.Editeur = (function () {
  const TECH = new Set(["src", "relu", "ordre", "ordre_rubriques"]), CORE = new Set(["id", "terme", "type", "illustrations"]);
  const slug = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  const humaniser = k => k.replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
  const kindOf = v => typeof v === "string" ? "text" : (Array.isArray(v) && v.every(x => typeof x === "string")) ? "list" : "json";
  const AIDE = {text: "", list: "Un élément par ligne", json: "Format JSON (avancé)"};
  let figs = [];
  let rubs = null, cur = null, champs = [], dirty = false, existe = false, timer = null;
  const etat = (t, err) => { const e = $("#e-save"); e.textContent = t || ""; e.className = err ? "err" : "vide"; };

  function texte(v, kind) { return v == null ? "" : kind === "text" ? String(v) : kind === "list" ? v.join("\n") : JSON.stringify(v, null, 1); }
  function liste() {
    const modele = (rubs[cur.type] && rubs[cur.type].modele) || [], vus = new Set(), out = [];
    const ajoute = (k, label, kind) => { if (!vus.has(k)) { vus.add(k); out.push({k, label, kind}); } };
    modele.filter(m => !CORE.has(m.k) && !TECH.has(m.k) && ((m.k in cur.contenu) || (!existe && m.p >= 25))).forEach(m => ajoute(m.k, m.label, m.kind));
    Object.keys(cur.contenu).filter(k => !CORE.has(k)).forEach(k => ajoute(k, (modele.find(m => m.k === k) || {}).label || humaniser(k), kindOf(cur.contenu[k])));
    return out;
  }
  function champ(f) {
    const requis = f.k === "categorie" || (f.k === "systeme" && cur.type !== "bio");
    f.el = h("textarea", {id: "c-" + f.k, rows: f.kind === "text" ? 4 : 3}); f.el.value = texte(cur.contenu[f.k], f.kind);
    return h("div", {class: "champ"}, h("label", {for: "c-" + f.k}, f.label + (requis ? " *" : ""), AIDE[f.kind] ? h("small", {}, " — " + AIDE[f.kind]) : null), f.el);
  }
  function formulaire() {
    champs = liste();
    const modele = (rubs[cur.type] && rubs[cur.type].modele) || [], deja = new Set(champs.map(f => f.k));
    const dispo = modele.filter(m => !CORE.has(m.k) && !deja.has(m.k));
    const normaux = champs.filter(f => !TECH.has(f.k)), tech = champs.filter(f => TECH.has(f.k));
    const id = h("span", {id: "e-id", class: "vide"}, existe ? "Identifiant : " + cur.id : "");
    $("#e-form").replaceChildren(
      h("div", {class: "champ"}, h("label", {for: "e-terme"}, "Terme *"), h("input", {id: "e-terme", value: cur.terme || "", autocomplete: "off"}), id),
      h("div", {class: "champ"}, h("label", {for: "e-type"}, "Rubrique *"),
        h("select", {id: "e-type", disabled: existe}, ...Object.values(rubs).map(r => h("option", {value: r.id, selected: r.id === cur.type}, r.nom)))),
      ...normaux.map(champ),
      h("div", {class: "champ"}, h("label", {for: "e-img"}, "Illustrations ", h("small", {}, "— réduites à 1200 px avant l’envoi")), h("div", {id: "e-figs", class: "figs"}),
        h("input", {id: "e-img", type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true})),
      h("div", {class: "champ"}, h("label", {for: "e-add"}, "Ajouter un champ"),
        h("select", {id: "e-add"}, h("option", {value: ""}, "Choisir…"), ...dispo.map(m => h("option", {value: m.k}, m.label)), h("option", {value: "__autre"}, "Autre champ…"))),
      tech.length ? h("details", {}, h("summary", {}, "Champs techniques (sources, relecture, ordre)"), ...tech.map(champ)) : null);
    figs = Array.isArray(cur.contenu.illustrations) ? [...cur.contenu.illustrations] : []; rendreFigs();
    $("#e-img").onchange = ajouterImages;
    $("#e-terme").oninput = () => { if (!existe) $("#e-id").textContent = "Identifiant : " + slug($("#e-terme").value); };
    $("#e-type").onchange = e => { const {c} = lire(); cur.contenu = c; cur.type = e.target.value; cur.terme = $("#e-terme").value; formulaire(); };
    $("#e-add").onchange = e => {
      let k = e.target.value; if (!k) return;
      const m = dispo.find(x => x.k === k);
      if (k === "__autre") { k = slug(prompt("Nom du champ (lettres minuscules, sans accents) :") || "").replace(/-/g, "_"); if (!k) { e.target.value = ""; return; } }
      if (champs.some(f => f.k === k)) { e.target.value = ""; return; }
      const f = {k, label: m ? m.label : humaniser(k), kind: m ? m.kind : "text"}; champs.push(f);
      e.target.parentNode.before(champ(f)); e.target.value = ""; f.el.focus(); changer();
    };
    $("#e-form").querySelectorAll("input,textarea").forEach(() => 0);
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
    figs.length ? c.illustrations = [...figs] : delete c.illustrations;
    return {c, erreurs, terme: $("#e-terme").value.trim()};
  }
  function entete() {
    $("#e-titre").textContent = cur.terme || "Nouvelle fiche";
    const nonPubliee = cur.en_ligne && JSON.stringify(cur.contenu) !== JSON.stringify(cur.contenu_publie);
    $("#e-statut").replaceChildren(puce(cur.statut || "brouillon"), existe ? h("span", {class: "vide"}, " version " + cur.version) : null,
      cur.publication_prevue ? h("span", {class: "puce p-a_verifier"}, "Programmée le " + new Date(cur.publication_prevue).toLocaleString("fr-FR", {dateStyle: "short", timeStyle: "short"})) : null, nonPubliee ? h("span", {class: "puce p-a_verifier"}, "Modifications non publiées") : null);
  }
  function corps(v) { return typeof v === "string" ? h("p", {}, v) : kindOf(v) === "list" ? h("ul", {}, ...v.map(x => h("li", {}, x))) : h("pre", {}, JSON.stringify(v, null, 1)); }
  function majApercu() {
    if ($("#e-apercu").hidden) return;
    const {c, terme} = lire();
    $("#e-apercu").replaceChildren(h("h2", {}, terme || "…"), c.latin ? h("p", {class: "vide"}, c.latin) : null, ...figs.map(u => h("img", {src: u, alt: "", style: "max-width:100%;border-radius:8px"})),
      ...champs.filter(f => !TECH.has(f.k) && f.k !== "latin" && c[f.k] != null).map(f => [h("h3", {}, f.label), corps(c[f.k])]));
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
  async function ouvrir(id) {
    await quitter();
    if (!rubs) { const r = await sb.from("rubriques").select("id,nom,modele").order("ordre"); rubs = Object.fromEntries((r.data || []).map(x => [x.id, x])); }
    VUES.forEach(v => $("#v-" + v).hidden = v !== "editeur");
    document.querySelectorAll("#menu button").forEach(b => b.classList.toggle("on", b.dataset.v === "fiches"));
    info(""); $("#e-hist").hidden = true;
    if (id) {
      const r = await sb.from("fiches").select("*").eq("id", id).maybeSingle();
      if (r.error || !r.data) { location.hash = "#fiches"; return info("Fiche introuvable.", true); }
      cur = r.data; existe = true;
    } else { cur = {type: Object.keys(rubs)[0] || "jargon", terme: "", contenu: {}, statut: "brouillon", version: 1}; existe = false; }
    dirty = false; formulaire(); $("#e-prog").value = localeISO(cur.publication_prevue); entete(); etat("");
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
  $("#e-form").addEventListener("input", e => { if (e.target.id !== "e-add") changer(); });
  $("#e-save-b").onclick = () => enregistrer();
  $("#e-verif").onclick = () => enregistrer("a_verifier");
  $("#e-prog-b").onclick = programmer; $("#e-hist-b").onclick = historique; $("#e-pub").onclick = publier; $("#e-dup").onclick = dupliquer; $("#e-sup").onclick = supprimer;
  $("#e-prev").onclick = () => { const a = $("#e-apercu"); a.hidden = !a.hidden; $(".e-grille").classList.toggle("avec", !a.hidden); majApercu(); };
  window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  return {ouvrir, quitter, rafraichir: () => { rubs = null; }};
})();
