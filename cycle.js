"use strict";
// DicMed : module « Suivi du cycle menstruel ». Rubrique à part (#cycle). Données stockées UNIQUEMENT sur l’appareil (clé dicmed_cycle_v1).
// Utilise h() et $ de app.js. Les calculs (calculer) sont isolés de l’affichage pour pouvoir être testés.
(function () {
  const CLE = "dicmed_cycle_v1", J = 864e5, LUTEALE = 14;
  const p2 = n => String(n).padStart(2, "0"), D = s => new Date(s + "T00:00:00Z"), iso = d => d.toISOString().slice(0, 10);
  const add = (s, n) => iso(new Date(D(s).getTime() + n * J)), diff = (a, b) => Math.round((D(a) - D(b)) / J);
  const aujourdhui = () => { const n = new Date(); return n.getFullYear() + "-" + p2(n.getMonth() + 1) + "-" + p2(n.getDate()); };
  const fr = (s, o) => new Date(s + "T12:00:00").toLocaleDateString("fr-FR", o || {day: "numeric", month: "short", year: "numeric"});
  const fx = x => new Intl.NumberFormat("fr-FR", {maximumFractionDigits: 1}).format(x);
  const vide = () => ({v: 1, regles: [], jours: {}, vus: {}, reg: {cycleHab: null, reglesHab: null, notif: {actif: false, heure: "09:00", regles: {on: true, j: 2}, fertile: {on: true, j: 1}, ovul: {on: true, j: 1}, journal: {on: false}, fin: {on: false}}}});

  // ------------------------------------------------------------ calculs (sans DOM)
  function calculer(S, today) {
    const R = [...S.regles].sort((a, b) => a.debut < b.debut ? -1 : 1), cycles = [];
    for (let i = 0; i < R.length - 1; i++) cycles.push({debut: R[i].debut, L: diff(R[i + 1].debut, R[i].debut), id: R[i].id});
    const Ls = cycles.filter(c => c.L >= 15 && c.L <= 90).slice(-6).map(c => c.L);            // 6 derniers cycles plausibles
    const moy = Ls.length ? Ls.reduce((a, b) => a + b) / Ls.length : null, mn = Ls.length ? Math.min(...Ls) : null, mx = Ls.length ? Math.max(...Ls) : null;
    const du = R.filter(r => r.fin).map(r => diff(r.fin, r.debut) + 1), moyR = du.length ? du.reduce((a, b) => a + b) / du.length : null;
    const irr = Ls.length >= 2 && mx - mn > 7, hist = Ls.length >= 2, ref = hist ? moy : S.reg.cycleHab, dernier = R.length ? R[R.length - 1] : null;
    const C = {R, cycles, Ls, moy, mn, mx, moyR, irr, ref, source: hist ? "historique" : S.reg.cycleHab ? "saisie" : null, dureeR: Math.round(moyR || S.reg.reglesHab || 5), dernier, ecart: Ls.length ? mx - mn : null};
    if (dernier) C.jour = diff(today, dernier.debut) + 1;
    if (dernier && ref) {
      const L = Math.round(ref), nx = add(dernier.debut, L);
      C.next = {debut: nx, min: irr ? add(dernier.debut, mn) : nx, max: irr ? add(dernier.debut, mx) : nx};
      C.ov = {min: add(C.next.min, -LUTEALE), max: add(C.next.max, -LUTEALE)};
      C.fert = {debut: add(C.ov.min, -5), fin: add(C.ov.max, 1)};
      C.retard = diff(today, C.next.max);
      C.futurs = []; for (let k = 1; k <= (irr ? 1 : 2); k++) C.futurs.push(add(dernier.debut, L * k));
      // ovulation et fertilité À VENIR : si celles de ce cycle sont passées, on prend celles du cycle suivant (cycle régulier seulement)
      if (C.ov.max >= today) C.ovA = {ov: C.ov, fert: C.fert};
      else if (!irr) { const o = add(C.futurs[1], -LUTEALE); C.ovA = {ov: {min: o, max: o}, fert: {debut: add(o, -5), fin: add(o, 1)}}; }
    }
    return C;
  }
  function jours(a, b) { const o = []; for (let d = a; d <= b; d = add(d, 1)) o.push(d); return o; }
  function ensembles(C, today) {
    const rec = new Set(), pr = new Set(), fe = new Set(), ov = new Set();
    C.R.forEach(r => jours(r.debut, r.fin || (diff(today, r.debut) < 10 ? today : r.debut)).forEach(d => rec.add(d)));
    if (C.next) C.futurs.forEach((st, k) => {
      const a = k === 0 && C.irr ? C.next.min : st, b = add(k === 0 && C.irr ? C.next.max : st, C.dureeR - 1);
      jours(a, b).forEach(d => d >= today && pr.add(d));
      const o1 = add(a, -LUTEALE), o2 = add(k === 0 && C.irr ? C.next.max : st, -LUTEALE);
      jours(o1, o2).forEach(d => ov.add(d)); jours(add(o1, -5), add(o2, 1)).forEach(d => fe.add(d));
    });
    return {rec, pr, fe, ov};
  }
  // Rappels à programmer sur le téléphone : instants en minutes depuis 1970, heure locale choisie, jusqu'à ~6 cycles (1 seul si cycles irréguliers).
  function rappelsFuturs(S, nowMs) {
    const n = S.reg.notif, t = new Date(nowMs), auj = t.getFullYear() + "-" + p2(t.getMonth() + 1) + "-" + p2(t.getDate()), C = calculer(S, auj), [hh, mm] = (n.heure || "09:00").split(":").map(Number), out = new Set();
    const ajout = (jour, av) => { const [y, m, d] = add(jour, -(av || 0)).split("-").map(Number), ts = new Date(y, m - 1, d, hh, mm).getTime(); if (ts > nowMs && ts < nowMs + 400 * J) out.add(Math.floor(ts / 60000)); };
    if (C.next && C.ref) {
      const L = Math.round(C.ref);
      for (let k = 1; k <= (C.irr ? 1 : 6); k++) {
        const a = k === 1 && C.irr ? C.next.min : add(C.dernier.debut, L * k), ov = add(a, -LUTEALE);
        if (n.regles.on) ajout(a, n.regles.j);
        if (n.fertile.on) ajout(add(ov, -5), n.fertile.j);
        if (n.ovul.on) ajout(ov, n.ovul.j);
        if (n.fin.on) ajout(add(a, C.dureeR), 0);
      }
    }
    if (n.fin.on && C.dernier && !C.dernier.fin) ajout(add(C.dernier.debut, C.dureeR), 0);
    if (n.journal.on) for (let i = 0; i < 60; i++) ajout(add(auj, i), 0);
    return [...out].sort((a, b) => a - b).slice(0, 300);
  }
  const API = {calculer, ensembles, add, diff, rappelsFuturs};
  if (typeof window !== "undefined") window.CycleCalc = API;
  if (typeof document === "undefined" || typeof h === "undefined") return;

  // ------------------------------------------------------------ stockage
  const charger = () => { try { const s = JSON.parse(localStorage.getItem(CLE)); if (s && s.v === 1) return {...vide(), ...s, reg: {...vide().reg, ...s.reg, notif: {...vide().reg.notif, ...(s.reg || {}).notif}}}; } catch {} return vide(); };
  let S = charger(), erreurStockage = false;
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); erreurStockage = false; } catch { erreurStockage = true; } };
  const IC = {home: "M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z", journal: "M4 4h13l3 3v13H4zM8 9h8M8 13h8M8 17h5", stats: "M5 21V10M12 21V4M19 21v-7", gear: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
    cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", drop: "M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z", bell: "M6 9a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 004 0", shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM12 9v6M9 12h6", l: "M15 6l-6 6 6 6", r: "M9 6l6 6-6 6", cycle: "M20 12a8 8 0 01-14 5M4 12a8 8 0 0114-5M18 3v4h-4M6 21v-4h4"};
  const ic = (k, n = 20) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", n); s.setAttribute("height", n); s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "1.9"); s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", IC[k]); s.append(p); return s; };

  // ------------------------------------------------------------ état d’affichage
  let ecran = "accueil", mois = aujourdhui().slice(0, 7), sel = aujourdhui(), jdate = aujourdhui(), edit = null, retourEcr = "calendrier", bandeau = [], msg = "";
  const aller = (e, m) => { ecran = e; msg = ""; if (m) sel = m; render(); window.scrollTo(0, 0); };
  const SYM = [["Menstruations", [["sl", "Saignements légers"], ["sm", "Saignements modérés"], ["sa", "Saignements abondants"], ["ca", "Présence de caillots"]]],
    ["Douleurs", [["da", "Douleurs abdominales"], ["cr", "Crampes menstruelles"], ["dl", "Douleurs lombaires"], ["mt", "Maux de tête"], ["dm", "Douleurs mammaires"]]],
    ["Humeur et état général", [["bh", "Bonne humeur"], ["ir", "Irritabilité"], ["tr", "Tristesse"], ["an", "Anxiété"], ["fa", "Fatigue"], ["so", "Somnolence"], ["sd", "Difficultés de sommeil"]]],
    ["Autres observations", [["ba", "Ballonnements"], ["na", "Nausées"], ["pv", "Pertes vaginales"], ["ap", "Changements d’appétit"]]], ["Facultatif et privé", [["rs", "Rapport sexuel"]]]];
  const INT = {l: "Légère", m: "Modérée", a: "Abondante"};
  const dans = n => n === 0 ? "aujourd’hui" : n === 1 ? "demain" : n > 0 ? "dans " + n + " jours" : "il y a " + (-n) + " jours";

  // ------------------------------------------------------------ écrans
  const carte = (...k) => h("div", {class: "cy-carte"}, ...k), ligne = (a, b) => h("div", {class: "cy-ligne"}, h("span", {}, a), h("strong", {}, b));
  const tuile = (ico, t, s, e) => h("button", {type: "button", class: "cy-tuile", onclick: () => aller(e)}, ic(ico, 26), h("strong", {}, t), h("span", {}, s));
  const plage = (a, b) => a === b ? fr(a) : fr(a, {day: "numeric", month: "short"}) + " – " + fr(b);
  const indispo = () => carte(h("p", {class: "cy-indispo"}, "Les prévisions ne sont pas encore disponibles. Enregistrez au moins deux cycles complets (trois débuts de règles), ou indiquez votre durée habituelle dans Paramètres."));

  function accueil(C) {
    const t = aujourdhui(), r = 52, circ = 2 * Math.PI * r, prog = C.jour && C.ref ? Math.min(1, C.jour / C.ref) : 0;
    const anneau = (() => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 120 120"); s.setAttribute("class", "cy-anneau");
      [["#cfe4fb", 0], ["var(--cb)", circ * (1 - prog)]].forEach(([c, off]) => { const e = document.createElementNS("http://www.w3.org/2000/svg", "circle"); e.setAttribute("cx", 60); e.setAttribute("cy", 60); e.setAttribute("r", r); e.setAttribute("fill", "none"); e.setAttribute("stroke", c); e.setAttribute("stroke-width", 9); e.setAttribute("stroke-linecap", "round"); e.setAttribute("stroke-dasharray", circ); e.setAttribute("stroke-dashoffset", off); e.setAttribute("transform", "rotate(-90 60 60)"); s.append(e); }); return s; })();
    return h("div", {}, h("h2", {class: "cy-titre"}, "Bonjour !"), h("p", {class: "cy-sous"}, fr(t, {weekday: "long", day: "numeric", month: "long", year: "numeric"})),
      ...bandeau.map(b => h("div", {class: "cy-bandeau", role: "status"}, ic("bell", 18), b)),
      h("div", {class: "cy-haut"}, h("div", {class: "cy-ring"}, anneau, h("div", {class: "cy-ring-t"}, ic("drop", 22), h("small", {}, "Jour du cycle"), h("b", {}, C.jour || "–"), h("small", {}, C.ref ? "sur " + fx(C.ref) + " jours" : "à renseigner"))),
        h("div", {class: "cy-cote"}, C.next ? [carte(h("small", {}, "Prochaines règles"), h("b", {}, plage(C.next.min, C.next.max)), h("small", {}, C.retard > 0 ? "attendues depuis " + C.retard + " j" : dans(diff(C.next.min, t)))),
          carte(h("small", {}, "Ovulation estimée"), h("b", {}, C.ovA ? plage(C.ovA.ov.min, C.ovA.ov.max) : "Déjà passée"), h("small", {}, C.ovA ? "estimation incertaine" : "pour ce cycle"))] : carte(h("small", {}, "Prévisions"), h("b", {}, "Pas encore disponibles")))),
      C.ovA ? h("button", {type: "button", class: "cy-bande", onclick: () => aller("calendrier")}, ic("shield", 26), h("span", {}, h("strong", {}, "Période fertile estimée"), h("small", {}, plage(C.ovA.fert.debut, C.ovA.fert.fin))), ic("r", 18)) : C.next ? null : indispo(),
      h("div", {class: "cy-grille2"}, tuile("cal", "Calendrier", "Consulter mon calendrier", "calendrier"), tuile("cycle", "Mon cycle", "Voir mes calculs et prévisions", "details"), tuile("journal", "Journal", "Mes symptômes et notes", "journal"), tuile("stats", "Statistiques", "Mon historique et graphiques", "stats")),
      h("button", {type: "button", class: "cy-bouton", onclick: () => { edit = {debut: t, fin: "", int: "m", note: ""}; retourEcr = "accueil"; aller("regles"); }}, "Enregistrer mes règles"));
  }

  function calendrier(C) {
    const t = aujourdhui(), [y, m] = mois.split("-").map(Number), off = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, dim = new Date(Date.UTC(y, m, 0)).getUTCDate(), n = Math.ceil((off + dim) / 7) * 7;
    const E = ensembles(C, t), cases = [];
    for (let i = 0; i < n; i++) {
      const d = add(mois + "-01", i - off), autre = d.slice(0, 7) !== mois, cl = ["cy-j", autre && "x", E.rec.has(d) ? "r" : E.pr.has(d) && "rp", E.fe.has(d) && !E.rec.has(d) && "f", E.ov.has(d) && "o", d === t && "t", d === sel && "s", S.jours[d] && "n"].filter(Boolean).join(" ");
      cases.push(h("button", {type: "button", class: cl, "aria-label": fr(d, {weekday: "long", day: "numeric", month: "long"}), onclick: () => { sel = d; if (autre) mois = d.slice(0, 7); render(); }}, +d.slice(8)));
    }
    const rg = C.R.find(r => sel >= r.debut && sel <= (r.fin || r.debut)), jr = S.jours[sel], etat = [E.rec.has(sel) && "Règles enregistrées", !E.rec.has(sel) && E.pr.has(sel) && "Règles prévues (estimation)", E.fe.has(sel) && "Période fertile estimée", E.ov.has(sel) && "Ovulation estimée (incertaine)"].filter(Boolean);
    const mv = k => { const d = add(mois + "-01", k < 0 ? -1 : 32); mois = d.slice(0, 7); render(); };
    return h("div", {}, h("div", {class: "cy-mois"}, h("button", {type: "button", "aria-label": "Mois précédent", onclick: () => mv(-1)}, ic("l")), h("strong", {}, fr(mois + "-01", {month: "long", year: "numeric"})), h("button", {type: "button", "aria-label": "Mois suivant", onclick: () => mv(1)}, ic("r"))),
      h("div", {class: "cy-cal"}, ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map(x => h("span", {class: "cy-jn"}, x)), cases),
      h("div", {class: "cy-leg"}, h("span", {class: "r"}, "Règles"), h("span", {class: "rp"}, "Règles prévues"), h("span", {class: "f"}, "Période fertile"), h("span", {class: "o"}, "Ovulation"), h("span", {class: "n"}, "Observation")),
      carte(h("strong", {}, fr(sel, {weekday: "long", day: "numeric", month: "long", year: "numeric"})), h("p", {}, etat.length ? etat.join(" · ") : "Aucune information pour ce jour."), jr && h("p", {}, "Journal : " + (jr.s || []).length + " symptôme(s)" + (jr.n ? " et une note." : ".")),
        h("div", {class: "cy-actions"},
          sel <= t && !rg && h("button", {type: "button", class: "cy-bouton", onclick: () => { edit = {debut: sel, fin: "", int: "m", note: ""}; retourEcr = "calendrier"; aller("regles"); }}, "Enregistrer des règles"),
          rg && h("button", {type: "button", class: "cy-bouton", onclick: () => { edit = {...rg, fin: rg.fin || "", note: rg.note || ""}; retourEcr = "calendrier"; aller("regles"); }}, "Modifier ces règles"),
          rg && h("button", {type: "button", class: "cy-lien", onclick: () => supprRegle(rg.id)}, "Supprimer"),
          sel <= t && h("button", {type: "button", class: "cy-lien", onclick: () => { jdate = sel; aller("journal"); }}, "Journal de ce jour"))));
  }
  function supprRegle(id) { if (!confirm("Supprimer cet enregistrement de règles ?")) return; S.regles = S.regles.filter(r => r.id !== id); sauver(); render(); syncNatif(false); }

  function regles() {
    const f = edit || {debut: aujourdhui(), fin: "", int: "m", note: ""}, t = aujourdhui(), deb = h("input", {type: "date", max: t, value: f.debut}), fin = h("input", {type: "date", max: t, value: f.fin}),
      it = h("select", {}, Object.entries(INT).map(([k, v]) => h("option", {value: k, selected: k === f.int}, v))), nt = h("textarea", {rows: 3, maxlength: 400, placeholder: "Observations éventuelles"}, f.note || ""), er = h("p", {class: "cy-err", role: "alert"});
    return h("div", {}, h("h2", {class: "cy-titre"}, f.id ? "Modifier mes règles" : "Enregistrer mes règles"),
      carte(h("label", {}, "Date de début", deb), h("label", {}, "Date de fin (facultative si elles continuent)", fin), h("label", {}, "Intensité des saignements", it), h("label", {}, "Observations", nt), er,
        h("div", {class: "cy-actions"}, h("button", {type: "button", class: "cy-bouton", onclick: () => {
          const er1 = [], d = deb.value, e = fin.value, last = e || d;
          if (!d) er1.push("Indiquez la date de début."); else if (d > t) er1.push("La date de début ne peut pas être dans le futur.");
          if (e && d && e < d) er1.push("La date de fin précède la date de début."); else if (e > t) er1.push("La date de fin ne peut pas être dans le futur."); else if (e && d && diff(e, d) > 13) er1.push("Une durée de plus de 14 jours est inhabituelle : vérifiez les dates.");
          if (d && S.regles.some(r => r.id !== f.id && d <= (r.fin || r.debut) && last >= r.debut)) er1.push("Ces dates chevauchent des règles déjà enregistrées.");
          if (er1.length) { er.textContent = er1.join(" "); return; }
          const o = {id: f.id || Date.now().toString(36), debut: d, fin: e || null, int: it.value, note: nt.value.trim()};
          S.regles = S.regles.filter(r => r.id !== o.id).concat(o); sauver(); sel = d; mois = d.slice(0, 7); aller(retourEcr); syncNatif(false);
        }}, "Enregistrer"), h("button", {type: "button", class: "cy-lien", onclick: () => aller(retourEcr)}, "Annuler"))));
  }

  function journal() {
    const t = aujourdhui(), cur = S.jours[jdate] || {s: [], n: "", a: ""}, ch = new Set(cur.s), di = h("input", {type: "date", max: t, value: jdate, onchange: e => { if (e.target.value && e.target.value <= t) { jdate = e.target.value; render(); } }});
    const nt = h("textarea", {rows: 3, maxlength: 600, placeholder: "Notes personnelles"}, cur.n || ""), au = h("input", {type: "text", maxlength: 80, placeholder: "Autre symptôme (texte libre)", value: cur.a || ""});
    return h("div", {}, h("h2", {class: "cy-titre"}, "Journal"), carte(h("label", {}, "Jour", di)),
      ...SYM.map(([g, l]) => carte(h("strong", {}, g), h("div", {class: "cy-chips"}, l.map(([k, lib]) => h("button", {type: "button", class: "cy-chip", "aria-pressed": ch.has(k), onclick: e => { ch.has(k) ? ch.delete(k) : ch.add(k); e.currentTarget.setAttribute("aria-pressed", ch.has(k)); }}, lib))))),
      carte(au, nt, h("div", {class: "cy-actions"}, h("button", {type: "button", class: "cy-bouton", onclick: () => {
        if (ch.size || nt.value.trim() || au.value.trim()) S.jours[jdate] = {s: [...ch], n: nt.value.trim(), a: au.value.trim()}; else delete S.jours[jdate];
        sauver(); msg = "Journal enregistré sur cet appareil."; render();
      }}, "Enregistrer"), S.jours[jdate] && h("button", {type: "button", class: "cy-lien", onclick: () => { delete S.jours[jdate]; sauver(); render(); }}, "Effacer ce jour")), msg && h("p", {class: "cy-ok", role: "status"}, msg)),
      h("p", {class: "cy-info"}, "Ce journal est un outil de suivi personnel. Il ne permet pas de poser un diagnostic."));
  }

  function stats(C) {
    const L = C.cycles.slice(-12), hmax = Math.max(40, ...L.map(c => c.L)) + 4, W = 320, Hh = 150, bw = Math.min(22, (W - 20) / Math.max(L.length, 1) - 6);
    const NS = "http://www.w3.org/2000/svg", se = (t, a, tx) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (tx != null) e.textContent = tx; return e; };
    const g = se("svg", {viewBox: "0 0 " + W + " " + Hh, class: "cy-chart", role: "img", "aria-label": "Durée des derniers cycles enregistrés"});
    L.forEach((c, i) => { const x = 14 + i * ((W - 28) / L.length) + 3, hh = (Hh - 34) * c.L / hmax; g.append(se("rect", {x, y: Hh - 18 - hh, width: bw, height: hh, rx: 4, fill: c.L < 15 || c.L > 90 ? "#c5ccd6" : "var(--cb)"}), se("text", {x: x + bw / 2, y: Hh - 21 - hh, "text-anchor": "middle", "font-size": 9, fill: "var(--ct)"}, c.L), se("text", {x: x + bw / 2, y: Hh - 5, "text-anchor": "middle", "font-size": 8, fill: "var(--cm)"}, fr(c.debut, {day: "numeric", month: "numeric"}))); });
    if (C.moy) { const y = Hh - 18 - (Hh - 34) * C.moy / hmax; g.append(se("line", {x1: 8, x2: W - 8, y1: y, y2: y, stroke: "var(--cb2)", "stroke-dasharray": "4 3", "stroke-width": 1.4})); }
    return h("div", {}, h("h2", {class: "cy-titre"}, "Statistiques"),
      carte(h("strong", {}, "Données enregistrées"), ligne("Cycles complets enregistrés", C.cycles.length), ligne("Durée moyenne des cycles", C.moy ? fx(C.moy) + " jours" : "–"), ligne("Durée moyenne des règles", C.moyR ? fx(C.moyR) + " jours" : "–"),
        ligne("Cycle le plus court", C.mn ? C.mn + " jours" : "–"), ligne("Cycle le plus long", C.mx ? C.mx + " jours" : "–"), ligne("Variation", C.ecart != null ? "± " + fx(C.ecart / 2) + " j (écart " + C.ecart + " j)" : "–"),
        C.irr && h("p", {class: "cy-info"}, "Vos cycles varient de plus de 7 jours : les prévisions sont données sous forme de plage. Si cela vous inquiète, parlez-en à un professionnel de santé.")),
      L.length ? carte(h("strong", {}, "Évolution de la durée des cycles (jours)"), g, h("p", {class: "cy-info"}, "Barres : cycles réellement enregistrés. Ligne : moyenne. Aucune estimation n’est représentée ici.")) : carte(h("p", {}, "Le graphique apparaîtra après deux débuts de règles enregistrés.")),
      carte(h("strong", {}, "Historique"), ...(C.R.length ? [...C.R].reverse().map(r => { const cy = C.cycles.find(c => c.id === r.id); return h("div", {class: "cy-hist"}, h("span", {}, h("b", {}, plage(r.debut, r.fin || r.debut)), h("small", {}, INT[r.int] + (cy ? " · cycle de " + cy.L + " jours" : " · en cours ou dernier cycle"))),
        h("span", {}, h("button", {type: "button", class: "cy-lien", onclick: () => { edit = {...r, fin: r.fin || "", note: r.note || ""}; retourEcr = "stats"; aller("regles"); }}, "Modifier"), h("button", {type: "button", class: "cy-lien", onclick: () => supprRegle(r.id)}, "Supprimer"))); }) : [h("p", {}, "Aucun cycle enregistré.")])),
      h("button", {type: "button", class: "cy-bouton", onclick: () => { edit = {debut: aujourdhui(), fin: "", int: "m", note: ""}; retourEcr = "stats"; aller("regles"); }}, "Enregistrer mes règles"));
  }

  function details(C) {
    const t = aujourdhui(), pc = C.jour && C.ref ? Math.min(100, Math.round(100 * C.jour / C.ref)) : 0;
    return h("div", {}, h("h2", {class: "cy-titre"}, "Détails de mon cycle"),
      carte(h("div", {class: "cy-ligne"}, h("strong", {}, "Cycle actuel"), h("span", {class: "cy-pastille"}, C.dernier ? "En cours" : "Aucun")), C.jour ? h("p", {class: "cy-gros"}, "Jour " + C.jour + (C.ref ? " / " + fx(C.ref) : "")) : h("p", {}, "Enregistrez vos dernières règles."),
        h("div", {class: "cy-barre"}, h("i", {style: "width:" + pc + "%"})),
        C.dernier && ligne("Dernières règles", plage(C.dernier.debut, C.dernier.fin || C.dernier.debut)), C.ovA && ligne("Ovulation estimée", plage(C.ovA.ov.min, C.ovA.ov.max)), C.ovA && ligne("Période fertile estimée", plage(C.ovA.fert.debut, C.ovA.fert.fin)),
        C.source === "saisie" && h("p", {class: "cy-info"}, "Estimations fondées sur la durée habituelle saisie dans Paramètres (historique insuffisant).")),
      carte(h("strong", {}, "Mes statistiques"), ligne("Durée moyenne du cycle", C.moy ? fx(C.moy) + " jours" : "–"), ligne("Durée moyenne des règles", C.moyR ? fx(C.moyR) + " jours" : "–"), ligne("Variation", C.ecart != null ? "± " + fx(C.ecart / 2) + " jours" : "–")),
      C.next ? carte(h("strong", {}, "Mon prochain cycle"), h("p", {}, C.irr ? "Règles prévues entre le " : "Règles prévues le "), h("p", {class: "cy-gros"}, plage(C.next.min, C.next.max)), C.retard > 0 && h("p", {class: "cy-info"}, "Les règles sont attendues depuis " + C.retard + " jour(s). Un retard important ou répété justifie un avis médical.")) : indispo(),
      h("p", {class: "cy-info"}, "Les dates sont des estimations. Elles ne remplacent pas un avis médical, ne permettent pas de savoir si une période est sans risque de grossesse et ne constituent pas une méthode contraceptive."));
  }

  function reglages() {
    const n = S.reg.notif, ch = (lib, o, avecJ) => h("div", {class: "cy-ligne"}, h("label", {class: "cy-sw"}, h("input", {type: "checkbox", checked: o.on, onchange: e => { o.on = e.target.checked; sauver(); syncNatif(false); }}), lib),
      avecJ && h("select", {"aria-label": "Jours à l’avance", onchange: e => { o.j = +e.target.value; sauver(); syncNatif(false); }}, [0, 1, 2, 3, 5, 7].map(j => h("option", {value: j, selected: j === o.j}, j === 0 ? "le jour même" : j + " j avant"))));
    const hab = h("input", {type: "number", min: 15, max: 90, inputmode: "numeric", value: S.reg.cycleHab || "", placeholder: "Ex. : 28"}), hr = h("input", {type: "number", min: 1, max: 14, inputmode: "numeric", value: S.reg.reglesHab || "", placeholder: "Ex. : 5"}), er = h("p", {class: "cy-err", role: "alert"}), ok = h("p", {class: "cy-ok", role: "status"});
    const perm = "Notification" in window ? Notification.permission : "indisponible";
    return h("div", {}, h("h2", {class: "cy-titre"}, "Paramètres"),
      carte(h("strong", {}, "Durées habituelles (facultatif)"), h("label", {}, "Durée habituelle du cycle (jours)", hab), h("label", {}, "Durée habituelle des règles (jours)", hr), er, ok,
        h("button", {type: "button", class: "cy-bouton", onclick: () => { const a = hab.value ? +hab.value : null, b = hr.value ? +hr.value : null;
          if ((a != null && (!Number.isInteger(a) || a < 15 || a > 90)) || (b != null && (!Number.isInteger(b) || b < 1 || b > 14))) { er.textContent = "Cycle : entier de 15 à 90 jours. Règles : entier de 1 à 14 jours."; ok.textContent = ""; return; }
          S.reg.cycleHab = a; S.reg.reglesHab = b; sauver(); syncNatif(false); er.textContent = ""; ok.textContent = "Enregistré."; }}, "Enregistrer")),
      carte(h("strong", {}, "Rappels"), h("div", {class: "cy-ligne"}, h("label", {class: "cy-sw"}, h("input", {type: "checkbox", checked: n.actif, onchange: async e => { n.actif = e.target.checked; if (natif()) { syncNatif(n.actif); sauver(); render(); return; } if (n.actif && "Notification" in window && Notification.permission === "default") await Notification.requestPermission().catch(() => {}); sauver(); lancer(); render(); }}), "Activer les rappels")),
        ch("Prochaines règles", n.regles, true), ch("Période fertile estimée", n.fertile, true), ch("Ovulation estimée", n.ovul, true), ch("Rappel quotidien du journal", n.journal), ch("Enregistrer la fin des règles", n.fin),
        h("label", {}, "Heure des rappels", h("input", {type: "time", value: n.heure, onchange: e => { n.heure = e.target.value || "09:00"; sauver(); syncNatif(false); }})),
        natif() ? h("div", {}, h("p", {class: "cy-info"}, "Rappels programmés sur le téléphone : ils arrivent application fermée et après un redémarrage, sans connexion. " + (S.sync ? "Dernière synchronisation : " + new Date(S.sync).toLocaleString("fr-FR", {dateStyle: "short", timeStyle: "short"}) + ". " : "") + "Si des rappels n’arrivent pas, autorisez DicMed sans restriction de batterie dans les réglages Android (certains téléphones bloquent les alarmes en arrière-plan). Le rappel quotidien du journal est envoyé même si le journal est déjà rempli. Les notifications restent neutres, sans donnée intime."),
          h("button", {type: "button", class: "cy-lien", onclick: () => syncNatif(true)}, "Synchroniser les rappels maintenant"))
        : h("p", {class: "cy-info"}, "Autorisation du navigateur : " + (perm === "granted" ? "accordée" : perm === "denied" ? "refusée (à modifier dans les réglages)" : perm === "default" ? "pas encore demandée" : "non disponible") + ". Dans le navigateur, les rappels s’affichent quand DicMed est ouvert. Installez l’application Android DicMed pour des rappels programmés sur le téléphone. Les notifications restent neutres, sans donnée intime.")),
      carte(h("strong", {}, "Mes données"), h("p", {}, "Elles restent sur cet appareil. Rien n’est envoyé à un serveur, et ce module est indépendant des favoris."),
        h("div", {class: "cy-actions"}, h("button", {type: "button", class: "cy-bouton", onclick: () => { const a = h("a", {href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], {type: "application/json"})), download: "dicmed-cycle-" + aujourdhui() + ".json"}); document.body.append(a); a.click(); a.remove(); }}, "Exporter mes données"),
          h("button", {type: "button", class: "cy-lien", onclick: () => { if (confirm("Supprimer définitivement TOUTES les données du suivi du cycle sur cet appareil ?")) { S = vide(); sauver(); bandeau = []; render(); syncNatif(false); } }}, "Tout supprimer"))),
      erreurStockage && h("p", {class: "cy-err", role: "alert"}, "Enregistrement impossible sur cet appareil : exportez vos données."));
  }

  const ECR = {accueil, calendrier, regles, journal, stats, details, reglages}, ONG = {calendrier: "accueil", details: "accueil", regles: "accueil"};
  function render() {
    const z = document.getElementById("cycle-zone"); if (!z) return;
    const C = calculer(S, aujourdhui()), tab = (k, lib, ico) => h("button", {type: "button", class: "cy-tab" + ((ONG[ecran] || ecran) === k ? " on" : ""), onclick: () => aller(k)}, ic(ico, 18), h("span", {}, lib));
    z.replaceChildren(h("div", {class: "cy"}, h("div", {class: "cy-tabs"}, tab("accueil", "Accueil", "home"), tab("journal", "Journal", "journal"), tab("stats", "Statistiques", "stats"), tab("reglages", "Paramètres", "gear")), ECR[ecran](C),
      h("p", {class: "cy-info"}, "Module de suivi et d’information : il ne pose pas de diagnostic. Les prévisions sont incertaines, surtout si vos cycles sont irréguliers. Consultez un professionnel de santé en cas de douleurs importantes, de saignements anormaux ou de retard de règles inhabituel.")));
  }

  // ------------------------------------------------------------ rappels programmés sur le téléphone (application Android DicMed)
  const PKG = "io.github.ericsobe01526491_png.twa";
  const natif = () => { try { if (/[?&]source=app\b/.test(location.search) || (document.referrer || "").indexOf("android-app://" + PKG) === 0) localStorage.setItem("dicmed_android", "1"); return localStorage.getItem("dicmed_android") === "1"; } catch { return false; } };
  // À appeler DANS un geste de l'utilisatrice (Chrome n'ouvre un lien intent:// que dans ce cas).
  function syncNatif(avecAutorisation) {
    if (!natif()) return;
    const n = S.reg.notif, q = n.actif ? "d=" + rappelsFuturs(S, Date.now()).join(",") + (avecAutorisation ? "&p=1" : "") : "c=1";
    S.sync = Date.now(); sauver();
    try { location.href = "intent://sync?" + q + "#Intent;scheme=dicmed;package=" + PKG + ";end"; } catch {}
  }

  // ------------------------------------------------------------ rappels (niveau navigateur : application ouverte)
  function lancer() {
    const n = S.reg.notif, t = aujourdhui(), C = calculer(S, t), L = [], d = x => diff(x, t), maintenant = new Date().getHours() * 60 + new Date().getMinutes(), [hh, mm] = (n.heure || "09:00").split(":").map(Number);
    bandeau = [];
    if (!n.actif || maintenant < hh * 60 + mm) return;
    if (n.regles.on && C.next && d(C.next.min) >= 0 && d(C.next.min) <= n.regles.j) L.push(["regles:" + C.next.min, "Prochaines règles estimées " + dans(d(C.next.min)) + "."]);
    if (n.fertile.on && C.ovA && d(C.ovA.fert.debut) >= 0 && d(C.ovA.fert.debut) <= n.fertile.j) L.push(["fertile:" + C.ovA.fert.debut, "Période fertile estimée " + dans(d(C.ovA.fert.debut)) + "."]);
    if (n.ovul.on && C.ovA && d(C.ovA.ov.min) >= 0 && d(C.ovA.ov.min) <= n.ovul.j) L.push(["ovul:" + C.ovA.ov.min, "Ovulation estimée " + dans(d(C.ovA.ov.min)) + "."]);
    if (n.journal.on && !S.jours[t]) L.push(["journal:" + t, "Pensez à compléter votre journal."]);
    if (n.fin.on && C.dernier && !C.dernier.fin && C.jour <= 10) L.push(["fin:" + C.dernier.id, "Pensez à enregistrer la fin de vos règles."]);
    bandeau = L.map(x => x[1]);
    const nouveaux = L.filter(x => !S.vus[x[0]]); if (!nouveaux.length) return;
    nouveaux.forEach(x => { S.vus[x[0]] = t; }); for (const k in S.vus) if (diff(t, S.vus[k]) > 60) delete S.vus[k]; sauver();
    if (!natif() && "Notification" in window && Notification.permission === "granted") {
      const corps = "DicMed : votre calendrier de suivi est à consulter.";
      (navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then(r => r.showNotification("DicMed", {body: corps, tag: "dicmed-cycle", icon: "icons/icon-192.png", silent: true})) : Promise.reject()).catch(() => { try { new Notification("DicMed", {body: corps}); } catch {} });
    }
  }

  // ------------------------------------------------------------ styles et démarrage
  document.head.append(h("style", {}, `.cy{--cb:#1b6fd1;--cb2:#1fb5d6;--cl:#e8f2fd;--ct:#0f2a4a;--cm:#5a7390;--cc:#fff;--cr:#f8c8d4;--cd:#cfe4fb;--cv:#2ea66b;color:var(--ct);max-width:640px;margin:0 auto;padding:4px 0 24px}
:root[data-theme="dark"] .cy{--cl:#10233a;--ct:#e8f1fb;--cm:#9db3cc;--cc:#14263b;--cr:#5a2a38;--cd:#1d3f66}
.cy button{font:inherit;cursor:pointer}.cy label{display:grid;gap:4px;margin:10px 0;font-size:.92rem;color:var(--cm)}.cy input,.cy select,.cy textarea{font:inherit;padding:10px;border:1px solid var(--cd);border-radius:12px;background:var(--cc);color:var(--ct);width:100%;box-sizing:border-box}
.cy-tabs{display:flex;gap:4px;position:sticky;top:0;z-index:5;background:var(--cl);padding:6px;border-radius:16px;margin-bottom:12px}.cy-tab{flex:1;display:grid;place-items:center;gap:2px;border:0;background:none;color:var(--cm);padding:8px 2px;border-radius:12px;min-height:46px;font-size:.78rem}.cy-tab.on{background:var(--cc);color:var(--cb);font-weight:700;box-shadow:0 2px 8px rgba(27,111,209,.18)}
.cy-titre{margin:6px 0 2px;font-size:1.7rem;color:var(--ct)}.cy-sous{margin:0 0 12px;color:var(--cm);text-transform:capitalize}
.cy-carte{background:linear-gradient(160deg,var(--cc),var(--cl));border:1px solid var(--cd);border-radius:20px;padding:14px;margin:10px 0;box-shadow:0 6px 18px rgba(27,111,209,.09)}.cy-carte small,.cy-carte b{display:block}.cy-carte p{margin:6px 0}
.cy-haut{display:grid;grid-template-columns:150px 1fr;gap:10px;align-items:center}.cy-ring{position:relative;width:150px;height:150px}.cy-anneau{width:100%;height:100%}.cy-ring-t{position:absolute;inset:0;display:grid;place-content:center;text-align:center;color:var(--cb)}.cy-ring-t b{font-size:2.2rem;line-height:1;color:var(--ct)}.cy-ring-t small{color:var(--cm)}.cy-cote .cy-carte{margin:6px 0}
.cy-bande{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:linear-gradient(90deg,var(--cd),var(--cl));border:1px solid var(--cd);border-radius:18px;padding:12px 14px;margin:10px 0;color:var(--ct)}.cy-bande span{flex:1}.cy-bande small{display:block;color:var(--cm)}
.cy-grille2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.cy-tuile{display:grid;gap:4px;justify-items:center;text-align:center;background:linear-gradient(160deg,var(--cc),var(--cd));border:1px solid var(--cd);border-radius:18px;padding:14px 8px;color:var(--cb);min-height:110px}.cy-tuile strong{color:var(--ct)}.cy-tuile span{font-size:.8rem;color:var(--cm)}
.cy-bouton{width:100%;border:0;border-radius:16px;padding:14px;background:linear-gradient(90deg,var(--cb),var(--cb2));color:#fff;font-weight:700;margin:6px 0}.cy-lien{border:0;background:none;color:var(--cb);padding:10px;font-weight:600}.cy-actions{display:grid;gap:4px;margin-top:8px}
.cy-mois{display:flex;justify-content:space-between;align-items:center;margin:6px 0}.cy-mois button{border:0;background:var(--cl);color:var(--cb);border-radius:12px;width:44px;height:44px;display:grid;place-items:center}.cy-mois strong{font-size:1.2rem;text-transform:capitalize}
.cy-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;background:var(--cc);border:1px solid var(--cd);border-radius:20px;padding:10px}.cy-jn{text-align:center;font-size:.78rem;color:var(--cm);padding:4px 0}
.cy-j{position:relative;aspect-ratio:1;border:2px solid transparent;border-radius:50%;background:none;color:var(--ct);padding:0;min-height:40px}.cy-j.x{color:var(--cm);opacity:.5}.cy-j.f{background:var(--cd)}.cy-j.rp{background:repeating-linear-gradient(45deg,var(--cr),var(--cr) 3px,transparent 3px,transparent 6px);border-color:var(--cr)}.cy-j.r{background:var(--cr);font-weight:700}.cy-j.o{box-shadow:inset 0 0 0 2px var(--cv)}.cy-j.t{border-color:var(--cb);font-weight:700}.cy-j.s{outline:2px solid var(--ct)}.cy-j.n::after{content:"";position:absolute;bottom:4px;left:50%;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--cb2)}
.cy-leg{display:flex;flex-wrap:wrap;gap:8px 12px;font-size:.78rem;color:var(--cm);margin:8px 2px}.cy-leg span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;background:var(--cd)}.cy-leg .r::before{background:var(--cr)}.cy-leg .rp::before{background:repeating-linear-gradient(45deg,var(--cr),var(--cr) 2px,transparent 2px,transparent 4px)}.cy-leg .o::before{background:var(--cv)}.cy-leg .n::before{background:var(--cb2)}
.cy-ligne{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--cd)}.cy-ligne:last-child{border:0}.cy-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.cy-chip{border:1px solid var(--cd);background:var(--cc);color:var(--ct);border-radius:999px;padding:9px 13px}.cy-chip[aria-pressed=true]{background:var(--cb);color:#fff;border-color:var(--cb)}
.cy-hist{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--cd)}.cy-hist small{display:block;color:var(--cm)}.cy-gros{font-size:1.4rem;font-weight:700;margin:4px 0}.cy-barre{height:10px;background:var(--cd);border-radius:6px;overflow:hidden;margin:8px 0}.cy-barre i{display:block;height:100%;background:linear-gradient(90deg,var(--cb),var(--cb2))}.cy-pastille{background:var(--cd);color:var(--cb);border-radius:999px;padding:3px 10px;font-size:.8rem}
.cy-chart{width:100%;height:auto}.cy-info{font-size:.82rem;color:var(--cm);background:var(--cl);border-radius:14px;padding:10px 12px;margin:10px 0}.cy-indispo{color:var(--cm)}.cy-err{color:#b3261e;margin:6px 0}.cy-ok{color:var(--cv);margin:6px 0}.cy-bandeau{display:flex;gap:8px;align-items:center;background:var(--cd);border-radius:14px;padding:10px 12px;margin:8px 0}.cy-sw{display:flex!important;grid-template-columns:none;align-items:center;gap:10px;margin:0!important;color:var(--ct)!important}.cy-sw input{width:auto}
@media(max-width:380px){.cy-haut{grid-template-columns:1fr}.cy-ring{margin:0 auto}}`));
  setTimeout(() => { lancer(); if (document.getElementById("cycle-zone")) render(); }, 0);
  setInterval(() => { lancer(); if (!document.getElementById("vue-cycle").hidden && ecran === "accueil") render(); }, 300000);
  const nc = document.getElementById("n-cycle"); if (nc) nc.addEventListener("click", () => { lancer(); render(); });
  window.addEventListener("hashchange", () => { if (location.hash === "#cycle") { lancer(); render(); } });
})();
