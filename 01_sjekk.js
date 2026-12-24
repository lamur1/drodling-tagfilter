// 01_sjekk.js – BARE LESING. Limes inn i konsollen på vurderingsoversikten.
// Finner ut om vi kan styre Canvas' egen tabell direkte. Skriver bare funksjonsnavn
// og antall – ingen elevnavn, titler eller karakterer.
(() => {
  const ut = { side: location.pathname.replace(/\d+/g, 'N'), rutenett: [], oppskrift: null };
  const erGradebook = (o) => { try { return !!o && typeof o === 'object' && !!o.gradebookGrid; } catch (_) { return false; } };
  const funnet = new Map();
  const noter = (o, hvor) => { if (erGradebook(o) && !funnet.has(o)) funnet.set(o, hvor); };

  // 1) Ligger den åpent på window?
  for (const k of Object.getOwnPropertyNames(window)) {
    try { noter(window[k], 'window.' + k); } catch (_) {}
  }

  // 2) Ellers: let i Reacts komponenttre
  const rotter = new Set();
  let medReact = 0;
  for (const el of document.querySelectorAll('*')) {
    const k = Object.keys(el).find((n) => /^__react(Fiber|Container|InternalInstance)\$/.test(n));
    if (!k) continue;
    medReact++;
    let f = el[k];
    while (f && f.return) f = f.return;
    if (f) rotter.add(f);
  }
  let noder = 0;
  for (const rot of rotter) {
    const ko = [rot];
    while (ko.length && noder < 300000) {
      const f = ko.pop(); noder++;
      noter(f.stateNode, 'react');
      const p = f.memoizedProps;
      if (p && typeof p === 'object') for (const n in p) { try { noter(p[n], 'react-prop ' + n); } catch (_) {} }
      if (f.sibling) ko.push(f.sibling);
      if (f.child) ko.push(f.child);
    }
  }

  const funksjoner = (o, rx) => {
    const s = new Set();
    for (let p = o; p && p !== Object.prototype; p = Object.getPrototypeOf(p)) {
      for (const n of Object.getOwnPropertyNames(p)) {
        try { if (typeof o[n] === 'function' && rx.test(n)) s.add(n); } catch (_) {}
      }
    }
    return [...s].sort();
  };

  for (const [g, hvor] of funnet) {
    const grid = g.gradebookGrid && g.gradebookGrid.grid;
    let kol = [];
    try { kol = grid.getColumns(); } catch (_) {}
    ut.rutenett.push({
      hvor,
      harGrid: !!grid,
      kolonner: kol.length,
      kolonnetyper: kol.reduce((a, k) => { const t = k.type || '?'; a[t] = (a[t] || 0) + 1; return a; }, {}),
      kolonnefelt: Object.keys(kol.find((k) => k.type === 'assignment') || {}),
      rader: (() => { try { return grid.getDataLength(); } catch (_) { return null; } })(),
      gridFunksjoner: grid ? funksjoner(grid, /column|invalidate|render|setData|scroll/i) : [],
      filterFunksjoner: funksjoner(g, /filter|column|updateRows|search/i),
    });
  }
  ut.react = { elementer: medReact, rotter: rotter.size, noder };
  ut.dom = { rutenett: !!document.querySelector('#gradebook_grid'), kolonneoverskrifter: document.querySelectorAll('.slick-header-column').length };
  delete ut.oppskrift;
  const tekst = JSON.stringify(ut, null, 1);
  console.log(tekst);
  return funnet.size ? '✅ Fant tabellen – kopier teksten over' : '⚠️ Fant den ikke – kopier teksten over likevel';
})();
