"use strict";
// DicMed : fiche de température interactive, reproduction de la feuille du CHR de Korhogo.
// SVG sans bibliothèque. Trois couches séparées : grille (fixe), données (mode automatique), dessin (mode manuel).
window.CALC_FICHE = function (o) {
  const NS = "http://www.w3.org/2000/svg", CLE = "dicmed-fiches-v1", TRAIT = "#ffffff", FOND = "#000000";
  const NJ = 33, XL = 28, XD = 300, CW = 32, RH = 18, NT = 20, DEG = 40, SR = 26, HE = 64;
  const YDA = NT * RH, YMS = YDA + 24, YG = YMS + 18, YS = YG + 9 * DEG, YF = YS + 5 * SR, XF = XD + NJ * CW, W = XF + 14, H = YF + HE + 8;
  const yT = t => YG + (44 - t) * DEG;                                   // 44 °C en haut, 35 °C en bas ; 5 traits fins par degré
  const ECH = {t: [36, 1], p: [55, 15], r: [5, 5], u: [0.5, 0.5]};     // valeur située sur la ligne 36 °C, pas par degré
  const deg = (k, v) => 36 + (v - ECH[k][0]) / ECH[k][1], yV = (k, v) => yT(deg(k, v)), xS = (j, s) => XD + j * CW + (s + 0.5) * CW / 2;
  const s = (tag, a = {}, ...k) => { const e = document.createElementNS(NS, tag); for (const [n, v] of Object.entries(a)) if (v != null && v !== false) e.setAttribute(n, v); e.append(...k.flat().filter(x => x != null)); return e; };
  const tx = (x, y, t, a = {}) => s("text", {x, y, "font-size": 9, fill: TRAIT, "text-anchor": "middle", ...a}, t);
  const nz = x => { const t = String(x == null ? "" : x).trim().replace(",", "."); return t === "" ? null : /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : NaN; };
  const vir = x => String(x).replace(".", ",");
  const CHAMPS = [["j", "Jour n°", "1 à 33"], ["t", "Température (°C)", "38,6"], ["p", "Pouls (/min)", "92"], ["r", "Respiration (/min)", "20"], ["u", "Diurèse (L)", "1,5"], ["sys", "TA systolique (mmHg)", "120"], ["dia", "TA diastolique (mmHg)", "80"],
    ["rg", "Régime (code)", "N, Diab"], ["se", "Selles", "2"], ["vo", "Vomissements (mL)", "200"], ["dl", "Douleur (0 à 10)", "3"], ["po", "Poids (kg)", "62,5"], ["tl", "Taille (cm)", "170"]];
  const LIM = {t: [35, 44, "°C"], p: [40, 175, "/min"], r: [0, 45, "/min"], u: [0, 4.5, "L"], sys: [40, 300, "mmHg"], dia: [20, 200, "mmHg"], dl: [0, 10, ""], po: [1, 400, "kg"], tl: [30, 250, "cm"]};
  const SURV = ["", "", "", "", ""], SK = ["se", "vo", "dl", "po", "tl"];
  const PAT = [["nom", "Nom"], ["pre", "Prénoms"], ["age", "Âge"], ["sexe", "Sexe"], ["dom", "Domicile"], ["reg", "Région d’origine"], ["dia", "Diagnostic"], ["cha", "Chambre"], ["lit", "Lit"], ["srv", "Service"]];
  const auj = () => { const n = new Date(); return n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0"); };
  const nouvelle = () => ({id: Date.now().toString(36), pat: {}, debut: auj(), mes: [], dess: [], coul: {t: "#6db3ff", p: "#ff6b6b", r: "#18c8c4", u: "#18c8c4"}, maj: Date.now()});

  // ---------------------------------------------------------------- grille (couche fixe)
  function grille() {
    const fin = [], moy = [], gras = [];
    const Hh = (y, x1, x2, a) => a.push("M" + x1 + " " + y + "H" + x2), Vv = (x, y1, y2, a) => a.push("M" + x + " " + y1 + "V" + y2);
    for (let i = 0; i <= NT; i++) Hh(i * RH, XL, XF, i % NT ? moy : gras);
    for (let i = 1; i < 5; i++) Hh(YS + i * SR, XL, XF, moy);
    for (let k = 0; k <= 45; k++) Hh(YG + k * DEG / 5, XD, XF, k % 5 ? fin : gras);
    [YDA + 24, YMS, YG, YS, YF].forEach(y => Hh(y, XL, XF, gras)); [0, YDA + 24, YS, YF].forEach(y => Hh(y, 0, XL, gras));
    for (let j = 0; j <= NJ; j++) {
      const x = XD + j * CW; Vv(x, 0, YDA + 24, moy); Vv(x, YMS, YS, moy); Vv(x, YS, YF, moy);
      if (j < NJ) { Vv(x + CW / 2, YMS, YS, moy); for (const q of [1, 3]) Vv(x + q * CW / 4, YG, YS, fin); }
    }
    for (let c = 0; c < 4; c++) Vv(XD - 108 + c * 27, YMS, YS, moy);
    [0, XL, XD, XF].forEach(x => Vv(x, 0, YF, gras));
    const g = s("g", {fill: "none", stroke: TRAIT}, s("path", {d: fin.join(""), "stroke-width": 0.35}), s("path", {d: moy.join(""), "stroke-width": 0.8}), s("path", {d: gras.join(""), "stroke-width": 1.7}));
    const col = {r: XD - 94, u: XD - 67, p: XD - 40, t: XD - 13};
    g.append(tx(14, YDA / 2, "TRAITEMENT", {transform: "rotate(-90 14 " + YDA / 2 + ")", "font-weight": 700}), tx(14, (YS + YF) / 2, "SURVEILLANCE", {transform: "rotate(-90 14 " + (YS + YF) / 2 + ")", "font-weight": 700}),
      tx(XL + 5, 13, "RÉGIME", {"text-anchor": "start", "font-weight": 700}), tx(XL + 5, YDA + 16, "DATES :", {"text-anchor": "start", "font-weight": 700}), tx(XL + 5, YMS + 13, "BILANS", {"text-anchor": "start", "font-weight": 700}));
    for (const k in col) g.append(tx(col[k], YMS + 13, k.toUpperCase(), {"font-weight": 700}));
    g.append(tx(XD - 80, yT(43), "TA", {"font-weight": 700}));
    for (let d = 36; d <= 42; d++) for (const k in col) g.append(tx(col[k], yT(d) + 3, vir(ECH[k][0] + (d - 36) * ECH[k][1]), {"font-size": 8.5}));
    SURV.forEach((n, i) => g.append(tx(XL + 5, YS + i * SR + 16, n, {"text-anchor": "start", "font-size": 10})));
    for (let j = 0; j < NJ; j++) g.append(tx(xS(j, 0), YMS + 13, "M", {"font-size": 8}), tx(xS(j, 1), YMS + 13, "S", {"font-size": 8}));
    return g;
  }

  // ---------------------------------------------------------------- interface
  function ouvrir(zone, retour) {
    if (!document.getElementById("fiche-css")) document.head.append(s("style", {id: "fiche-css"}, ".fiche-vue{overflow:auto;border:1px solid #444;border-radius:12px;background:#000;max-height:70vh;flex:1;min-width:0}.fiche-plein{position:fixed;inset:0;z-index:1000;background:#000;display:flex;flex-direction:column;padding:8px;gap:6px;box-sizing:border-box;overflow:hidden}.fiche-plein .fiche-barre{margin:0;flex:none;align-items:center}.fiche-plein .fiche-zone{flex:1;min-height:0;margin:0}.fiche-plein .fiche-vue{max-height:none;height:100%}.fiche-plein .pal{max-height:100%}.fiche-plein .calc-panneau{position:absolute;top:58px;right:10px;bottom:10px;width:min(94vw,420px);overflow:auto;z-index:5;margin:0}.fiche-plein .ghost,.fiche-plein .bascule button{color:#eaf7f8;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08)}.fiche-plein .bascule button.on{background:#fff;color:#06323f}.fiche-zone{display:flex;gap:8px;align-items:flex-start;margin:10px 0}.pal{position:sticky;top:8px;display:flex;flex-direction:column;gap:5px;padding:6px;border-radius:18px;background:#06323f;box-shadow:0 6px 18px rgba(0,0,0,.35);max-height:70vh;overflow-y:auto}.pal hr{width:100%;border:0;border-top:1px solid rgba(255,255,255,.25);margin:2px 0}.pal-b{width:42px;height:42px;display:grid;place-items:center;flex:none;padding:0;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:transparent;color:#eaf7f8}.pal-b.on{background:#fff;color:#06323f}.pal input[type=color]{width:42px;height:42px;padding:2px;border:1px solid rgba(255,255,255,.25);border-radius:12px;background:transparent;flex:none}.fiche-vue svg{display:block}.fiche-bar{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.fiche-id{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:12px 0}.fiche-id input{width:100%}.fiche-liste{list-style:none;padding:0;display:grid;gap:6px}.fiche-liste li{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:10px}"));
    let DB = {}; try { DB = JSON.parse(localStorage.getItem(CLE)) || {}; } catch {}
    const tri = () => Object.keys(DB).sort((a, b) => DB[b].maj - DB[a].maj);
    let F = DB[tri()[0]] || nouvelle(), mode = "auto", outil = "nav", moment = 0, zoom = 1, hist = [], futur = [], cur = null;

    const svg = s("svg", {viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": "Feuille de température", "font-family": "Arial, sans-serif"});
    const gE = s("g"), gM = s("g", {transform: "translate(0," + HE + ")"}), gD = s("g"), gX = s("g");
    gM.append(grille(), gD, gX); svg.append(s("rect", {width: W, height: H, fill: FOND}), gE, gM);
    const vue = h("div", {class: "fiche-vue"}, svg), etat = h("p", {class: "legende"});

    function sauver() { DB[F.id] = F; try { localStorage.setItem(CLE, JSON.stringify(DB)); etat.textContent = "Enregistré sur cet appareil à " + new Date().toLocaleTimeString("fr-FR", {hour: "2-digit", minute: "2-digit"}) + "."; } catch { etat.textContent = "Enregistrement impossible sur cet appareil : exportez la fiche en PDF."; } }
    function rEntete() {
      gE.replaceChildren(tx(XL, 20, "FEUILLE DE TEMPÉRATURE" + (F.pat.srv ? "  –  SERVICE : " + F.pat.srv : ""), {"text-anchor": "start", "font-size": 16, "font-weight": 700}));
      const L = [[["nom", 0], ["pre", 330], ["dom", 660], ["dia", 990]], [["age", 0], ["sexe", 200], ["reg", 400], ["cha", 800], ["lit", 1050]]];
      L.forEach((l, i) => l.forEach(([k, dx]) => gE.append(tx(XL + dx, 40 + i * 18, PAT.find(p => p[0] === k)[1] + " : " + (F.pat[k] || ""), {"text-anchor": "start", "font-size": 11}))));
      gE.append(s("line", {x1: XL, x2: XF, y1: HE - 4, y2: HE - 4, stroke: TRAIT, "stroke-width": 1}));
    }
    const sym = (k, x, y, c) => k === "t" ? s("path", {d: "M" + (x - 3) + " " + (y - 3) + "L" + (x + 3) + " " + (y + 3) + "M" + (x - 3) + " " + (y + 3) + "L" + (x + 3) + " " + (y - 3), stroke: c, "stroke-width": 1.7, fill: "none"})
      : k === "p" ? s("circle", {cx: x, cy: y, r: 2.8, fill: c}) : k === "r" ? s("polygon", {points: [[x, y - 3.5], [x + 3.5, y], [x, y + 3.5], [x - 3.5, y]].join(" "), fill: c}) : s("line", {x1: x, x2: x, y1: YS, y2: y, stroke: c, "stroke-width": 5, "stroke-dasharray": "2 2", opacity: 0.85});
    function rDonnees() {
      gD.replaceChildren();
      const ms = [...F.mes].sort((a, b) => a.j - b.j || a.s - b.s), C = F.coul, jour = {};
      const d0 = new Date(F.debut + "T00:00:00");
      for (let j = 0; j < NJ; j++) { const d = new Date(d0); d.setDate(d.getDate() + j); gD.append(tx(XD + j * CW + CW / 2, YDA + 16, isNaN(d) ? "" : String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0"), {"font-size": 8.5})); }
      for (const k of ["t", "p", "r", "u"]) {
        const P = ms.filter(m => m[k] != null && deg(k, m[k]) >= 35 && deg(k, m[k]) <= 44).map(m => [xS(m.j, m.s), yV(k, m[k])]);
        if (k !== "u" && P.length > 1) gD.append(s("polyline", {points: P.map(p => p.join(",")).join(" "), fill: "none", stroke: C[k], "stroke-width": 1.4, "stroke-dasharray": k === "p" ? "6 3" : k === "r" ? "2 2" : null}));
        P.forEach(([x, y]) => gD.append(sym(k, x, y, C[k])));
      }
      ms.forEach(m => {
        if (m.sys != null) gD.append(tx(xS(m.j, m.s) + 3, yT(44) + 76, m.sys + "/" + m.dia, {transform: "rotate(-90 " + (xS(m.j, m.s) + 3) + " " + (yT(44) + 76) + ")", "text-anchor": "start", "font-size": 8.5, fill: C.t}));
        jour[m.j] = Object.assign(jour[m.j] || {}, Object.fromEntries(["rg", ...SK].filter(k => m[k] != null).map(k => [k, m[k]])));
      });
      for (const j in jour) {
        const x = XD + j * CW + CW / 2;
        if (jour[j].rg != null) gD.append(tx(x, 13, jour[j].rg, {fill: C.t}));
        SK.forEach((k, i) => { if (jour[j][k] != null) gD.append(tx(x, YS + i * SR + 16, vir(jour[j][k]), {fill: C.t})); });
      }
    }
    const dess = (e, i) => {
      const dash = e.st === "d" ? "6 4" : e.st === "h" ? "1.5 2.5" : null, w = e.st === "h" ? Math.max(5, e.w * 3) : e.w;
      const A = {stroke: e.c, "stroke-width": w, "stroke-dasharray": dash, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round"};
      let v;
      if (e.k === "pt") v = s("circle", {cx: e.x, cy: e.y, r: e.w * 1.2 + 1.5, fill: e.c});
      else if (e.k === "cx") { const z = e.w * 1.5 + 2; v = s("path", {...A, "stroke-dasharray": null, d: "M" + (e.x - z) + " " + (e.y - z) + "L" + (e.x + z) + " " + (e.y + z) + "M" + (e.x - z) + " " + (e.y + z) + "L" + (e.x + z) + " " + (e.y - z)}); }
      else if (e.k === "li") v = s("line", {...A, x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2});
      else if (e.k === "rc") v = s("rect", {...A, x: Math.min(e.x1, e.x2), y: Math.min(e.y1, e.y2), width: Math.abs(e.x2 - e.x1), height: Math.abs(e.y2 - e.y1)});
      else if (e.k === "lb") v = s("polyline", {...A, points: e.pts.map(p => p.join(",")).join(" ")});
      else v = s("text", {x: e.x, y: e.y, fill: e.c, "font-size": 8 + e.w * 1.5}, e.t);
      const g = s("g", {"data-i": i, style: "cursor:pointer"}, v);
      if (!["pt", "tx"].includes(e.k)) { const hit = v.cloneNode(); hit.setAttribute("stroke", "#000"); hit.setAttribute("stroke-opacity", "0"); hit.setAttribute("stroke-width", 14); hit.removeAttribute("stroke-dasharray"); hit.setAttribute("style", "pointer-events:stroke"); g.append(hit); }
      return g;
    };
    const rDess = () => gX.replaceChildren(...F.dess.map(dess));
    const maj = () => { rDess(); rDonnees(); rEntete(); rListe(); F.maj = Date.now(); sauver(); };
    const tout = () => { rDess(); rDonnees(); rEntete(); rListe(); };

    // ---- tracé manuel (souris et doigt)
    const pt = ev => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; const q = p.matrixTransform(gM.getScreenCTM().inverse()); return [Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10]; };
    const empiler = () => { hist.push(JSON.stringify(F.dess)); futur.length = 0; };
    const mv = (e, dx, dy) => { if (e.pts) e.pts = e.pts.map(p => [p[0] + dx, p[1] + dy]); ["x", "x1", "x2"].forEach(k => { if (k in e) e[k] += dx; }); ["y", "y1", "y2"].forEach(k => { if (k in e) e[k] += dy; }); };
    svg.addEventListener("pointerdown", ev => {
      if (mode !== "manuel" || outil === "nav") return;
      ev.preventDefault();
      const [x, y] = pt(ev), c = ev.target.closest && ev.target.closest("[data-i]"), i = c ? +c.dataset.i : -1;
      if (outil === "gomme") { if (i >= 0) { empiler(); F.dess.splice(i, 1); maj(); } return; }
      if (outil === "main") { if (i >= 0) { empiler(); cur = {i, x, y}; svg.setPointerCapture(ev.pointerId); } return; }
      const base = {c: coul.value, w: epv, st: stv};
      if (outil === "pt" || outil === "cx") { empiler(); F.dess.push({...base, k: outil, x, y}); maj(); return; }
      if (outil === "tx") { const t = prompt("Texte à écrire :"); if (t && t.trim()) { empiler(); F.dess.push({...base, k: "tx", x, y, t: t.trim().slice(0, 60)}); maj(); } return; }
      empiler(); svg.setPointerCapture(ev.pointerId);
      F.dess.push(outil === "lb" ? {...base, k: "lb", pts: [[x, y]]} : {...base, k: outil, x1: x, y1: y, x2: x, y2: y});
      cur = {i: F.dess.length - 1, nouveau: true}; rDess();
    });
    svg.addEventListener("pointermove", ev => {
      if (!cur) return; const [x, y] = pt(ev), e = F.dess[cur.i];
      if (!cur.nouveau) { mv(e, x - cur.x, y - cur.y); cur.x = x; cur.y = y; } else if (e.k === "lb") e.pts.push([x, y]); else { e.x2 = x; e.y2 = y; }
      rDess();
    });
    const fin = () => { if (!cur) return; const e = F.dess[cur.i]; if (cur.nouveau && (e.k === "lb" ? e.pts.length < 2 : e.x1 === e.x2 && e.y1 === e.y2)) { F.dess.pop(); hist.pop(); } cur = null; maj(); };
    svg.addEventListener("pointerup", fin); svg.addEventListener("pointercancel", fin);
    const style = () => { svg.style.width = zoom * 100 + "%"; svg.style.touchAction = mode === "manuel" && outil !== "nav" ? "none" : "auto"; };

    // ---- champs d’identité, couleurs, outils
    const pats = {};
    const idBloc = h("div", {class: "fiche-id"}, PAT.map(([k, lib]) => { const i = h("input", {type: "text", placeholder: lib, "aria-label": lib, maxlength: 40, oninput: () => { F.pat[k] = i.value; rEntete(); F.maj = Date.now(); sauver(); }}); pats[k] = i; return i; }));
    const debut = h("input", {type: "date", "aria-label": "Date du jour 1", onchange: () => { if (debut.value) { F.debut = debut.value; maj(); } }});
    const cols = {}, coulBloc = ["t", "p", "r", "u"].map(k => { const i = h("input", {type: "color", "aria-label": "Couleur " + k.toUpperCase(), oninput: () => { F.coul[k] = i.value; maj(); }}); cols[k] = i; return h("label", {}, k.toUpperCase() + " ", i); });
    const choix = h("select", {"aria-label": "Fiche enregistrée", onchange: () => charger(choix.value)});
    const rChoix = () => choix.replaceChildren(...tri().map(id => h("option", {value: id, selected: id === F.id}, ((DB[id].pat.nom || "") + " " + (DB[id].pat.pre || "")).trim() || "Fiche sans nom (" + new Date(DB[id].maj).toLocaleDateString("fr-FR") + ")")));
    function charger(id) { F = DB[id]; if (F.coul.t === "#16328a") F.coul = nouvelle().coul; hist = []; futur = []; PAT.forEach(([k]) => { pats[k].value = F.pat[k] || ""; }); debut.value = F.debut; for (const k in cols) cols[k].value = F.coul[k]; tout(); rChoix(); }
    const nouv = () => { F = nouvelle(); DB[F.id] = F; hist = []; futur = []; charger(F.id); sauver(); rChoix(); };
    const suppr = () => { if (!confirm("Supprimer définitivement cette fiche de cet appareil ?")) return; delete DB[F.id]; try { localStorage.setItem(CLE, JSON.stringify(DB)); } catch {} const r = tri()[0]; if (r) charger(r); else nouv(); };

    // ---- mode automatique : saisie des mesures
    const ins = {}, form = h("form", {class: "calc-form", novalidate: true, autocomplete: "off"}), err = h("p", {class: "erreur", role: "alert"});
    CHAMPS.forEach(([k, lib, aide]) => { ins[k] = h("input", {id: "fi-" + k, type: "text", inputmode: "decimal", placeholder: "Ex. : " + aide}); if (["rg", "se", "vo"].includes(k)) ins[k].inputMode = "text"; form.append(h("div", {class: "champ"}, h("label", {for: "fi-" + k}, lib), ins[k])); });
    const bM = h("button", {type: "button", class: "on", onclick: () => { moment = 0; bm(); }}, "Matin (M)"), bS = h("button", {type: "button", onclick: () => { moment = 1; bm(); }}, "Soir (S)");
    const bm = () => { bM.classList.toggle("on", moment === 0); bS.classList.toggle("on", moment === 1); };
    form.prepend(h("div", {class: "champ large"}, h("div", {class: "bascule", role: "group", "aria-label": "Moment"}, bM, bS)));
    form.append(err, h("div", {class: "calc-actions"}, h("button", {type: "submit", class: "btn"}, "Ajouter ou remplacer la mesure")));
    const liste = h("ul", {class: "fiche-liste"});
    function rListe() {
      const ms = [...F.mes].sort((a, b) => a.j - b.j || a.s - b.s);
      liste.replaceChildren(...(ms.length ? ms : [null]).map(m => !m ? h("li", {}, "Aucune mesure saisie.") : h("li", {}, h("span", {}, "J" + (m.j + 1) + " " + (m.s ? "S" : "M") + " · " + CHAMPS.slice(1).filter(([k]) => m[k] != null).map(([k]) => k.toUpperCase() + " " + (k === "sys" ? m.sys + "/" + m.dia : vir(m[k]))).filter((x, i, a) => !x.startsWith("DIA")).join(" · ")),
        h("span", {}, h("button", {type: "button", class: "ghost", onclick: () => { CHAMPS.forEach(([k]) => { ins[k].value = k === "j" ? m.j + 1 : m[k] == null ? "" : vir(m[k]); }); moment = m.s; bm(); form.scrollIntoView({block: "start"}); }}, "Modifier"),
          h("button", {type: "button", class: "ghost", onclick: () => { F.mes = F.mes.filter(x => x !== m); maj(); }}, "Supprimer")))));
    }
    form.addEventListener("submit", ev => {
      ev.preventDefault(); err.textContent = ""; const m = {s: moment}, j = nz(ins.j.value);
      if (!(Number.isInteger(j) && j >= 1 && j <= NJ)) { err.textContent = "Le jour doit être un nombre entier de 1 à " + NJ + "."; return; }
      m.j = j - 1;
      for (const [k, lib] of CHAMPS.slice(1)) {
        const brut = ins[k].value.trim(); if (brut === "") continue;
        if (["rg", "se", "vo"].includes(k)) { if (brut.length > 6) { err.textContent = lib + " : 6 caractères au maximum."; return; } m[k] = brut; continue; }
        const n = nz(brut), [a, b, u] = LIM[k];
        if (isNaN(n) || n < a || n > b) { err.textContent = lib.split(" (")[0] + " : saisissez un nombre entre " + vir(a) + " et " + vir(b) + " " + u + " (limites de la fiche)."; return; }
        m[k] = n;
      }
      if ((m.sys == null) !== (m.dia == null)) { err.textContent = "Saisissez la tension systolique ET diastolique."; return; }
      if (m.sys != null && m.sys <= m.dia) { err.textContent = "La pression systolique doit être supérieure à la diastolique."; return; }
      if (Object.keys(m).length <= 2) { err.textContent = "Saisissez au moins une mesure."; return; }
      F.mes = F.mes.filter(x => !(x.j === m.j && x.s === m.s)); F.mes.push(m); maj();
      CHAMPS.slice(1).forEach(([k]) => { ins[k].value = ""; });
    });
    const panneauAuto = h("div", {class: "calc-panneau"}, h("h3", {class: "panneau-titre"}, "Saisie des mesures"), form);

    // ---- mode manuel : palette d’outils (symboles) à côté de la fiche
    const IC = {nav: "M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4", main: "M5 3l14 8-6 2-2 6z", pt: "M12 7a5 5 0 100 10 5 5 0 000-10z", cx: "M6 6l12 12M18 6L6 18", li: "M5 19L19 5", rc: "M5 6h14v12H5z", lb: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3", tx: "M5 5h14M12 5v14M9 19h6", gomme: "M4 16l9-9 6 6-5 5H8zM9 20h11",
      undo: "M9 7L4 12l5 5M4 12h10a6 6 0 010 8", redo: "M15 7l5 5-5 5M20 12H10a6 6 0 000 8", trash: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13", c: "M3 12h18", d: "M3 12h4M10 12h4M17 12h4", h: "M3 8v8M7 8v8M11 8v8M15 8v8M19 8v8"};
    const ico = (k, sw = 2) => s("svg", {viewBox: "0 0 24 24", width: 22, height: 22, fill: k === "pt" ? "currentColor" : "none", stroke: "currentColor", "stroke-width": sw, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true"}, s("path", {d: IC[k]}));
    const bp = (k, lib, f, sw) => h("button", {type: "button", class: "pal-b", title: lib, "aria-label": lib, "data-k": k, onclick: f}, ico(k, sw));
    let epv = 2, stv = "c";
    const grp = (lst, get, set) => lst.map(([k, lib, sw]) => { const b = bp(k, lib, () => { set(k); gr.forEach(x => x.b.classList.toggle("on", x.get() === x.k)); }, sw); gr.push({b, k, get}); return b; });
    const gr = [];
    const bo = grp([["nav", "Naviguer / défiler"], ["main", "Déplacer un tracé"], ["pt", "Point"], ["cx", "Croix"], ["li", "Ligne"], ["rc", "Rectangle"], ["lb", "Crayon"], ["tx", "Texte"], ["gomme", "Gomme"]], () => outil, k => { outil = k; style(); });
    const coul = h("input", {type: "color", value: "#6db3ff", title: "Couleur du tracé", "aria-label": "Couleur du tracé"});
    const bw = grp([["w1", "Trait fin", 1], ["w2", "Trait moyen", 2.5], ["w3", "Trait épais", 4.5]].map(([k, l, sw]) => [k, l, sw]), () => "w" + ({1: 1, 2: 2, 4: 3})[epv], k => { epv = {w1: 1, w2: 2, w3: 4}[k]; });
    const bs = grp([["c", "Trait continu"], ["d", "Trait discontinu"], ["h", "Bâtonnet hachuré"]], () => stv, k => { stv = k; });
    // les boutons d’épaisseur utilisent l’icône « trait continu » avec une épaisseur différente
    bw.forEach(b => { b.replaceChildren(ico("c", {w1: 1, w2: 2.5, w3: 4.5}[b.dataset.k])); });
    const annuler = () => { if (hist.length) { futur.push(JSON.stringify(F.dess)); F.dess = JSON.parse(hist.pop()); maj(); } }, refaire = () => { if (futur.length) { hist.push(JSON.stringify(F.dess)); F.dess = JSON.parse(futur.pop()); maj(); } };
    const pal = h("div", {class: "pal", role: "toolbar", "aria-label": "Outils de tracé", hidden: true}, bo, h("hr"), coul, bw, bs, h("hr"), bp("undo", "Annuler", annuler), bp("redo", "Rétablir", refaire),
      bp("trash", "Tout effacer", () => { if (F.dess.length && confirm("Effacer tous les tracés manuels ?")) { empiler(); F.dess = []; maj(); } }));
    gr.forEach(x => x.b.classList.toggle("on", x.get() === x.k));
    const bA = h("button", {type: "button", class: "on", onclick: () => bascule("auto")}, "Automatique"), bMa = h("button", {type: "button", onclick: () => bascule("manuel")}, "Manuel");
    function bascule(m) { mode = m; bA.classList.toggle("on", m === "auto"); bMa.classList.toggle("on", m === "manuel"); pal.hidden = m !== "manuel"; majPanneau(); style(); }
    function imprimer() {
      const f = h("iframe", {style: "position:fixed;right:0;bottom:0;width:0;height:0;border:0"}); document.body.append(f);
      const d = f.contentDocument; d.open(); d.write("<!doctype html><meta charset=utf-8><title>Fiche de température</title><style>@page{size:A4 landscape;margin:8mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}svg{width:100%!important;height:auto}</style>" + new XMLSerializer().serializeToString(svg).split(TRAIT).join("#2a4fa8").split(FOND).join("#ffffff").split("#6db3ff").join("#16328a").split("#ff6b6b").join("#d62828").split("#18c8c4").join("#1b7f3b")); d.close();
      f.contentWindow.onafterprint = () => f.remove(); setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); }, 300); setTimeout(() => f.remove(), 120000);
    }
    let plein = false, tiroir = false;
    const zmin = () => plein ? 0.2 : 1, majPanneau = () => { panneauAuto.hidden = mode !== "auto" || (plein && !tiroir); bSaisie.hidden = !plein || mode !== "auto"; };
    const ajuster = () => { zoom = 1; if (plein && vue.clientWidth) zoom = Math.max(0.2, Math.min(1, +((vue.clientHeight - 4) * W / (H * vue.clientWidth)).toFixed(2))); style(); };
    const bz = (lib, d) => h("button", {type: "button", class: "ghost", "aria-label": lib, onclick: () => { zoom = Math.min(4, Math.max(zmin(), +(zoom + d * (plein ? 0.5 : 1)).toFixed(2))); style(); }}, lib.slice(-1));
    const bPlein = h("button", {type: "button", class: "ghost", onclick: () => basculerPlein()}, "Plein écran");
    const bSaisie = h("button", {type: "button", class: "ghost", hidden: true, onclick: () => { tiroir = !tiroir; majPanneau(); }}, "Saisie");
    function sortir() { plein = false; espace.classList.remove("fiche-plein"); document.body.style.overflow = ""; bPlein.textContent = "Plein écran"; try { screen.orientation.unlock(); } catch {} majPanneau(); ajuster(); }
    function basculerPlein() {
      if (plein) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); sortir(); return; }
      plein = true; tiroir = false; espace.classList.add("fiche-plein"); document.body.style.overflow = "hidden"; bPlein.textContent = "Quitter le plein écran";
      const rf = espace.requestFullscreen || espace.webkitRequestFullscreen;
      if (rf) try { Promise.resolve(rf.call(espace)).then(() => { try { screen.orientation.lock("landscape").catch(() => {}); } catch {} }).catch(() => {}); } catch {}
      majPanneau(); setTimeout(ajuster, 60);
    }
    document.addEventListener("fullscreenchange", () => { if (espace.isConnected && plein && !document.fullscreenElement) sortir(); else if (plein) setTimeout(ajuster, 120); });
    document.addEventListener("keydown", ev => { if (ev.key === "Escape" && plein && espace.isConnected) sortir(); });
    window.addEventListener("resize", () => { if (plein && espace.isConnected) ajuster(); });
    const barre = h("div", {class: "fiche-bar fiche-barre"}, h("div", {class: "bascule", role: "group", "aria-label": "Mode"}, bA, bMa), bSaisie, bz("Zoom −", -0.5), bz("Zoom +", 0.5),
      h("button", {type: "button", class: "ghost", onclick: ajuster}, "Ajuster"), h("button", {type: "button", class: "ghost", onclick: imprimer}, "Imprimer / PDF"), bPlein);
    const espace = h("div", {class: "fiche-espace"}, barre, panneauAuto, h("div", {class: "fiche-zone"}, pal, vue));
    zone.replaceChildren(h("button", {type: "button", class: "ghost retour-calc", onclick: retour}, "← Tous les calculateurs"),
      h("article", {class: "calc-detail", style: "max-width:none"}, h("h2", {}, "Fiche de température"), h("p", {class: "calc-def"}, "Reproduction numérique de la feuille de température du CHR de Korhogo : 33 jours, matin et soir, avec température, pouls, respiration, urines et tension."),
        h("p", {class: "calc-securite"}, o.AVERT + " Les fiches sont enregistrées uniquement sur cet appareil, jamais envoyées : ne saisissez que les informations nécessaires à l’apprentissage."),
        h("div", {class: "fiche-bar"}, choix, h("button", {type: "button", class: "ghost", onclick: nouv}, "Nouvelle fiche"), h("button", {type: "button", class: "ghost", onclick: suppr}, "Supprimer la fiche")),
        idBloc, h("div", {class: "fiche-bar"}, h("label", {}, "Date du jour 1 ", debut), h("span", {}, "Couleurs : "), coulBloc),
        espace, etat, h("h3", {}, "Mesures saisies"), liste,
        h("section", {class: "calc-info"}, h("h3", {}, "Conventions"), h("ul", {}, h("li", {}, "Température : croix reliées par un trait continu. Pouls : ronds reliés par un trait pointillé. Respiration : losanges. Urines : barre hachurée (litres)."),
          h("li", {}, "Échelles de la fiche : T 35 à 44 °C (0,2 °C par petit trait), P 55 à 145 (15 par degré), R 5 à 35, U 0,5 à 3,5 L. La tension s’écrit dans la bande au-dessus de 42 °C."),
          h("li", {}, "En noir et blanc, les courbes restent distinguables par leurs symboles et leurs styles de trait. Pour un PDF, choisissez « Enregistrer au format PDF » dans la fenêtre d’impression.")))));
    charger(F.id); style(); bascule("auto"); sauver();
  }
  return [{id: "fiche-temperature", cat: "suivi", nom: "Fiche de température", def: "Feuille de température hospitalière numérique : courbes automatiques ou tracé manuel, impression et PDF.", ouvrir}];
};
