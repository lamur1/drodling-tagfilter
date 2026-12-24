// 03_tabell.js – PRØVEVERSJON. Limes inn i konsollen på vurderingsoversikten.
// Liten tabell: rad 🔷 / rad 🟦, kolonner 👀📝📚💬 – og ved siden av leksjon og seksjon.
// Spor og leksjon endrer bare visningen i nettleseren. Seksjon slår Canvas' eget
// seksjonsfilter av og på (Canvas husker valget ditt, som når du velger det selv).
// ⌘R fjerner boksen.
(() => {
  const ID = 'tagfilter-boks';
  const SPOR = ['🔷', '🟦'];
  const OMRADER = [['👀', 'Lesing'], ['📝', 'Skriving'], ['📚', 'Lærestoff'], ['💬', 'Muntlig']];
  const valgteMerker = new Set();
  const valgteLeksjoner = new Set();

  // ---- Canvas' egen tabell (ligger inne i React; letes opp på nytt hvis den er byttet ut) ----
  let husket = null;
  function finnTabell() {
    if (husket && husket.gradebookGrid && husket.gradebookGrid.grid && document.querySelector('#gradebook_grid')) return husket;
    husket = null;
    for (const el of document.querySelectorAll('#gradebook_wrapper, #gradebook_wrapper *')) {
      const k = Object.keys(el).find((n) => n.startsWith('__reactFiber$') || n.startsWith('__reactContainer$'));
      for (let f = k && el[k]; f; f = f.return) {
        const s = f.stateNode;
        if (s && s.gradebookGrid && s.gradebookGrid.grid && typeof s.onFilterToAssignments === 'function') return (husket = s);
      }
    }
    return null;
  }

  // Funksjonen Canvas selv bruker når et filter velges under «Bruk filtre». null = ikke funnet.
  function finnSettFiltre() {
    const RX = /^\(?(\w+)\)?\s*=>\s*\{\s*\w+\(\{\s*appliedFilters:\s*\1\s*\}\);?\s*\}$/;
    const rotter = new Set();
    for (const el of document.querySelectorAll('#gradebook_wrapper *')) {
      const k = Object.keys(el).find((n) => n.startsWith('__reactFiber$'));
      if (!k) continue;
      let f = el[k];
      while (f.return) f = f.return;
      rotter.add(f);
    }
    for (const rot of rotter) {
      const ko = [rot];
      while (ko.length) {
        const f = ko.pop();
        if (f.sibling) ko.push(f.sibling);
        if (f.child) ko.push(f.child);
        if (typeof f.type !== 'function' || typeof f.stateNode === 'object' && f.stateNode) continue;
        for (let h = f.memoizedState, i = 0; h && typeof h === 'object' && 'memoizedState' in h && i < 100; h = h.next, i++) {
          if (typeof h.memoizedState === 'function' && RX.test(String(h.memoizedState))) return h.memoizedState;
        }
      }
    }
    return null;
  }

  // ---- Hva er en oppgave merket med? Leser den LAGREDE tittelen, ikke det som vises. ----
  const merke = (tittel) => {
    const m = (tittel || '').replace(/\uFE0F/g, '').match(/^\s*(🔷|🟦)\s*(👀|📝|📚|💬)/u);
    return m ? m[1] + m[2] : null;
  };
  const moduler = (g) => (g.props.modules && g.props.modules.length ? g.props.modules : (g.state && g.state.modules) || []);
  const modulNr = (navn) => { const m = (navn || '').match(/^\s*Leksjon\s*(\d+)\b/i); return m ? +m[1] : null; };
  function leksjon(a, nrForModul) {
    const m = (a.name || '').replace(/^[^\p{L}\d]*/u, '').match(/^L(?:eksjon)?\s*(\d+)(?!\d)/i);
    if (m) return +m[1];
    return (a.module_ids || []).map((id) => nrForModul[id]).find(Boolean) || null;
  }

  const g0 = finnTabell();
  const linje = document.getElementById('gradebook-toolbar-instui-nav');
  if (!g0 || !linje) return '⚠️ Fant ikke vurderingsoversikten – vent til tabellen er lastet, og prøv igjen';
  document.getElementById(ID)?.remove();
  document.getElementById(ID + '-stil')?.remove();

  const leksjoner = [...new Set(moduler(g0).map((m) => modulNr(m.name)).filter(Boolean))].sort((a, b) => a - b);
  const alleSeksjoner = Object.values(g0.sections || {});
  const grupper = alleSeksjoner.filter((s) => /^\s*gruppe\b/i.test(s.name));
  const settFiltre = finnSettFiltre();
  const seksjoner = settFiltre ? (grupper.length ? grupper : alleSeksjoner.length > 1 ? alleSeksjoner : []) : [];
  const valgtSeksjon = (g) => ((g.props.appliedFilters || []).find((f) => f.type === 'section') || {}).value || null;

  // ---- Bruk valgene ----
  function bruk() {
    const g = finnTabell();
    if (!g) { status.textContent = 'Fant ikke tabellen'; return; }
    if (!valgteMerker.size && !valgteLeksjoner.size) {
      g.onFilterToAssignments([]);
    } else {
      const nr = {};
      moduler(g).forEach((m) => { nr[m.id] = modulNr(m.name); });
      const treff = Object.values(g.assignments)
        .filter((a) => !valgteMerker.size || valgteMerker.has(merke(a.name)))
        .filter((a) => !valgteLeksjoner.size || valgteLeksjoner.has(leksjon(a, nr)))
        .map((a) => a.id);
      // Tom liste betyr «vis alle» for Canvas – send en ID som ikke finnes når ingen passer.
      g.onFilterToAssignments(treff.length ? treff : ['ingen-treff']);
    }
    oppdater();
  }
  function velgSeksjon(id) {
    const g = finnTabell();
    if (!g) return;
    const andre = (g.props.appliedFilters || []).filter((f) => f.type !== 'section');
    const av = valgtSeksjon(g) === id;
    settFiltre(av ? andre : [...andre, { id: 'tagfilter-' + id, type: 'section', value: id, created_at: new Date().toISOString() }]);
    setTimeout(oppdater, 100);
    setTimeout(oppdater, 1200);
  }
  function oppdater() {
    const g = finnTabell();
    if (!g || !boks.isConnected) return;
    const sek = valgtSeksjon(g);
    boks.querySelectorAll('button[data-type]').forEach((b) => {
      const v = b.dataset.verdi;
      const på = b.dataset.type === 'merke' ? valgteMerker.has(v)
        : b.dataset.type === 'spor' ? OMRADER.every(([i]) => valgteMerker.has(v + i))
        : b.dataset.type === 'leksjon' ? valgteLeksjoner.has(+v)
        : sek === v;
      b.setAttribute('aria-pressed', på);
    });
    const kol = g.gradebookGrid.grid.getColumns().filter((k) => k.type === 'assignment').length;
    status.textContent = `${kol} oppg. · ${g.gradebookGrid.grid.getDataLength()} elever`;
    nullstill.disabled = !valgteMerker.size && !valgteLeksjoner.size;
  }

  // ---- Utseende ----
  const stil = document.createElement('style');
  stil.id = ID + '-stil';
  stil.textContent = `
    #${ID}{flex:1 1 0;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:0 16px;font:13px/1.2 Lato,sans-serif;color:#2d3b45}
    #${ID} .tf-del{display:grid;grid-auto-flow:column;grid-template-rows:repeat(2,26px);gap:3px}
    #${ID} button{box-sizing:border-box;height:26px;min-width:30px;padding:0 6px;margin:0;border:1px solid #c7cdd1;border-radius:5px;background:#fff;color:#2d3b45;font:inherit;cursor:pointer;white-space:nowrap}
    #${ID} button:hover{background:#f0f7fb}
    #${ID} button:focus-visible{outline:2px solid #0770a3;outline-offset:1px}
    #${ID} button[aria-pressed=true]{background:#cfe6f3;border-color:#0770a3;box-shadow:inset 0 0 0 1px #0770a3;font-weight:700}
    #${ID} .tf-spor button{font-size:15px;min-width:36px}
    #${ID} .tf-spor button[data-type=spor]{border-color:transparent;background:transparent}
    #${ID} .tf-spor button[data-type=spor][aria-pressed=true]{background:#cfe6f3;border-color:#0770a3}
    #${ID} button:disabled{opacity:.45;cursor:default}
    #${ID} [role=status]{color:#6b7a82;white-space:nowrap;align-self:center}
    @media (max-width:1200px){
      #gradebook-toolbar-instui-nav{flex-wrap:wrap;height:auto}
      #${ID}{order:9;flex-basis:100%;margin:8px 0}
    }
    @media (max-width:700px){ #${ID}{gap:6px 10px} #${ID} button{min-width:26px;padding:0 4px} }`;
  document.head.appendChild(stil);

  const boks = document.createElement('div');
  boks.id = ID;
  boks.setAttribute('role', 'group');
  boks.setAttribute('aria-label', 'Filtrer vurderingsoversikten');
  const lagKnapp = (type, verdi, tekst, hjelp, klikk) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = tekst; b.title = hjelp; b.setAttribute('aria-label', hjelp);
    if (type) { b.dataset.type = type; b.dataset.verdi = verdi; }
    b.onclick = klikk;
    return b;
  };
  const del = (klasse, navn, knapper) => {
    const d = document.createElement('div');
    d.className = 'tf-del ' + klasse; d.setAttribute('role', 'group'); d.setAttribute('aria-label', navn);
    d.append(...knapper); boks.append(d);
    return d;
  };
  const veksle = (sett, v) => { sett.has(v) ? sett.delete(v) : sett.add(v); };

  // Tabellen fylles kolonne for kolonne: først radetikettene, så ett område om gangen.
  del('tf-spor', 'Spor og område', [
    ...SPOR.map((s) => lagKnapp('spor', s, s, `Hele raden: alle ${s}-oppgaver`, () => {
      const alle = OMRADER.map(([i]) => s + i);
      const på = alle.every((m) => valgteMerker.has(m));
      alle.forEach((m) => (på ? valgteMerker.delete(m) : valgteMerker.add(m)));
      bruk();
    })),
    ...OMRADER.flatMap(([i, navn]) => SPOR.map((s) => lagKnapp('merke', s + i, i, `${s}${i} ${navn}`, () => { veksle(valgteMerker, s + i); bruk(); }))),
  ]);
  if (leksjoner.length) {
    const halv = Math.ceil(leksjoner.length / 2);
    const d = del('tf-leksjon', 'Leksjon', leksjoner.map((n) => lagKnapp('leksjon', n, String(n), `Leksjon ${n}`, () => { veksle(valgteLeksjoner, n); bruk(); })));
    d.style.cssText = `grid-auto-flow:row;grid-template-columns:repeat(${halv},auto)`;
  }
  if (seksjoner.length) {
    del('tf-seksjon', 'Seksjon', seksjoner.map((s) => lagKnapp('seksjon', String(s.id), s.name.replace(/^\s*gruppe\s*/i, '').toUpperCase() || s.name, s.name, () => velgSeksjon(String(s.id)))));
  }
  const slutt = document.createElement('div');
  slutt.className = 'tf-del';
  const nullstill = lagKnapp(null, null, '✕ Vis alle oppgaver', 'Nullstill spor og leksjon', () => { valgteMerker.clear(); valgteLeksjoner.clear(); bruk(); });
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  slutt.append(nullstill, status);
  boks.append(slutt);

  const tilHoyre = document.getElementById('gradebook-actions');
  linje.insertBefore(boks, tilHoyre && tilHoyre.parentElement === linje ? tilHoyre : null);
  bruk();
  // Canvas laster elevene i puljer, og læreren kan endre filter utenom boksen – hold tellerne ferske.
  const klokke = setInterval(() => (boks.isConnected ? oppdater() : clearInterval(klokke)), 2000);
  window.dispatchEvent(new Event('resize')); // Canvas regner ut tabellhøyden på nytt
  return `✅ Boksen er på plass (${leksjoner.length} leksjoner, ${seksjoner.length} seksjoner)`;
})();
