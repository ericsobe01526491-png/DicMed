"use strict";
window.dicmedStudio = true;
// DicMed Studio — phase 2 : connexion, tableau de bord, liste des fiches, publication et retrait par lot.
const sb = window.dicmedSupabase, $ = s => document.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === false || v === undefined) continue;
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return e;
}
const STATUTS = {brouillon: "Brouillon", a_verifier: "À vérifier", publie: "Publié", retire: "Retiré"};
const OPS = {publication: "Publication", retrait: "Retrait", import: "Import", suppression: "Suppression", restauration: "Restauration", relecture: "Relecture", rubrique: "Rubrique", publication_programmee: "Publication programmée"};
const VUES = ["tableau", "fiches", "editeur", "import", "stats", "contrib", "rub"];
let PAR_PAGE = 50;
const RESEAU = "Impossible de joindre Supabase : réseau, VPN ou antivirus. Vous restez connecté, réessayez dans un instant.";
let RUB = {}, page = 0, total = 0, sel = new Set(), ids = [];
const dateFr = d => d ? new Date(d).toLocaleDateString("fr-FR") : "—";
const puce = s => h("span", {class: "puce p-" + s}, STATUTS[s] || s);
const info = (t, err) => { $("#msg").textContent = t || ""; $("#msg").className = err ? "err" : ""; };

// ------------------------------------------------------------ connexion
async function demarrer(session) {
  $("#connexion").hidden = !!session; $("#app").hidden = !session;
  if (!session) return;
  const {data, error} = await sb.rpc("est_admin");
  if (error && /fetch|network|failed/i.test(error.message || "")) {
    $("#connexion").hidden = false; $("#app").hidden = true;
    $("#lm").textContent = RESEAU; return;
  }
  if (error || !data) {
    await sb.auth.signOut();
    $("#connexion").hidden = false; $("#app").hidden = true;
    $("#lm").textContent = error ? "Le Studio n’est pas encore installé : exécutez supabase_studio.sql dans Supabase (SQL Editor)."
                                 : "Ce compte n’a pas l’accès administrateur au Studio.";
    return;
  }
  const r = await sb.from("rubriques").select("id,nom").order("ordre");
  RUB = Object.fromEntries((r.data || []).map(x => [x.id, x.nom]));
  $("#f-rub").replaceChildren(h("option", {value: ""}, "Toutes les rubriques"), ...Object.entries(RUB).map(([id, nom]) => h("option", {value: id}, nom)));
  route();
}
if (!sb) $("#lm").textContent = "Connexion impossible : supabase-config.js est introuvable à la racine du site.";
else {
  sb.auth.getSession().then(({data}) => demarrer(data && data.session));
  $("#lf").addEventListener("submit", async e => {
    e.preventDefault(); $("#lb").disabled = true; $("#lm").textContent = "";
    const {data, error} = await sb.auth.signInWithPassword({email: $("#em").value.trim(), password: $("#pw").value});
    $("#lb").disabled = false;
    if (error) $("#lm").textContent = /fetch|network|failed/i.test(error.message || "") ? RESEAU : "Adresse ou mot de passe incorrect."; else { $("#pw").value = ""; demarrer(data.session); }
  });
  $("#out").onclick = async () => { await sb.auth.signOut(); demarrer(null); };
}

// ------------------------------------------------------------ navigation
document.querySelectorAll("#menu button").forEach(b => b.onclick = () => vue(b.dataset.v));
function vue(n) {
  if (window.Editeur) Editeur.quitter();
  history.replaceState(null, "", "#" + n); info("");
  VUES.forEach(v => { $("#v-" + v).hidden = v !== n; const m = $(`#menu [data-v=${v}]`); if (m) m.classList.toggle("on", v === n); });
  if (n === "tableau") tableau(); else if (n === "fiches") fiches(); else if (n === "stats") Admin.statistiques(); else if (n === "contrib") Admin.contributions(); else if (n === "rub") Admin.rubriques();
}
function route() {
  const hs = location.hash;
  if (hs.startsWith("#fiche/")) return Editeur.ouvrir(decodeURIComponent(hs.slice(7)));
  if (hs === "#nouvelle") return Editeur.ouvrir(null);
  const v = hs.slice(1); vue(["fiches", "import", "stats", "contrib", "rub"].includes(v) ? v : "tableau");
}
window.addEventListener("hashchange", route);

