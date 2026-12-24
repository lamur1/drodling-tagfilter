// 02_knapper.js – PRØVEVERSJON. Limes inn i konsollen på vurderingsoversikten.
// Åtte knapper (🔷/🟦 × 👀📝📚💬) som viser bare oppgavene med det merket i tittelen.
// Endrer bare visningen i nettleseren: ingenting lagres i Canvas. ⌘R fjerner alt.
(() => {
  const ID = 'tagfilter-boks';
  const SPOR = ['🔷', '🟦'];
  const OMRADER = [['👀', 'Lesing'], ['📝', 'Skriving'], ['📚', 'Lærestoff'], ['💬', 'Muntlig']];
  const valgt = new Set();

  // Canvas' egen tabell ligger inne i React. Letes opp på nytt hvis Canvas har byttet den ut.
  let husket = null;
  function finnTabell() {
    if (husket && husket.gradebookGrid && husket.gradebookGrid.grid && document.querySelector('#gradebook_grid')) return husket;
    husket = null;
    for (const el of document.querySelectorAll('#gradebook_wrapper, #gradebook_wrapper *')) {
      const k = Object.keys(el).find((n) => n.startsWith('__reactFiber$') || n.startsWith('__reactContainer$'));
      for (let f = k && el[k]; f; f = f.return) {
        const s = f.stateNode;
        if (s && s.gradebookGrid && typeof s.onFilterToAssignments === 'function') return (husket = s);
      }
    }
    return null;
  }

  // Leser den LAGREDE tittelen, ikke det som vises – «svevende» ikoner spiller derfor ingen rolle.
  function merke(tittel) {
    const m = (tittel || '').replace(/\uFE0F/g, '').match(/^\s*(🔷|🟦)\s*(👀|📝|📚|💬)/u);
    return m ? m[1] + m[2] : null;
  }

  function bruk() {
    const g = finnTabell();
    if (!g) { status.textContent = 'Fant ikke tabellen'; return; }
    if (!valgt.size) {
      g.onFilterToAssignments([]);
    } else {
      const treff = Object.values(g.assignments).filter((a) => valgt.has(merke(a.name))).map((a) => a.id);
      // Tom liste betyr «vis alle» for Canvas – send en ID som ikke finnes når ingen passer.
      g.onFilterToAssignments(treff.length ? treff : ['ingen-treff']);
    }
    const n = g.gradebookGrid.grid.getColumns().filter((k) => k.type === 'assignment').length;
    status.textContent = `${n} oppgaver`;
    boks.querySelectorAll('button[data-merke]').forEach((b) => {
      const på = valgt.has(b.dataset.merke);
      b.setAttribute('aria-pressed', på);
      b.style.background = på ? '#cfe6f3' : '#fff';  // lys – ellers forsvinner de blå ikonene
      b.style.borderColor = på ? '#0770a3' : '#c7cdd1';
      b.style.boxShadow = på ? '0 0 0 2px #0770a3' : 'none';
    });
    alle.style.visibility = valgt.size ? 'visible' : 'hidden';
  }

  document.getElementById(ID)?.remove();
  const linje = document.getElementById('gradebook-toolbar-instui-nav');
  const knapperTilHoyre = document.getElementById('gradebook-actions');
  if (!linje || !finnTabell()) return '⚠️ Fant ikke vurderingsoversikten – vent til tabellen er lastet, og prøv igjen';

  const boks = document.createElement('div');
  boks.id = ID;
  boks.setAttribute('role', 'group');
  boks.setAttribute('aria-label', 'Vis oppgaver etter spor og område');
  boks.style.cssText = 'flex:1 1 auto;display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 16px;font:14px Lato,sans-serif;color:#2d3b45';

  const knapp = (tekst, tittel) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = tekst; b.title = tittel; b.setAttribute('aria-label', tittel);
    b.style.cssText = 'border:1px solid #c7cdd1;border-radius:6px;background:#fff;padding:4px 8px;font-size:16px;line-height:1.3;cursor:pointer;white-space:nowrap';
    return b;
  };
  for (const spor of SPOR) {
    const gruppe = document.createElement('div');
    gruppe.style.cssText = 'display:flex;gap:4px;margin-right:8px';
    for (const [ikon, navn] of OMRADER) {
      const b = knapp(spor + ikon, `Vis ${spor} ${navn}`);
      b.dataset.merke = spor + ikon;
      b.onclick = () => { valgt.has(b.dataset.merke) ? valgt.delete(b.dataset.merke) : valgt.add(b.dataset.merke); bruk(); };
      gruppe.appendChild(b);
    }
    boks.appendChild(gruppe);
  }
  const alle = knapp('✕ Vis alle', 'Vis alle oppgavene igjen');
  alle.style.fontSize = '13px';
  alle.onclick = () => { valgt.clear(); bruk(); };
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  status.style.cssText = 'font-size:13px;color:#6b7a82;white-space:nowrap';
  boks.append(alle, status);

  linje.insertBefore(boks, knapperTilHoyre && knapperTilHoyre.parentElement === linje ? knapperTilHoyre : null);
  bruk();
  return '✅ Knappene er på plass';
})();
