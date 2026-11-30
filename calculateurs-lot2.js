"use strict";
// DicMed : calculateurs médicaux, lot 2 (n° 11 à 30). Chargé AVANT calculateurs.js, qui l'ajoute au catalogue.
// Même format que le lot 1 : champs, calc, formule, précautions, références (+ exemple de validation).
window.CALC_LOT2 = function (o) {
  const {fmt, COUL, jauge, AVERT} = o;
  const fx = x => new Intl.NumberFormat("fr-FR", {maximumFractionDigits: 4}).format(x);
  const N = (id, label, unite, min, max, depart, aide, more) => ({id, label, unite, min, max, pas: 1, depart, aide: "Ex. : " + aide, ...more});
  const CH = (id, label, options, defaut, more) => ({id, label, type: "choix", options, defaut, ...more});
  const SEXE = {id: "sexe", label: "Sexe", type: "bascule", options: [["h", "Homme"], ["f", "Femme"]], defaut: "h"};
  const CU = (id, label) => CH(id, label, [["umol", "µmol/L"], ["mg", "mg/dL"]], "umol");
  const umol = (x, u) => u === "mg" ? x * 88.4 : x;
  const P = (...l) => [...l, AVERT];
  const DV = "Double vérification professionnelle recommandée : ce résultat ne remplace ni la prescription ni le protocole du service.";
  const RCP = "Résumé des caractéristiques du produit (RCP) du médicament concerné : base-donnees-publique.medicaments.gouv.fr.";
  const SANS_DOSE = "Aucune posologie thérapeutique n’est proposée : la dose saisie vient de la prescription.";
  const dfg = [[0, 30, COUL.rouge, "Sévère"], [30, 60, COUL.orange, "Modérée"], [60, 90, COUL.bleu, "Légère"], [90, 150, COUL.vert, "Normale"]];
  const stade = d => d >= 90 ? ["G1 : fonction rénale normale ou élevée (à interpréter avec les marqueurs de lésion rénale)", "ok"] : d >= 60 ? ["G2 : légèrement diminuée", "info"] : d >= 45 ? ["G3a : diminution légère à modérée", "vigilance"]
    : d >= 30 ? ["G3b : diminution modérée à sévère", "vigilance"] : d >= 15 ? ["G4 : diminution sévère", "alerte"] : ["G5 : insuffisance rénale terminale", "alerte"];
  const maxAlerte = (dose, max, u) => max != null && dose > max ? ["Dose supérieure à la dose maximale saisie (" + fx(max) + " " + u + ") : ne pas administrer sans avis du prescripteur."] : [];
  const MAX = (id, label, unite) => N(id, label, unite, 0.1, 100000, "", "", {optionnel: true, aide: "Facultatif, selon le RCP", depart: 100});
  const verifCreat = v => { const c = umol(v.creat, v.cu); return c < 10 || c > 2500 ? "La créatinine doit correspondre à une valeur comprise entre 10 et 2 500 µmol/L (0,1 à 28 mg/dL)." : null; };

  return [
    {id: "cg", cat: "biologie", nom: "Clairance de la créatinine (Cockcroft-Gault)",
      def: "Estimation de la clairance de la créatinine (mL/min) à partir de l’âge, du poids, du sexe et de la créatinine.",
      utilite: "Repère utilisé pour adapter la posologie de médicaments à élimination rénale chez l’adulte.",
      champs: [N("age", "Âge", "ans", 18, 120, 60, "60"), N("poids", "Poids réel", "kg", 30, 300, 70, "70"), SEXE, N("creat", "Créatinine plasmatique", "", 0.1, 3000, 100, "100"), CU("cu", "Unité de la créatinine")], verif: verifCreat,
      calc: v => {
        const c = umol(v.creat, v.cu), r = (140 - v.age) * v.poids * (v.sexe === "h" ? 1.23 : 1.04) / c, [titre, niveau] = stade(r);
        return {principal: fmt(r, 0), nombre: r, dec: 0, unite: "mL/min", titre, niveau, lignes: [["Créatinine convertie", fmt(c, 0) + " µmol/L"], ["Valeur exacte", fmt(r, 1) + " mL/min"]],
          explication: "Le résultat est une clairance absolue (non rapportée à 1,73 m²). Les stades G1 à G5 sont ceux du DFG ; ils sont donnés à titre de repère.",
          alertes: ["Peu fiable en cas d’obésité, de dénutrition, d’œdèmes, d’insuffisance rénale aiguë ou de grossesse. Adaptation d’une dose : se référer au RCP.", DV], graphique: () => jauge({min: 0, max: 150, valeur: r, zones: dfg})};
      },
      formule: "Cl (mL/min) = (140 − âge) × poids (kg) × 1,23 ÷ créatinine (µmol/L) chez l’homme ; coefficient 1,04 chez la femme (équivalent à ÷ [72 × créatinine en mg/dL], × 0,85 chez la femme). 1 mg/dL = 88,4 µmol/L.",
      exemple: "Homme, 60 ans, 70 kg, créatinine 100 µmol/L : résultat attendu 68,9 mL/min.",
      precautions: P("Formule validée chez l’adulte ; non adaptée à l’enfant.", "Créatinine stable requise : inexacte en cas de variation rapide."),
      refs: ["Cockcroft DW, Gault MH. Prediction of creatinine clearance from serum creatinine. Nephron 1976 ; 16 : 31-41."]},
    {id: "ckdepi", cat: "biologie", nom: "Débit de filtration glomérulaire estimé (CKD-EPI 2021)",
      def: "Estimation du DFG (mL/min/1,73 m²) par l’équation CKD-EPI 2021, sans coefficient de race.",
      utilite: "Dépister et classer la maladie rénale chronique chez l’adulte.",
      champs: [N("age", "Âge", "ans", 18, 120, 60, "60"), SEXE, N("creat", "Créatinine plasmatique", "", 0.1, 3000, 1, "1,0"), CU("cu", "Unité de la créatinine")].map(f => f.id === "cu" ? {...f, defaut: "mg"} : f), verif: verifCreat,
      calc: v => {
        const sc = umol(v.creat, v.cu) / 88.4, f = v.sexe === "f", k = f ? 0.7 : 0.9, a = f ? -0.241 : -0.302;
        const d = 142 * Math.pow(Math.min(sc / k, 1), a) * Math.pow(Math.max(sc / k, 1), -1.2) * Math.pow(0.9938, v.age) * (f ? 1.012 : 1), [titre, niveau] = stade(d);
        return {principal: fmt(d, 0), nombre: d, dec: 0, unite: "mL/min/1,73 m²", titre, niveau, lignes: [["Créatinine convertie", fmt(sc, 2) + " mg/dL"]],
          explication: "Le diagnostic de maladie rénale chronique exige un DFG < 60 ou un marqueur de lésion rénale persistant plus de 3 mois.",
          alertes: ["Estimation non valable en insuffisance rénale aiguë, chez l’enfant, en grossesse, ni pour dosage de médicaments à marge étroite sans avis spécialisé."], graphique: () => jauge({min: 0, max: 150, valeur: d, zones: dfg})};
      },
      formule: "DFG = 142 × min(Scr/κ ; 1)^α × max(Scr/κ ; 1)^−1,200 × 0,9938^âge × 1,012 (si femme). Scr en mg/dL ; κ = 0,7 (F) ou 0,9 (H) ; α = −0,241 (F) ou −0,302 (H).",
      exemple: "Homme, 60 ans, créatinine 1,0 mg/dL : résultat attendu ≈ 86 mL/min/1,73 m² (G2).",
      precautions: P("Équation validée chez l’adulte uniquement.", "Résultat à confirmer sur une seconde mesure en cas d’anomalie."),
      refs: ["Inker LA et al. New creatinine- and cystatin C-based equations to estimate GFR without race. N Engl J Med 2021 ; 385 : 1737-1749.", "KDIGO 2012 Clinical Practice Guideline for CKD. Kidney Int Suppl 2013 ; 3 : 1-150."]},
    {id: "rac", cat: "biologie", nom: "Rapport albuminurie/créatininurie (RAC)",
      def: "Rapport entre l’albumine et la créatinine dans un échantillon d’urine.",
      utilite: "Détecter et quantifier une albuminurie, marqueur de lésion rénale et de risque cardiovasculaire.",
      champs: [N("alb", "Albuminurie", "mg/L", 0, 100000, 60, "60"), N("cr", "Créatininurie", "", 0.1, 100, 8, "8", {pas: 0.5}), CH("cru", "Unité de la créatininurie", [["mmol", "mmol/L"], ["g", "g/L"]], "mmol")],
      calc: v => {
        const mm = v.alb / (v.cru === "g" ? v.cr * 8.84 : v.cr), mg = mm * 8.84, A = mm < 3 ? ["A1 : normale ou légèrement augmentée", "ok"] : mm <= 30 ? ["A2 : modérément augmentée", "vigilance"] : ["A3 : sévèrement augmentée", "alerte"];
        return {principal: fmt(mm, 1), nombre: mm, dec: 1, unite: "mg/mmol", titre: A[0], niveau: A[1], lignes: [["Équivalent", fmt(mg, 0) + " mg/g"]],
          explication: "Seuils KDIGO : A1 < 3 mg/mmol (30 mg/g) ; A2 de 3 à 30 mg/mmol (30 à 300 mg/g) ; A3 > 30 mg/mmol (300 mg/g). Un résultat anormal se confirme sur 2 échantillons sur 3 mois.",
          alertes: ["Fièvre, effort intense, infection urinaire ou règles peuvent fausser le résultat."], graphique: () => jauge({min: 0, max: 60, valeur: mm, zones: [[0, 3, COUL.vert, "A1"], [3, 30, COUL.orange, "A2"], [30, 60, COUL.rouge, "A3"]]})};
      },
      formule: "RAC (mg/mmol) = albuminurie (mg/L) ÷ créatininurie (mmol/L). RAC (mg/g) = RAC (mg/mmol) × 8,84. 1 g/L de créatinine = 8,84 mmol/L.",
      exemple: "Albuminurie 60 mg/L, créatininurie 8 mmol/L : résultat attendu 7,5 mg/mmol (≈ 66 mg/g, A2).",
      precautions: P("Échantillon de préférence : premières urines du matin.", "Une albuminurie isolée ne suffit pas à poser un diagnostic."),
      refs: ["KDIGO 2012 Clinical Practice Guideline for CKD. Kidney Int Suppl 2013 ; 3 : 1-150.", "Haute Autorité de santé (HAS) : maladie rénale chronique de l’adulte."]},
    {id: "fena", cat: "biologie", nom: "Excrétion fractionnelle du sodium (FENa)",
      def: "Pourcentage du sodium filtré qui est éliminé dans les urines.",
      utilite: "Aide à distinguer une insuffisance rénale aiguë fonctionnelle d’une atteinte tubulaire.",
      champs: [N("una", "Sodium urinaire", "mmol/L", 1, 500, 20, "20"), N("pna", "Sodium plasmatique", "mmol/L", 100, 180, 140, "140"), N("ucr", "Créatinine urinaire", "", 0.1, 100000, 50, "50"), CH("uu", "Unité (créat. urinaire)", [["umol", "µmol/L"], ["mmol", "mmol/L"], ["mg", "mg/dL"]], "mg"),
        N("pcr", "Créatinine plasmatique", "", 0.1, 3000, 2, "2"), CH("pu", "Unité (créat. plasmatique)", [["umol", "µmol/L"], ["mg", "mg/dL"]], "mg")],
      calc: v => {
        const u = v.uu === "mmol" ? v.ucr * 1000 : umol(v.ucr, v.uu), p = umol(v.pcr, v.pu), r = v.una * p / (v.pna * u) * 100;
        const [titre, niveau] = r < 1 ? ["Évocateur d’une origine fonctionnelle (pré-rénale)", "info"] : r <= 2 ? ["Zone intermédiaire", "vigilance"] : ["Évocateur d’une atteinte tubulaire", "vigilance"];
        return {principal: fmt(r, 2), nombre: r, dec: 2, unite: "%", titre, niveau, lignes: [["Créatinine urinaire convertie", fmt(u, 0) + " µmol/L"], ["Créatinine plasmatique convertie", fmt(p, 0) + " µmol/L"]],
          explication: "Repères usuels : < 1 % évocateur d’une cause fonctionnelle ; > 2 % évocateur d’une nécrose tubulaire. Les valeurs intermédiaires ne permettent pas de conclure.",
          alertes: ["Non fiable sous diurétiques, en cas de maladie rénale chronique, de glycosurie ou d’obstruction : l’avis du médecin est indispensable."], graphique: () => jauge({min: 0, max: 4, dec: 0, valeur: r, zones: [[0, 1, COUL.bleu, "< 1 %"], [1, 2, COUL.orange, "1 à 2 %"], [2, 4, COUL.rouge, "> 2 %"]]})};
      },
      formule: "FENa (%) = [Na urinaire × créatinine plasmatique] ÷ [Na plasmatique × créatinine urinaire] × 100 (créatinines dans la même unité).",
      exemple: "Na urinaire 20, Na plasmatique 140, créatinine urinaire 50 mg/dL, plasmatique 2 mg/dL : résultat attendu 0,57 %.",
      precautions: P("Prélever sang et urines au même moment.", "Interprétation toujours clinique."),
      refs: ["Espinel CH. The FENa test. JAMA 1976 ; 236 : 579-581."]},
    {id: "ag", cat: "biologie", nom: "Trou anionique sanguin",
      def: "Différence entre les cations et anions mesurés dans le sang.",
      utilite: "Orienter l’analyse d’une acidose métabolique.",
      champs: [N("na", "Sodium", "mmol/L", 100, 180, 140, "140"), N("cl", "Chlorure", "mmol/L", 60, 140, 104, "104"), N("hco3", "Bicarbonates", "mmol/L", 2, 60, 24, "24"), N("alb", "Albuminémie (facultatif)", "g/L", 5, 70, "", "40", {optionnel: true, depart: 40})],
      calc: v => {
        const ag = v.na - v.cl - v.hco3, corr = v.alb != null ? ag + 0.25 * (40 - v.alb) : null, x = corr != null ? corr : ag;
        const [titre, niveau] = x < 8 ? ["Trou anionique bas", "info"] : x <= 16 ? ["Dans la plage habituelle", "ok"] : x <= 20 ? ["Trou anionique élevé", "vigilance"] : ["Trou anionique nettement élevé", "alerte"];
        return {principal: fmt(ag, 0), nombre: ag, dec: 0, unite: "mmol/L", titre, niveau, lignes: corr != null ? [["Corrigé de l’albuminémie", fmt(corr, 1) + " mmol/L"]] : [],
          explication: "Valeur habituelle : environ 8 à 16 mmol/L (varie selon le laboratoire ; le potassium n’est pas pris en compte). L’hypoalbuminémie abaisse le trou anionique : la correction évite de le sous-estimer.",
          alertes: ["Un trou anionique élevé peut accompagner une situation grave (acidocétose, acidose lactique, intoxication) : en cas de symptômes, avis médical urgent."], graphique: () => jauge({min: -4, max: 30, valeur: x, zones: [[-4, 8, COUL.bleu, "Bas"], [8, 16, COUL.vert, "Habituel"], [16, 20, COUL.orange, "Élevé"], [20, 30, COUL.rouge, "Très élevé"]]})};
      },
      formule: "Trou anionique = Na⁺ − (Cl⁻ + HCO₃⁻). Corrigé = TA + 0,25 × (40 − albuminémie en g/L).",
      exemple: "Na 140, Cl 104, HCO₃ 24 mmol/L : résultat attendu 12 mmol/L.",
      precautions: P("Les valeurs de référence dépendent de la technique du laboratoire."),
      refs: ["Kraut JA, Madias NE. Serum anion gap: its uses and limitations in clinical medicine. Clin J Am Soc Nephrol 2007 ; 2 : 162-174."]},
    {id: "osm", cat: "biologie", nom: "Osmolarité plasmatique calculée",
      def: "Estimation de la concentration totale de particules dissoutes dans le plasma.",
      utilite: "Évaluer l’hydratation et les désordres du sodium ou du glucose.",
      champs: [N("na", "Sodium", "mmol/L", 100, 180, 140, "140"), N("gly", "Glycémie", "", 0.1, 100, 5, "5", {pas: 0.5}), CH("gu", "Unité de la glycémie", [["mmol", "mmol/L"], ["g", "g/L"]], "mmol"), N("ure", "Urée", "", 0.1, 100, 5, "5", {pas: 0.5}), CH("uu", "Unité de l’urée", [["mmol", "mmol/L"], ["g", "g/L"]], "mmol")],
      calc: v => {
        const g = v.gu === "g" ? v.gly * 5.55 : v.gly, u = v.uu === "g" ? v.ure * 16.65 : v.ure, r = 2 * v.na + g + u;
        const [titre, niveau] = r < 275 ? ["Hypo-osmolarité", "vigilance"] : r <= 295 ? ["Dans la plage habituelle", "ok"] : ["Hyperosmolarité", "vigilance"];
        return {principal: fmt(r, 0), nombre: r, dec: 0, unite: "mOsm/L", titre, niveau, lignes: [["Glycémie convertie", fmt(g, 1) + " mmol/L"], ["Urée convertie", fmt(u, 1) + " mmol/L"]],
          explication: "Plage habituelle : environ 275 à 295 mOsm/L. Une différence avec l’osmolalité mesurée (trou osmolaire) peut évoquer la présence d’une autre substance.",
          alertes: ["Une alcoolémie ou un toxique non pris en compte rendent cette estimation insuffisante."], graphique: () => jauge({min: 250, max: 330, valeur: r, zones: [[250, 275, COUL.bleu, "Basse"], [275, 295, COUL.vert, "Habituelle"], [295, 330, COUL.orange, "Élevée"]]})};
      },
      formule: "Osmolarité (mOsm/L) = 2 × Na (mmol/L) + glycémie (mmol/L) + urée (mmol/L). 1 g/L de glucose = 5,55 mmol/L ; 1 g/L d’urée = 16,65 mmol/L.",
      exemple: "Na 140, glycémie 5, urée 5 mmol/L : résultat attendu 290 mOsm/L.",
      precautions: P("Valeur calculée, distincte de l’osmolalité mesurée (mOsm/kg)."),
      refs: ["Rasouli M. Basic concepts and practical equations on osmolality: biochemical approach. Clin Biochem 2016."]},
    {id: "nacorr", cat: "biologie", nom: "Sodium corrigé en cas d’hyperglycémie",
      def: "Sodium que l’on mesurerait si la glycémie était normale.",
      utilite: "Distinguer une hyponatrémie vraie d’une dilution due à l’hyperglycémie.",
      champs: [N("na", "Sodium mesuré", "mmol/L", 100, 180, 128, "128"), N("gly", "Glycémie", "", 0.1, 100, 600, "600", {pas: 1, max: 2000}), CH("gu", "Unité de la glycémie", [["mg", "mg/dL"], ["g", "g/L"], ["mmol", "mmol/L"]], "mg")],
      calc: v => {
        const mg = v.gu === "g" ? v.gly * 100 : v.gu === "mmol" ? v.gly * 18.016 : v.gly, ex = Math.max(0, mg - 100) / 100, k = v.na + 1.6 * ex, k2 = v.na + 2.4 * ex;
        return {principal: fmt(k, 1), nombre: k, dec: 1, unite: "mmol/L", titre: k < 135 ? "Hyponatrémie persistante après correction" : k <= 145 ? "Sodium corrigé dans la plage habituelle" : "Hypernatrémie après correction", niveau: k >= 135 && k <= 145 ? "ok" : "vigilance",
          lignes: [["Glycémie convertie", fmt(mg, 0) + " mg/dL"], ["Avec le facteur 2,4 (variante)", fmt(k2, 1) + " mmol/L"]],
          explication: "Le facteur 1,6 est le plus utilisé ; 2,4 est proposé pour les glycémies très élevées. Pas de correction si la glycémie est ≤ 100 mg/dL (1 g/L).",
          alertes: ["Hyperglycémie majeure : situation potentiellement grave ; consulter en urgence si symptômes."]};
      },
      formule: "Na corrigé = Na mesuré + 1,6 × [(glycémie en mg/dL − 100) ÷ 100] (variante : 2,4). 1 g/L = 100 mg/dL ; 1 mmol/L = 18,02 mg/dL.",
      exemple: "Na 128 mmol/L, glycémie 600 mg/dL : résultat attendu 136,0 (facteur 2,4 : 140,0).",
      precautions: P("Facteur de correction discuté : l’interprétation reste clinique."),
      refs: ["Katz MA. Hyperglycemia-induced hyponatremia. N Engl J Med 1973 ; 289 : 843-844.", "Hillier TA et al. Hyponatremia: evaluating the correction factor for hyperglycemia. Am J Med 1999 ; 106 : 399-403."]},
    {id: "cacorr", cat: "biologie", nom: "Calcium corrigé selon l’albuminémie",
      def: "Calcul du calcium total corrigé de l’effet d’une albumine basse ou élevée.",
      utilite: "Éviter de sous-estimer une hypercalcémie ou de surestimer une hypocalcémie.",
      champs: [N("ca", "Calcium total", "", 0.1, 20, 2, "2,00", {pas: 0.1}), CH("cu", "Unité du calcium", [["mmol", "mmol/L"], ["mg", "mg/dL"]], "mmol"), N("alb", "Albuminémie", "g/L", 5, 70, 30, "30")],
      calc: v => {
        const ca = v.cu === "mg" ? v.ca / 4.008 : v.ca, r = ca + 0.02 * (40 - v.alb), [titre, niveau] = r < 2.2 ? ["Calcium corrigé bas", "vigilance"] : r <= 2.6 ? ["Dans la plage habituelle", "ok"] : ["Calcium corrigé élevé", "vigilance"];
        return {principal: fmt(r, 2), nombre: r, dec: 2, unite: "mmol/L", titre, niveau, lignes: [["Équivalent", fmt(r * 4.008, 1) + " mg/dL"]],
          explication: "Plage habituelle : environ 2,20 à 2,60 mmol/L (8,8 à 10,4 mg/dL). La référence reste le calcium ionisé en cas de doute.",
          alertes: ["Peu fiable en réanimation, en insuffisance rénale ou en cas d’anomalie de pH."], graphique: () => jauge({min: 1.6, max: 3.2, dec: 2, valeur: r, zones: [[1.6, 2.2, COUL.bleu, "Bas"], [2.2, 2.6, COUL.vert, "Habituel"], [2.6, 3.2, COUL.orange, "Élevé"]]})};
      },
      formule: "Ca corrigé (mmol/L) = Ca mesuré + 0,02 × (40 − albuminémie en g/L). 1 mmol/L = 4,008 mg/dL.",
      exemple: "Calcium 2,00 mmol/L, albumine 30 g/L : résultat attendu 2,20 mmol/L.",
      precautions: P("Les valeurs de référence dépendent du laboratoire."),
      refs: ["Payne RB et al. Interpretation of serum calcium in patients with abnormal serum proteins. Br Med J 1973 ; 4 : 643-646."]},
    {id: "diurese", cat: "biologie", nom: "Diurèse horaire rapportée au poids",
      def: "Volume d’urine émis par kilogramme et par heure.",
      utilite: "Surveiller la fonction rénale et le remplissage, surtout en soins critiques.",
      champs: [N("vol", "Volume d’urine", "mL", 0, 20000, 420, "420", {pas: 50}), N("duree", "Durée de recueil", "h", 0.5, 72, 6, "6", {pas: 0.5}), N("poids", "Poids", "kg", 2, 400, 70, "70")],
      calc: v => {
        const d = v.vol / v.duree / v.poids, [titre, niveau] = d < 0.5 ? ["Oligurie (adulte)", "alerte"] : d < 1 ? ["À surveiller", "vigilance"] : ["Diurèse conservée", "ok"];
        return {principal: fmt(d, 2), nombre: d, dec: 2, unite: "mL/kg/h", titre, niveau, lignes: [["Diurèse horaire", fmt(v.vol / v.duree, 0) + " mL/h"]],
          explication: "Chez l’adulte, une diurèse < 0,5 mL/kg/h pendant plusieurs heures est un critère d’atteinte rénale aiguë (KDIGO). Les seuils de l’enfant et du nouveau-né sont plus élevés.",
          alertes: ["Vérifier le recueil (sonde, fuites). Une oligurie persistante nécessite un avis médical."], graphique: () => jauge({min: 0, max: 3, dec: 1, valeur: d, zones: [[0, 0.5, COUL.rouge, "Oligurie"], [0.5, 1, COUL.orange, "Limite"], [1, 3, COUL.vert, "Conservée"]]})};
      },
      formule: "Diurèse (mL/kg/h) = volume (mL) ÷ durée (h) ÷ poids (kg).",
      exemple: "420 mL en 6 h chez 70 kg : résultat attendu 1,00 mL/kg/h.",
      precautions: P("Seuils indiqués pour l’adulte."),
      refs: ["KDIGO Clinical Practice Guideline for Acute Kidney Injury. Kidney Int Suppl 2012 ; 2 : 1-138."]},
    {id: "qtc", cat: "biologie", nom: "Intervalle QT corrigé (Bazett et Fridericia)",
      def: "Durée du QT corrigée de la fréquence cardiaque.",
      utilite: "Repérer un allongement du QT, facteur de risque de torsades de pointes.",
      champs: [N("qt", "Intervalle QT mesuré", "ms", 200, 700, 400, "400", {pas: 10}), N("fc", "Fréquence cardiaque", "bpm", 30, 220, 75, "75"), SEXE],
      calc: v => {
        const rr = 60 / v.fc, b = v.qt / Math.sqrt(rr), f = v.qt / Math.cbrt(rr), seuil = v.sexe === "f" ? 460 : 450, x = Math.max(b, f);
        const [titre, niveau] = x >= 500 ? ["QTc très allongé (≥ 500 ms)", "alerte"] : x >= seuil ? ["QTc allongé", "vigilance"] : ["QTc inférieur au seuil usuel", "ok"];
        return {principal: fmt(b, 0), nombre: b, dec: 0, unite: "ms (Bazett)", titre, niveau, lignes: [["Fridericia", fmt(f, 0) + " ms"], ["Intervalle RR", fmt(rr, 2) + " s"]],
          explication: "Repères usuels : QTc allongé à partir de 450 ms (homme) ou 460 ms (femme) ; risque majoré au-delà de 500 ms. Bazett surestime le QTc aux fréquences rapides : Fridericia est plus fiable.",
          alertes: ["Un QTc allongé avec malaise ou palpitations impose un avis médical urgent. L’interprétation d’un ECG revient au médecin."], graphique: () => jauge({min: 340, max: 560, valeur: x, zones: [[340, seuil, COUL.vert, "Habituel"], [seuil, 500, COUL.orange, "Allongé"], [500, 560, COUL.rouge, "≥ 500 ms"]]})};
      },
      formule: "Bazett : QTc = QT ÷ √RR ; Fridericia : QTc = QT ÷ ∛RR ; RR (s) = 60 ÷ fréquence cardiaque.",
      exemple: "QT 400 ms, FC 75 bpm : Bazett 447 ms ; Fridericia 431 ms.",
      precautions: P("Rythme régulier requis ; fibrillation atriale : moyenner plusieurs complexes."),
      refs: ["Bazett HC. An analysis of the time-relations of electrocardiograms. Heart 1920 ; 7 : 353-370.", "Fridericia LS. Acta Med Scand 1920 ; 53 : 469-486.", "Rautaharju PM et al. AHA/ACCF/HRS recommendations, part IV. Circulation 2009 ; 119 : e241-e250."]},

    // ---------------------------------------------------------------- Volet B : pharmacologie
    {id: "dosekg", cat: "pharmaco", nom: "Dose selon le poids (mg/kg/prise)",
      def: "Dose à administrer en une prise, à partir d’une posologie en mg/kg/prise.",
      utilite: "Vérifier un calcul de dose rapporté au poids.",
      champs: [N("poids", "Poids", "kg", 0.5, 400, 20, "20", {pas: 0.5}), N("poso", "Posologie prescrite", "mg/kg/prise", 0.1, 10000, 15, "15"), MAX("max", "Dose maximale par prise (facultatif)", "mg")],
      calc: v => {
        const d = v.poso * v.poids;
        return {principal: fmt(d, 1), nombre: d, dec: 1, unite: "mg par prise", titre: "Dose par prise", niveau: "info", lignes: [["Posologie", fx(v.poso) + " mg/kg/prise"], ["Poids", fx(v.poids) + " kg"]],
          explication: "Ce résultat est une dose PAR PRISE, et non une dose quotidienne. " + SANS_DOSE, alertes: [...maxAlerte(d, v.max, "mg"), DV]};
      },
      formule: "Dose (mg) = posologie (mg/kg) × poids (kg).",
      exemple: "20 kg × 15 mg/kg/prise : résultat attendu 300 mg par prise.",
      precautions: P("Ne pas confondre mg/kg/prise et mg/kg/jour (utiliser le calculateur de dose quotidienne).", "Dose maximale : à saisir uniquement si elle est documentée (RCP)."), refs: [RCP]},
    {id: "dosejour", cat: "pharmaco", nom: "Dose quotidienne et répartition des prises",
      def: "Dose totale par jour et dose par prise, à partir d’une posologie en mg/kg/jour.",
      utilite: "Répartir une dose quotidienne en plusieurs prises.",
      champs: [N("poids", "Poids", "kg", 0.5, 400, 20, "20", {pas: 0.5}), N("poso", "Posologie prescrite", "mg/kg/jour", 0.1, 10000, 30, "30"), N("prises", "Nombre de prises par jour", "", 1, 12, 3, "3"), MAX("max", "Dose maximale quotidienne (facultatif)", "mg/jour")],
      verif: v => Number.isInteger(v.prises) ? null : "Le nombre de prises doit être un nombre entier.",
      calc: v => {
        const j = v.poso * v.poids, p = j / v.prises;
        return {principal: fmt(p, 1), nombre: p, dec: 1, unite: "mg par prise", titre: "Dose par prise", niveau: "info", lignes: [["Dose quotidienne totale", fmt(j, 1) + " mg/jour"], ["Intervalle moyen entre prises", fmt(24 / v.prises, 1) + " h"]],
          explication: "Respecter les intervalles d’administration prescrits. " + SANS_DOSE, alertes: [...maxAlerte(j, v.max, "mg/jour"), DV]};
      },
      formule: "Dose quotidienne (mg/jour) = posologie (mg/kg/jour) × poids (kg) ; dose par prise = dose quotidienne ÷ nombre de prises.",
      exemple: "20 kg, 30 mg/kg/jour, 3 prises : 600 mg/jour, soit 200 mg par prise.",
      precautions: P("Ne pas confondre dose quotidienne et dose par prise.", "Vérifier la dose maximale quotidienne dans le RCP."), refs: [RCP]},
    {id: "volume", cat: "pharmaco", nom: "Conversion d’une dose en volume à administrer (mL)",
      def: "Volume de solution à prélever pour une dose prescrite.",
      utilite: "Passer d’une dose en mg à un volume en mL.",
      champs: [N("dose", "Dose prescrite", "", 0.1, 1000000, 250, "250"), CH("du", "Unité de la dose", [["mg", "mg"], ["ug", "µg"], ["g", "g"]], "mg"), N("conc", "Concentration disponible", "", 0.1, 100000, 50, "50"), CH("cu", "Unité de concentration", [["mg", "mg/mL"], ["ug", "µg/mL"]], "mg")],
      calc: v => {
        const mg = v.dose * (v.du === "g" ? 1000 : v.du === "ug" ? 0.001 : 1), c = v.conc * (v.cu === "ug" ? 0.001 : 1), ml = mg / c;
        return {principal: fmt(ml, 2), nombre: ml, dec: 2, unite: "mL", titre: "Volume à administrer", niveau: "info", lignes: [["Dose convertie", fx(mg) + " mg"], ["Concentration convertie", fx(c) + " mg/mL"]],
          explication: "La concentration est la quantité par mL, différente de la quantité totale contenue dans le flacon.", alertes: [DV]};
      },
      formule: "Volume (mL) = dose (mg) ÷ concentration (mg/mL).",
      exemple: "250 mg à 50 mg/mL : résultat attendu 5 mL.",
      precautions: P("Vérifier les unités et la concentration inscrite sur l’étiquette.", "Une concentration nulle ou négative est refusée."), refs: [RCP]},
    {id: "comprimes", cat: "pharmaco", nom: "Nombre de comprimés à administrer",
      def: "Nombre de comprimés correspondant à une dose prescrite.",
      utilite: "Convertir une dose en mg en nombre de comprimés.",
      champs: [N("dose", "Dose prescrite", "mg", 0.1, 100000, 500, "500"), N("dosage", "Dosage d’un comprimé", "mg", 0.1, 100000, 250, "250"), CH("frac", "Fractionnement autorisé", [["1", "Comprimé entier seulement"], ["0.5", "Demi-comprimé possible"], ["0.25", "Quart de comprimé possible"]], "1")],
      calc: v => {
        const n = v.dose / v.dosage, pas = parseFloat(v.frac), ok = Math.abs(n / pas - Math.round(n / pas)) < 1e-6;
        return {principal: fx(Math.round(n * 100) / 100), nombre: n, dec: 2, unite: "comprimé(s)", titre: ok ? "Nombre de comprimés" : "Dose non réalisable avec ce fractionnement", niveau: ok ? "info" : "alerte", lignes: [["Valeur exacte", fx(n)]],
          explication: "Seule une fraction autorisée pour le médicament peut être administrée.", alertes: [...(ok ? [] : ["Cette dose ne correspond pas à une fraction autorisée : contacter le prescripteur ou le pharmacien."]), "Un comprimé sécable n’est pas fractionnable dans toutes les situations (RCP, forme à libération prolongée).", DV]};
      },
      formule: "Nombre de comprimés = dose prescrite (mg) ÷ dosage d’un comprimé (mg).",
      exemple: "500 mg avec comprimés à 250 mg : résultat attendu 2 comprimés.",
      precautions: P("Vérifier dans le RCP si le comprimé peut être divisé."), refs: [RCP]},
    {id: "reconst", cat: "pharmaco", nom: "Reconstitution d’un médicament injectable",
      def: "Concentration obtenue après reconstitution d’un flacon.",
      utilite: "Connaître la concentration d’une préparation avant de prélever une dose.",
      champs: [N("qte", "Quantité de principe actif", "", 0.1, 100000, 1000, "1000"), CH("qu", "Unité de la quantité", [["mg", "mg"], ["g", "g"]], "mg"), N("vf", "Volume final après reconstitution", "mL", 0.1, 10000, 10, "10", {pas: 0.5}),
        N("solv", "Volume de solvant ajouté (facultatif)", "mL", 0.1, 10000, "", "9,6", {optionnel: true, depart: 10})],
      calc: v => {
        const mg = v.qte * (v.qu === "g" ? 1000 : 1), c = mg / v.vf, dep = v.solv != null ? v.vf - v.solv : null;
        return {principal: fx(Math.round(c * 1000) / 1000), nombre: c, dec: 2, unite: "mg/mL", titre: "Concentration finale", niveau: "info", lignes: [["Quantité totale", fx(mg) + " mg"], ...(dep != null ? [["Volume de déplacement", fx(Math.round(dep * 100) / 100) + " mL"]] : [])],
          explication: "Utiliser le volume final réel, non le seul volume de solvant ajouté : la poudre occupe un volume.", alertes: ["Suivre la notice du fabricant (solvant, stabilité, conservation).", DV]};
      },
      formule: "Concentration finale (mg/mL) = quantité totale (mg) ÷ volume final (mL).",
      exemple: "Flacon de 1 000 mg, volume final 10 mL : résultat attendu 100 mg/mL.",
      precautions: P("Tous les injectables n’utilisent pas les mêmes solvants.", "Aucune information de stabilité n’est affichée ici."), refs: [RCP]},
    {id: "dilution", cat: "pharmaco", nom: "Dilution d’un médicament",
      def: "Volume de solution mère et de diluant pour obtenir une concentration souhaitée.",
      utilite: "Préparer une solution à une concentration donnée.",
      champs: [{id: "mode", label: "Volume connu", type: "bascule", options: [["v2", "Volume final (V2)"], ["v1", "Solution mère (V1)"]], defaut: "v2"},
        N("c1", "Concentration initiale C1", "", 0.1, 100000, 100, "100"), N("c2", "Concentration finale C2 (même unité)", "", 0.1, 100000, 10, "10"),
        {...N("v2", "Volume final V2", "mL", 0.1, 100000, 50, "50"), visible: v => v.mode !== "v1"}, {...N("v1", "Volume de solution mère V1", "mL", 0.1, 100000, 5, "5"), visible: v => v.mode === "v1"}],
      verif: v => v.c2 > v.c1 ? "La concentration finale ne peut pas dépasser la concentration initiale." : null,
      calc: v => {
        const m = v.mode === "v1", v1 = m ? v.v1 : v.c2 * v.v2 / v.c1, v2 = m ? v.c1 * v.v1 / v.c2 : v.v2;
        return {principal: fx(Math.round(v1 * 100) / 100), nombre: v1, dec: 2, unite: "mL de solution mère", titre: "Dilution à réaliser", niveau: "info", lignes: [["Volume de diluant", fx(Math.round((v2 - v1) * 100) / 100) + " mL"], ["Volume final", fx(Math.round(v2 * 100) / 100) + " mL"]],
          explication: "C1 et C2 doivent être dans la même unité. Le volume de diluant est le volume final moins la solution mère.", alertes: ["Vérifier la compatibilité du diluant (RCP, référence pharmaceutique) : aucun solvant n’est proposé ici.", DV]};
      },
      formule: "C1 × V1 = C2 × V2, donc V1 = (C2 × V2) ÷ C1 ; diluant = V2 − V1.",
      exemple: "C1 = 100 mg/mL, C2 = 10 mg/mL, V2 = 50 mL : 5 mL de solution mère et 45 mL de diluant.",
      precautions: P("Tenir compte du volume final réel."), refs: [RCP]},
    {id: "debitmed", cat: "pharmaco", nom: "Débit de perfusion d’un médicament (mL/h)",
      def: "Débit nécessaire pour administrer un volume en une durée donnée.",
      utilite: "Programmer une pompe pour une perfusion intermittente.",
      champs: [N("vol", "Volume total", "mL", 0.1, 20000, 100, "100", {pas: 10}), N("duree", "Durée", "", 0.5, 4320, 2, "2", {pas: 0.5}), CH("du", "Unité de la durée", [["h", "heures"], ["min", "minutes"]], "h")],
      calc: v => {
        const h = v.du === "min" ? v.duree / 60 : v.duree, d = v.vol / h;
        return {principal: fmt(d, 1), nombre: d, dec: 1, unite: "mL/h", titre: "Débit volumique", niveau: "info", lignes: [["Durée", fmt(h, 2) + " h"], ["Équivalent", fmt(d / 60, 2) + " mL/min"]],
          explication: "Il s’agit d’un débit de solution, non d’une posologie. Respecter les vitesses maximales du RCP.", alertes: [DV]};
      },
      formule: "Débit (mL/h) = volume total (mL) ÷ durée (h).",
      exemple: "100 mL en 2 heures : résultat attendu 50 mL/h.",
      precautions: P("La durée doit être positive.", "Ne pas confondre débit de perfusion et dose par unité de temps."), refs: [RCP]},
    {id: "ugkgmin", cat: "pharmaco", nom: "Débit en microgrammes/kg/minute",
      def: "Débit de pompe pour une perfusion continue prescrite en µg/kg/min.",
      utilite: "Apprendre et vérifier le calcul d’un débit de pousse-seringue.",
      champs: [N("poso", "Posologie prescrite", "µg/kg/min", 0.01, 1000, 5, "5", {pas: 0.5}), N("poids", "Poids", "kg", 0.5, 400, 60, "60", {pas: 0.5}), N("conc", "Concentration de la solution", "", 0.1, 100000, 1000, "1000", {pas: 100}), CH("cu", "Unité de concentration", [["ug", "µg/mL"], ["mg", "mg/mL"]], "ug")],
      calc: v => {
        const c = v.conc * (v.cu === "mg" ? 1000 : 1), d = v.poso * v.poids * 60 / c;
        return {principal: fmt(d, 2), nombre: d, dec: 2, unite: "mL/h", titre: "Débit à programmer", niveau: "alerte", lignes: [["Dose par minute", fx(v.poso * v.poids) + " µg/min"], ["Concentration convertie", fx(c) + " µg/mL"]],
          explication: "Calculateur réservé à l’apprentissage et à la vérification de calculs. " + SANS_DOSE,
          alertes: ["Médicament potentiellement à haut risque : vérifier la concentration réelle de la préparation et faire contrôler le calcul par un second professionnel.", "Ne jamais utiliser ce résultat comme prescription."]};
      },
      formule: "Débit (mL/h) = posologie (µg/kg/min) × poids (kg) × 60 ÷ concentration (µg/mL). 1 mg/mL = 1 000 µg/mL.",
      exemple: "5 µg/kg/min, 60 kg, 1 000 µg/mL : résultat attendu 18 mL/h.",
      precautions: P("Vérifier systématiquement la concentration réelle."), refs: [RCP, "Institute for Safe Medication Practices (ISMP) : list of high-alert medications."]},
    {id: "mgm2", cat: "pharmaco", nom: "Dose selon la surface corporelle (mg/m²)",
      def: "Dose calculée à partir de la surface corporelle (Mosteller) et d’une posologie en mg/m².",
      utilite: "Vérifier une dose rapportée à la surface corporelle.",
      champs: [N("taille", "Taille", "cm", 40, 250, 170, "170"), N("poids", "Poids", "kg", 2, 400, 70, "70"), N("poso", "Posologie prescrite", "mg/m²", 0.1, 100000, 100, "100"), MAX("max", "Dose maximale (facultatif)", "mg")],
      calc: v => {
        const s = Math.sqrt(v.taille * v.poids / 3600), d = v.poso * s;
        return {principal: fmt(d, 0), nombre: d, dec: 0, unite: "mg", titre: "Dose calculée", niveau: "info", lignes: [["Surface corporelle (Mosteller)", fmt(s, 2) + " m²"], ["Dose avant arrondi", fmt(d, 1) + " mg"]],
          explication: "À utiliser uniquement si la posologie est exprimée en mg/m². " + SANS_DOSE, alertes: [...maxAlerte(d, v.max, "mg"), "Respecter le protocole propre au médicament.", DV]};
      },
      formule: "Surface (m²) = √[taille (cm) × poids (kg) ÷ 3600] ; dose (mg) = posologie (mg/m²) × surface (m²).",
      exemple: "170 cm, 70 kg, 100 mg/m² : surface ≈ 1,82 m², dose ≈ 182 mg.",
      precautions: P("Vérifier les limites de dose et le protocole."), refs: ["Mosteller RD. Simplified calculation of body-surface area. N Engl J Med 1987 ; 317 : 1098.", RCP]},
    {id: "unites", cat: "conversions", nom: "Conversion et vérification des unités de dose",
      def: "Convertit les unités de masse, de volume et de concentration utilisées en prescription.",
      utilite: "Éviter les confusions entre g, mg, µg, mL et mg/mL.",
      champs: [CH("conv", "Conversion", [["g>mg", "g → mg"], ["mg>ug", "mg → µg"], ["ug>mg", "µg → mg"], ["mg>g", "mg → g"], ["ml>l", "mL → L"], ["l>ml", "L → mL"], ["mgml>ugml", "mg/mL → µg/mL"], ["ugml>mgml", "µg/mL → mg/mL"], ["mgkg>mg", "mg/kg → mg (avec le poids)"]], "g>mg"),
        N("val", "Valeur à convertir", "", 0, 1000000000, 1, "1", {pas: 1}), {...N("poids", "Poids", "kg", 0.5, 400, 70, "70", {pas: 0.5}), visible: v => v.conv === "mgkg>mg"}],
      calc: v => {
        const T = {"g>mg": [1000, "g", "mg"], "mg>ug": [1000, "mg", "µg"], "ug>mg": [0.001, "µg", "mg"], "mg>g": [0.001, "mg", "g"], "ml>l": [0.001, "mL", "L"], "l>ml": [1000, "L", "mL"], "mgml>ugml": [1000, "mg/mL", "µg/mL"], "ugml>mgml": [0.001, "µg/mL", "mg/mL"], "mgkg>mg": [v.poids || 1, "mg/kg", "mg"]}[v.conv];
        const r = v.val * T[0];
        return {principal: fx(Math.round(r * 1e6) / 1e6), unite: T[2], titre: fx(v.val) + " " + T[1] + " = " + fx(Math.round(r * 1e6) / 1e6) + " " + T[2], niveau: "info", lignes: [["Unité d’origine", T[1]], ["Unité obtenue", T[2]]],
          explication: "Une conversion de masse en volume est impossible sans connaître la concentration (utiliser le calculateur de volume).", alertes: ["Vérifier l’unité avant d’administrer : une erreur d’un facteur 1 000 est dangereuse."]};
      },
      formule: "1 g = 1 000 mg ; 1 mg = 1 000 µg ; 1 L = 1 000 mL ; 1 mg/mL = 1 000 µg/mL ; dose totale (mg) = (mg/kg) × poids (kg).",
      exemple: "0,5 mg → 500 µg ; 2 mg/mL → 2 000 µg/mL ; 1 g → 1 000 mg.",
      precautions: P("Aucune conversion masse-volume sans concentration."), refs: ["Système international d’unités (SI) : préfixes du Bureau international des poids et mesures (BIPM)."]}
  ];
};