// ------------------------------------------------------------ tableau de bord
async function tableau() {
  await sb.rpc("publier_programmees");
  const {data, error} = await sb.rpc("stats_studio");
  if (error) return info("Erreur : " + error.message, true);
  const s = data.statuts || {};
  const voir = f => () => { $("#f-st").value = f.st || ""; $("#f-rub").value = f.rub || ""; $("#f-q").value = f.q || ""; $("#f-txt").value = ""; page = 0; sel.clear(); vue("fiches"); };
  const kpi = (l, v, f) => h("button", {class: "kpi", type: "button", onclick: f ? voir(f) : null, disabled: !f}, h("span", {}, l), h("b", {}, String(v || 0)));
  $("#kpis").replaceChildren(kpi("Fiches", data.total, {}), kpi("À relire", data.a_relire, {q: "relire"}), kpi("Sans définition", data.sans_definition, {q: "sansdef"}),
    kpi("Rubriques", data.par_rubrique.filter(r => r.n > 0).length), kpi("Brouillons", s.brouillon, {st: "brouillon"}), kpi("À vérifier", s.a_verifier, {st: "a_verifier"}), kpi("Publiées", s.publie, {st: "publie"}));
  const barres = (zone, lignes, action) => { const max = Math.max(1, ...lignes.map(r => r.n));
    zone.replaceChildren(...lignes.map(r => h("div", {class: "ligne" + (action ? " clic" : ""), onclick: action ? action(r) : null}, h("span", {}, r.nom),
      h("span", {class: "barre"}, h("i", {style: `width:${Math.round(100 * r.n / max)}%`})), h("b", {}, String(r.n))))); };
  barres($("#par-rub"), data.par_rubrique, r => voir({rub: r.id}));
  barres($("#par-sys"), data.par_systeme || []);
  $("#dernieres").replaceChildren(...(data.dernieres.length ? data.dernieres.map(d => h("div", {class: "item"}, h("span", {}, d.terme), puce(d.statut)))
    : [h("p", {class: "vide"}, "Aucune fiche pour l’instant. L’import des fiches existantes arrive à la phase 4.")]));
  $("#journal").replaceChildren(...(data.journal.length ? data.journal.map(j => h("div", {class: "item"},
    h("span", {}, `${OPS[j.operation] || j.operation} de ${j.nombre || 0} fiche(s)`), h("span", {class: "vide"}, dateFr(j.cree_le))))
    : [h("p", {class: "vide"}, "Aucune publication enregistrée.")]));
}

// ------------------------------------------------------------ liste des fiches
let attente;
$("#f-txt").oninput = () => { clearTimeout(attente); attente = setTimeout(() => { page = 0; fiches(); }, 300); };
$("#f-n").onchange = e => { PAR_PAGE = +e.target.value; page = 0; fiches(); };
$("#f-rub").onchange = $("#f-st").onchange = $("#f-q").onchange = () => { page = 0; fiches(); };
$("#prec").onclick = () => { if (page > 0) { page--; fiches(); } };
$("#suiv").onclick = () => { if ((page + 1) * PAR_PAGE < total) { page++; fiches(); } };

