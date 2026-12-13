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
  return {statistiques, contributions};
})();
