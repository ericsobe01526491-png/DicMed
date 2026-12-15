"use strict";
// DicMed Studio — Statistiques de lecture et Contributions (ancienne page Administration, fusionnée dans le Studio).
window.Admin = (function () {
  async function statistiques() {
    const jours = +$("#s-periode").value, zone = $("#s-top");
    zone.replaceChildren(h("p", {class: "vide"}, "Chargement…"));
    const [t, n] = await Promise.all([sb.rpc("top_fiches", {jours, limite: 20}), sb.rpc("total_vues", {jours})]);
    if (t.error) return zone.replaceChildren(h("p", {class: "err"}, /PGRST202|function/i.test((t.error.code || "") + t.error.message)
      ? "Les statistiques ne sont pas encore activées : exécutez supabase_stats.sql dans Supabase (SQL Editor)." : "Erreur : " + t.error.message));
    $("#s-total").textContent = n.error ? "—" : String(n.data);
    const max = Math.max(1, ...t.data.map(r => Number(r.vues)));
    zone.replaceChildren(...(t.data.length ? t.data.map((r, i) => h("div", {class: "ligne rang"}, h("span", {}, String(i + 1)),
      h("a", {href: "#fiche/" + encodeURIComponent(r.fiche_id)}, r.terme || r.fiche_id), h("span", {class: "barre"}, h("i", {style: `width:${Math.round(100 * r.vues / max)}%`})), h("b", {}, String(r.vues))))
      : [h("p", {class: "vide"}, "Aucune lecture enregistrée sur cette période.")]));
  }
  $("#s-periode").onchange = statistiques;

  let CONTRIB = [], filtre = "TOUTES";
  const STAT = {EN_ATTENTE: "En attente", ACCEPTEE: "Acceptée", REFUSEE: "Refusée"};
  async function contributions() {
    info("Chargement…");
    let r = await sb.from("suggestions").select("*").order("created_at", {ascending: false});
    if (r.error) r = await sb.from("suggestions").select("*");
    if (r.error) return info("Erreur : " + r.error.message, true);
    CONTRIB = r.data || []; info(""); liste();
  }
  function liste() {
    const n = k => k === "TOUTES" ? CONTRIB.length : CONTRIB.filter(c => c.statut === k).length;
    $("#c-filtres").replaceChildren(...[["TOUTES", "Toutes"], ...Object.entries(STAT)].map(([k, l]) =>
      h("button", {type: "button", class: filtre === k ? "btn" : "btn ghost", onclick: () => { filtre = k; liste(); }}, `${l} (${n(k)})`)));
    const l = CONTRIB.filter(c => filtre === "TOUTES" || c.statut === filtre);
    $("#c-liste").replaceChildren(...(l.length ? l.map(carte) : [h("p", {class: "vide"}, "Aucune contribution.")]));
  }
  function carte(c) {
    const cleMotif = Object.keys(c).find(k => /(motif|refus|reason)/i.test(k) && !/statut/i.test(k));
    const ch = (t, v) => v ? h("div", {class: "ch"}, h("b", {}, t + " : "), v) : null;
    const motif = h("input", {type: "text", placeholder: "Motif du refus (facultatif)", "aria-label": "Motif du refus"});
    const decider = async statut => {
      const maj = {statut}; if (statut === "REFUSEE" && cleMotif && motif.value.trim()) maj[cleMotif] = motif.value.trim();
      const {error} = await sb.from("suggestions").update(maj).eq("id", c.id);
      if (error) info("Erreur : " + error.message, true); else { c.statut = statut; if (maj[cleMotif]) c[cleMotif] = maj[cleMotif]; liste(); }
    };
    return h("article", {class: "carte"},
      h("header", {}, h("span", {}, h("span", {class: "rub"}, String(c.type || "").replace(/_/g, " ")), " ", h("b", {}, c.terme_propose || c.terme_cible || "")), h("span", {class: "puce p-" + (c.statut === "ACCEPTEE" ? "publie" : c.statut === "REFUSEE" ? "retire" : "a_verifier")}, STAT[c.statut] || c.statut || "")),
      ch("Rubrique concernée", c.champ_cible), ch("Contenu proposé", c.contenu_propose), ch("Justification / source", c.justification),
      cleMotif && c[cleMotif] ? ch("Motif du refus", c[cleMotif]) : null,
      c.statut === "EN_ATTENTE" ? h("div", {class: "e-barre"}, motif, h("button", {class: "btn", type: "button", onclick: () => decider("ACCEPTEE")}, "Accepter"), h("button", {class: "btn ghost", type: "button", onclick: () => decider("REFUSEE")}, "Refuser")) : null);
  }
  $("#c-rafr").onclick = contributions;

  // ---- Rubriques : création et modification (nom affiché dans DicMed, champs proposés dans l'éditeur)
  const MODELE_TYPE = "systeme | Système | text | 100\ncategorie | Catégorie | text | 100\nlatin | Nom latin | text | 30\nsynonymes | Synonymes | list | 60\ndefinition | Définition | text | 100";
  async function rubriques() {
    info("Chargement…"); $("#r-form").hidden = true;
    const [r, s] = await Promise.all([sb.from("rubriques").select("*").order("ordre"), sb.rpc("stats_studio")]);
    if (r.error) return info("Erreur : " + r.error.message, true);
    info(r.data.length && !("pluriel" in r.data[0]) ? "Exécutez phase9_rubriques.sql dans Supabase pour activer la gestion des noms de rubriques." : "", !("pluriel" in (r.data[0] || {pluriel: 1})));
    const n = Object.fromEntries(((s.data && s.data.par_rubrique) || []).map(x => [x.id, x.n]));
    $("#r-liste").replaceChildren(...r.data.map(x => h("div", {class: "item"},
      h("span", {}, h("b", {}, x.pluriel || x.nom), h("small", {class: "vide"}, ` ${x.id} · ${n[x.id] || 0} fiche(s) · ${(x.modele || []).length} champs`)),
      h("button", {class: "btn ghost", type: "button", onclick: () => formulaire(x)}, "Modifier"))));
  }
  function formulaire(x) {
    $("#r-form").hidden = false; $("#r-id").value = x ? x.id : ""; $("#r-id").disabled = !!x;
    $("#r-plur").value = x ? (x.pluriel || x.nom || "") : ""; $("#r-sing").value = x ? (x.singulier || "") : ""; $("#r-ordre").value = x ? x.ordre : 20;
    $("#r-modele").value = x ? (x.modele || []).map(m => `${m.k} | ${m.label} | ${m.kind} | ${m.p}`).join("\n") : MODELE_TYPE;
    $("#r-form").scrollIntoView({behavior: "smooth"});
  }
  async function sauver() {
    const id = $("#r-id").value.trim(), plur = $("#r-plur").value.trim(), sing = $("#r-sing").value.trim(), modele = [];
    if (!/^[a-z0-9_]+$/.test(id)) return info("Identifiant : lettres minuscules, chiffres et _ uniquement.", true);
    if (!plur || !sing) return info("Renseignez le nom au pluriel et au singulier.", true);
    for (const l of $("#r-modele").value.split("\n")) {
      const [k, label, kind = "text", p = "100"] = l.split("|").map(v => v.trim()); if (!k) continue;
      if (!/^[a-z0-9_]+$/.test(k) || !["text", "list", "json"].includes(kind)) return info(`Ligne invalide : « ${l} » (format : cle | Libellé | text ou list | 100)`, true);
      modele.push({k, label: label || k, kind, p: +p || 100});
    }
    const r = await sb.from("rubriques").upsert({id, nom: plur, pluriel: plur, singulier: sing, ordre: +$("#r-ordre").value || 20, modele});
    if (r.error) return info("Enregistrement impossible : " + r.error.message, true);
    await sb.from("journal").insert({operation: "rubrique", details: {id, nombre: 1}});
    location.reload();
  }
  $("#r-new").onclick = () => formulaire(null); $("#r-cancel").onclick = () => { $("#r-form").hidden = true; }; $("#r-save").onclick = sauver;
  return {statistiques, contributions, rubriques};
})();