async function fiches() {
  let q = sb.from("fiches").select("id,terme,type,statut,version,modifie_le,en_ligne,relu:contenu->relu", {count: "exact"});
  const t = $("#f-txt").value.trim().replace(/[%_,()]/g, " ");
  if (t) q = q.ilike("terme", `%${t}%`);
  if ($("#f-rub").value) q = q.eq("type", $("#f-rub").value);
  if ($("#f-st").value) q = q.eq("statut", $("#f-st").value);
  if ($("#f-q").value === "relire") q = q.eq("contenu->>relu", "false");
  if ($("#f-q").value === "sansdef") q = q.or("contenu->>definition.is.null,contenu->>definition.eq.");
  const {data, count, error} = await q.order("modifie_le", {ascending: false}).range(page * PAR_PAGE, page * PAR_PAGE + PAR_PAGE - 1);
  if (error) return info("Erreur : " + error.message, true);
  total = count || 0; ids = data.map(f => f.id);
  $("#nb").textContent = total + (total > 1 ? " fiches trouvées" : " fiche trouvée");
  $("#pg").textContent = total ? `Page ${page + 1} sur ${Math.ceil(total / PAR_PAGE)}` : "";
  $("#prec").disabled = page === 0; $("#suiv").disabled = (page + 1) * PAR_PAGE >= total;
  $("#lignes").replaceChildren(...(data.length ? data.map(f => h("tr", {},
      h("td", {}, h("input", {type: "checkbox", "aria-label": "Sélectionner " + f.terme, checked: sel.has(f.id), onchange: e => { e.target.checked ? sel.add(f.id) : sel.delete(f.id); majLot(); }})),
      h("td", {}, h("a", {href: "#fiche/" + encodeURIComponent(f.id)}, h("b", {}, f.terme)), h("small", {}, f.id)),
      h("td", {}, String(f.version)),
      h("td", {}, h("span", {class: "rub"}, RUB[f.type] || f.type)),
      h("td", {}, dateFr(f.modifie_le)),
      h("td", {}, puce(f.statut), f.relu === false ? h("span", {class: "puce p-a_verifier"}, "À relire") : null)))
    : [h("tr", {}, h("td", {colspan: 6, class: "vide"}, "Aucune fiche ne correspond à cette recherche."))]));
  majLot();
}
$("#tout").onchange = e => { ids.forEach(id => e.target.checked ? sel.add(id) : sel.delete(id)); fiches(); };
function majLot() {
  $("#lot").hidden = !sel.size;
  $("#lot-n").textContent = sel.size + (sel.size > 1 ? " fiches sélectionnées" : " fiche sélectionnée");
  $("#tout").checked = ids.length > 0 && ids.every(id => sel.has(id));
}
async function lot(fn, verbe) {
  const liste = [...sel];
  if (!confirm(`${verbe} ${liste.length} fiche(s) ?`)) return;
  $("#b-pub").disabled = $("#b-ret").disabled = true;
  const {data, error} = await sb.rpc(fn, {ids: liste});
  $("#b-pub").disabled = $("#b-ret").disabled = false;
  if (error) return info("Rien n’a été modifié. " + error.message, true);
  sel.clear(); info(`${data} fiche(s) traitée(s).`); fiches();
}
$("#b-pub").onclick = () => lot("publier_lot", "Publier");
$("#b-ret").onclick = () => lot("retirer_lot", "Retirer de DicMed");
$("#b-rel").onclick = () => lot("marquer_relues", "Marquer comme relues");
$("#b-del").onclick = async () => {
  const liste = [...sel];
  if (!confirm(`Supprimer définitivement ${liste.length} fiche(s) hors ligne, avec leur historique ? Les fiches en ligne ne sont pas touchées.`)) return;
  let faites = 0;
  for (let i = 0; i < liste.length; i += 100) {
    const r = await sb.from("fiches").delete().in("id", liste.slice(i, i + 100)).eq("en_ligne", false).select("id");
    if (r.error) return info("Suppression interrompue : " + r.error.message, true);
    faites += r.data.length;
  }
  await sb.from("journal").insert({operation: "suppression", details: {nombre: faites}});
  sel.clear(); info(`${faites} fiche(s) supprimée(s)` + (liste.length > faites ? ` ; ${liste.length - faites} en ligne ignorée(s) : retirez-les d’abord de DicMed.` : "."));
  fiches();
};
