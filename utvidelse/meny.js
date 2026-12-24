// meny.js – Tagfilter i Canvas' vurderingsoversikt.
// Kjører i sidens egen verden (world: MAIN), for bare der kan vi nå Canvas' tabell.
// Rekkefølge: Gruppe → Status → Spor → Leksjon, med egen ✕ (nullstill) for hver del.
// Tre utgaver etter hvor mye plass menyen faktisk har:
//   inne  = ved siden av «Vurderingsoversikt»   linje = på egen linje   smal = «Filter ▾» + valgene
// Spor og leksjon endrer bare visningen i nettleseren. Gruppe og status slår Canvas' egne
// filtre av og på (Canvas husker valget, som når læreren velger det selv).
// Sender ingenting ut. Finner den ikke det den trenger, vises ingenting og siden får være i fred.
(() => {
  const ID = 'tagfilter-boks';
  const SPOR = ['🔷', '🟦'];
  const OMRADER = [['👀', 'Lesing'], ['📝', 'Skriving'], ['💬', 'Muntlig'], ['📚', 'Lærestoff']];
  const IKKE_VURDERT = 'has-ungraded-submissions'; // Canvas' eget navn på filteret
  const valgteMerker = new Set();
  const valgteLeksjoner = new Set();
  let haddeValg = false;   // har menyen selv valgt ut oppgaver? Da må den også rydde etter seg.

  // ---------- Canvas' egen tabell (ligger inne i React; letes opp på nytt hvis den er byttet ut) ----------
  const fiber = (el) => { const k = Object.keys(el).find((n) => n.startsWith('__reactFiber$') || n.startsWith('__reactContainer$')); return k && el[k]; };
  let husket = null;
  function finnTabell() {
    if (husket && husket.gradebookGrid && husket.gradebookGrid.grid && document.querySelector('#gradebook_grid')) return husket;
    husket = null;
    for (const el of document.querySelectorAll('#gradebook_wrapper, #gradebook_wrapper *')) {
      for (let f = fiber(el); f; f = f.return) {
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
      let f = fiber(el);
      if (!f) continue;
      while (f.return) f = f.return;
      rotter.add(f);
    }
    for (const rot of rotter) {
      const ko = [rot];
      while (ko.length) {
        const f = ko.pop();
        if (f.sibling) ko.push(f.sibling);
        if (f.child) ko.push(f.child);
        if (typeof f.type !== 'function' || f.stateNode) continue;
        for (let h = f.memoizedState, i = 0; h && typeof h === 'object' && 'memoizedState' in h && i < 100; h = h.next, i++) {
          if (typeof h.memoizedState === 'function' && RX.test(String(h.memoizedState))) return h.memoizedState;
        }
      }
    }
    return null;
  }

  // ---------- Hva er en oppgave merket med? Leser den LAGREDE tittelen, ikke det som vises. ----------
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
  // Venter på læreren = levert, men ikke satt til «Fullført» (eller gitt poeng) ennå.
  // Levert på nytt etter vurdering → venter igjen. Fritak og felt uten innlevering teller ikke.
  // «Ikke fullført» satt av læreren regnes som besvart, til eleven leverer på nytt.
  function venter(x) {
    if (!x || x.excused) return false;
    if (x.submitted_at && x.grade_matches_current_submission === false) return true;
    if ((x.rawGrade || x.grade) === 'complete') return false;
    return x.workflow_state === 'submitted' || x.workflow_state === 'pending_review'
      || (!!x.submitted_at && (x.grade == null || x.grade === ''));
  }

  // ---------- Canvas' egne filtre (gruppe og status) ----------
  const filtre = (g) => g.props.appliedFilters || [];
  const valgteGrupper = (g) => filtre(g).filter((f) => f.type === 'section').map((f) => String(f.value));
  const statusPå = (g) => filtre(g).some((f) => f.type === 'submissions' && f.value === IKKE_VURDERT);
  function settFilter(type, verdi) {
    const g = finnTabell();
    if (!g) return;
    const andre = filtre(g).filter((f) => f.type !== type);
    settFiltre(verdi === null ? andre : [...andre, { id: `tagfilter-${type}`, type, value: verdi, created_at: new Date().toISOString() }]);
    [100, 600, 1500].forEach((ms) => setTimeout(oppdater, ms));
  }

  // Canvas' statusfilter tar med for mye: oppgaver der noen i en ANNEN gruppe venter, og felt som er
  // «vurdert» uten karakter og uten innlevering. Behold bare oppgaver der noen i gruppen faktisk venter.
  function noenVenter(g, a, grupper) {
    return Object.values(g.students).some((s) =>
      (!grupper.length || (s.enrollments || []).some((e) => grupper.includes(String(e.course_section_id))))
      && venter(g.submissionStateMap.getSubmission(s.id, a.id)));
  }

  let sisteFilter = '';
  const filterNokkel = (g) => `${valgteGrupper(g)}|${statusPå(g)}|${g.props.isSubmissionDataLoaded}`;
  function bruk() {
    const g = finnTabell();
    if (!g) return;
    sisteFilter = filterNokkel(g);
    const grupper = valgteGrupper(g);
    const sjekkVenter = statusPå(g) && g.props.isSubmissionDataLoaded; // aldri på halvlastede data
    if (!valgteMerker.size && !valgteLeksjoner.size && !sjekkVenter) {
      // Ikke rør Canvas' eget oppgavesøk hvis menyen ikke har valgt noe.
      if (haddeValg) g.onFilterToAssignments([]);
      haddeValg = false;
    } else {
      haddeValg = true;
      const nr = {};
      moduler(g).forEach((m) => { nr[m.id] = modulNr(m.name); });
      const treff = Object.values(g.assignments)
        .filter((a) => !valgteMerker.size || valgteMerker.has(merke(a.name)))
        .filter((a) => !valgteLeksjoner.size || valgteLeksjoner.has(leksjon(a, nr)))
        .filter((a) => !sjekkVenter || noenVenter(g, a, grupper))
        .map((a) => a.id);
      // Tom liste betyr «vis alle» for Canvas – send en ID som ikke finnes når ingen passer.
      g.onFilterToAssignments(treff.length ? treff : ['ingen-treff']);
    }
    oppdater();
  }

  // ---------- Bygg menyen. Returnerer false når siden ikke er klar ennå. ----------
  let boks = null, oppdater = () => {}, tilpassNå = () => {}, settFiltre = null;
  function bygg() {
  const g0 = document.querySelector('#gradebook_grid') && finnTabell();
  const linje = document.getElementById('gradebook-toolbar-instui-nav');
  if (!g0 || !linje || g0.props.isModulesLoading || !Object.keys(g0.assignments || {}).length) return false;
  document.getElementById(ID)?.remove();
  document.getElementById(ID + '-stil')?.remove();

  settFiltre = finnSettFiltre();
  const leksjoner = [...new Set(moduler(g0).map((m) => modulNr(m.name)).filter(Boolean))].sort((a, b) => a - b);
  const alleSeksjoner = Object.values(g0.sections || {});
  const ekteGrupper = alleSeksjoner.filter((s) => /^\s*gruppe\b/i.test(s.name));
  const seksjoner = !settFiltre ? [] : ekteGrupper.length ? ekteGrupper : alleSeksjoner.length > 1 ? alleSeksjoner : [];
  const kortNavn = (s) => (ekteGrupper.length ? s.name.replace(/^\s*gruppe\s*/i, '').toUpperCase() : '') || s.name;

  // ---------- Byggeklosser ----------
  const el = (tag, klasse, ...barn) => { const e = document.createElement(tag); if (klasse) e.className = klasse; e.append(...barn); return e; };
  function knapp(tekst, hjelp, klikk, type, verdi) {
    const b = el('button', '', tekst);
    b.type = 'button'; b.title = hjelp; b.setAttribute('aria-label', hjelp);
    if (type) { b.dataset.type = type; b.dataset.verdi = verdi; }
    b.onclick = klikk;
    return b;
  }
  const veksle = (sett, v) => { sett.has(v) ? sett.delete(v) : sett.add(v); };
  const nullstill = {
    gruppe: () => settFilter('section', null),
    status: () => settFilter('submissions', null),
    spor: () => { valgteMerker.clear(); bruk(); },
    leksjon: () => { valgteLeksjoner.clear(); bruk(); },
  };
  function del(nokkel, navn, kolonner, barn) {
    const x = knapp('✕', `Nullstill ${navn.toLowerCase()}`, nullstill[nokkel]);
    x.classList.add('tf-x'); x.dataset.nullstill = nokkel;
    const rute = el('div', 'tf-rute', ...barn);
    rute.style.gridTemplateColumns = `repeat(${kolonner},auto)`;
    const d = el('div', `tf-del tf-${nokkel}`, el('div', 'tf-topp', navn, x), rute);
    d.setAttribute('role', 'group'); d.setAttribute('aria-label', navn);
    return d;
  }

  const teller = el('span', 'tf-teller');
  teller.setAttribute('role', 'status');
  const deler = el('div', 'tf-deler');
  if (seksjoner.length) {
    deler.append(del('gruppe', ekteGrupper.length ? 'Gruppe' : 'Seksjon', Math.ceil(seksjoner.length / 2), seksjoner.map((s) => {
      const id = String(s.id);
      return knapp(kortNavn(s), s.name, () => {
        const nå = valgteGrupper(finnTabell());
        settFilter('section', nå.length === 1 && nå[0] === id ? null : id);
      }, 'gruppe', id);
    })));
  }
  if (settFiltre) {
    deler.append(del('status', 'Status', 1, [
      knapp('Ikke vurdert', 'Levert, men ikke satt til Fullført ennå',
        () => settFilter('submissions', statusPå(finnTabell()) ? null : IKKE_VURDERT), 'status', '1'),
      teller,
    ]));
  }
  deler.append(del('spor', 'Spor', 5, SPOR.flatMap((s) => [
    knapp(s, `Hele raden: alle ${s}-oppgaver`, () => {
      const rad = OMRADER.map(([i]) => s + i);
      const på = rad.every((m) => valgteMerker.has(m));
      rad.forEach((m) => (på ? valgteMerker.delete(m) : valgteMerker.add(m)));
      bruk();
    }, 'rad', s),
    ...OMRADER.map(([i, navn]) => knapp(i, `${s}${i} ${navn}`, () => { veksle(valgteMerker, s + i); bruk(); }, 'merke', s + i)),
  ])));
  if (leksjoner.length) {
    deler.append(del('leksjon', 'Leksjon', Math.ceil(leksjoner.length / 2), leksjoner.map((n) =>
      knapp(String(n), `Leksjon ${n}`, () => { veksle(valgteLeksjoner, n); bruk(); }, 'leksjon', n))));
  }

  // Smal utgave: «Filter ▾» + valgene. Panelet legger seg OPPÅ siden, så ingenting hopper.
  const åpne = knapp('Filter ▾', 'Åpne filtrene', () => visPanel(panel.hidden));
  åpne.setAttribute('aria-expanded', 'false');
  const brikker = el('span', 'tf-brikker');
  const panel = el('div', 'tf-panel');
  panel.hidden = true;
  const smal = el('div', 'tf-smal', åpne, brikker, panel);
  function visPanel(vis) {
    panel.hidden = !vis;
    åpne.setAttribute('aria-expanded', vis);
    åpne.textContent = vis ? 'Filter ▴' : 'Filter ▾';
  }
  boks = el('div', '', deler, smal);
  const minBoks = boks;
  boks.id = ID;
  boks.setAttribute('role', 'group'); boks.setAttribute('aria-label', 'Filtrer vurderingsoversikten');
  boks.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { visPanel(false); åpne.focus(); } });
  const klikkUtenfor = (e) => { if (!minBoks.isConnected) document.removeEventListener('click', klikkUtenfor, true); else if (!panel.hidden && !minBoks.contains(e.target)) visPanel(false); };
  document.addEventListener('click', klikkUtenfor, true);

  // ---------- Vis hva som er valgt ----------
  const spenn = (tall) => {
    const ut = [];
    [...tall].sort((a, b) => a - b).forEach((n) => { const s = ut[ut.length - 1]; if (s && s[1] === n - 1) s[1] = n; else ut.push([n, n]); });
    return ut.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ');
  };
  let sisteBrikker = null;
  oppdater = () => {
    const g = finnTabell();
    if (!g || !minBoks.isConnected) return;
    // Gruppe/status kan være endret (også via Canvas' egen meny) – da må oppgavene velges på nytt.
    if (filterNokkel(g) !== sisteFilter) { bruk(); return; }
    const grupper = valgteGrupper(g), status = statusPå(g);
    boks.querySelectorAll('button[data-type]').forEach((b) => {
      const v = b.dataset.verdi;
      const på = { gruppe: () => grupper.includes(v), status: () => status, merke: () => valgteMerker.has(v),
        rad: () => OMRADER.every(([i]) => valgteMerker.has(v + i)), leksjon: () => valgteLeksjoner.has(+v) }[b.dataset.type]();
      b.setAttribute('aria-pressed', på);
    });
    const aktiv = { gruppe: grupper.length > 0, status, spor: valgteMerker.size > 0, leksjon: valgteLeksjoner.size > 0 };
    boks.querySelectorAll('[data-nullstill]').forEach((x) => { x.style.visibility = aktiv[x.dataset.nullstill] ? 'visible' : 'hidden'; });

    const kol = g.gradebookGrid.grid.getColumns().filter((k) => k.type === 'assignment').length;
    const rader = g.gradebookGrid.grid.getDataLength();
    const tekst = status && (!kol || !rader) ? 'Ingenting venter' : `${kol} oppg. · ${rader} elever`;
    if (teller.textContent !== tekst) teller.textContent = tekst;

    const tekster = {
      gruppe: aktiv.gruppe && grupper.map((id) => (g.sections[id] || {}).name || id).join(', '),
      status: aktiv.status && 'Ikke vurdert',
      spor: aktiv.spor && SPOR.map((s) => { const t = OMRADER.filter(([i]) => valgteMerker.has(s + i)).map(([i]) => i).join(''); return t && s + t; }).filter(Boolean).join(' '),
      leksjon: aktiv.leksjon && `L ${spenn(valgteLeksjoner)}`,
    };
    const nøkkel = JSON.stringify([tekster, tekst]);
    if (nøkkel !== sisteBrikker) {
      sisteBrikker = nøkkel;
      brikker.replaceChildren(...Object.keys(tekster).filter((k) => tekster[k]).map((k) =>
        el('span', 'tf-brikke', tekster[k], knapp('✕', `Fjern ${tekster[k]}`, nullstill[k]))), el('span', 'tf-teller', tekst));
    }
  };

  // ---------- Utseende ----------
  const stil = el('style');
  stil.id = ID + '-stil';
  stil.textContent = `
    #${ID}{min-width:0;font:13px/1 Lato,sans-serif;color:#2d3b45}
    #${ID}[data-modus=inne]{margin:0 16px 0 24px;flex:1 1 auto}
    #${ID}[data-modus=linje],#${ID}[data-modus=smal]{order:9;flex:0 0 100%;margin:10px 0 6px}
    #gradebook-toolbar-instui-nav.tf-bryt{flex-wrap:wrap;height:auto}
    #${ID} .tf-deler{display:flex;gap:20px;width:max-content}
    #${ID} .tf-topp{display:flex;align-items:center;justify-content:space-between;height:20px;margin-bottom:2px;font-size:12px;color:#586874}
    #${ID} .tf-rute{display:grid;gap:3px;grid-auto-rows:26px;justify-content:start}
    #${ID} button{box-sizing:border-box;height:26px;min-width:28px;padding:0 5px;margin:0;border:1px solid #c7cdd1;border-radius:5px;background:#fff;color:#2d3b45;font:inherit;cursor:pointer;white-space:nowrap}
    #${ID} button:hover{background:#f0f7fb}
    #${ID} button:focus-visible{outline:2px solid #0770a3;outline-offset:1px}
    #${ID} button[aria-pressed=true]{background:#cfe6f3;border-color:#0770a3;box-shadow:inset 0 0 0 1px #0770a3}
    #${ID} .tf-spor .tf-rute button{font-size:15px;min-width:34px}
    #${ID} button[data-type=rad]:not([aria-pressed=true]){border-color:transparent;background:transparent}
    #${ID} button[data-type=rad]:hover{background:#f0f7fb}
    #${ID} .tf-status .tf-rute button{padding:0 10px}
    #${ID} .tf-x{height:20px;min-width:22px;padding:0;border:0;background:transparent;color:#0770a3;visibility:hidden}
    #${ID} .tf-teller{min-width:128px;line-height:26px;font-size:12px;color:#586874;white-space:nowrap}
    #${ID} .tf-smal{display:none;position:relative;align-items:flex-start;gap:8px}
    #${ID}[data-modus=smal] .tf-smal{display:flex}
    #${ID} .tf-smal>button{height:30px;padding:0 10px;font-size:14px}
    #${ID} .tf-brikker{display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-height:30px}
    #${ID} .tf-brikke{display:inline-flex;align-items:center;height:26px;padding-left:10px;border-radius:13px;background:#cfe6f3;white-space:nowrap}
    #${ID} .tf-brikke button{height:26px;min-width:26px;padding:0;border:0;border-radius:13px;background:transparent}
    #${ID} .tf-panel{position:absolute;top:36px;left:0;z-index:50;box-sizing:border-box;max-width:100%;padding:10px 14px 14px;border:1px solid #c7cdd1;border-radius:8px;background:#fff;box-shadow:0 6px 18px rgba(45,59,69,.18)}
    #${ID} .tf-panel[hidden]{display:none}
    #${ID} .tf-panel .tf-deler{flex-wrap:wrap;width:auto;gap:12px 20px}`;
  document.head.append(stil);

  // ---------- Velg utgave etter plassen menyen faktisk har ----------
  const tilHoyre = document.getElementById('gradebook-actions');
  linje.insertBefore(boks, tilHoyre && tilHoyre.parentElement === linje ? tilHoyre : null);
  let trenger = 0, sisteBredde = -1;
  function tilpass() {
    const bredde = linje.clientWidth;
    if (!minBoks.isConnected || !bredde || bredde === sisteBredde) return;
    sisteBredde = bredde;
    const naboer = [...linje.children].filter((n) => n !== boks);
    // Naboenes innhold, ikke boksene deres – de kan være strukket ut.
    const naboBredde = naboer.reduce((sum, n) => {
      const r = [...n.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((x) => x.width);
      return sum + (r.length ? Math.max(...r.map((x) => x.right)) - Math.min(...r.map((x) => x.left)) : 0);
    }, 0);
    const modus = trenger + naboBredde + 80 <= bredde ? 'inne' : trenger <= bredde ? 'linje' : 'smal';
    if (modus === boks.dataset.modus) return;
    boks.dataset.modus = modus;
    linje.classList.toggle('tf-bryt', modus !== 'inne');
    if (modus === 'smal') panel.append(deler); else { visPanel(false); boks.prepend(deler); }
    window.dispatchEvent(new Event('resize')); // Canvas regner ut tabellhøyden på nytt
  }
  boks.dataset.modus = 'linje';
  bruk();
  trenger = Math.ceil(deler.getBoundingClientRect().width);
  boks.dataset.modus = '';
  tilpass();
  const maaler = new ResizeObserver(() => { if (minBoks.isConnected) setTimeout(tilpass, 0); else maaler.disconnect(); });
  maaler.observe(linje);
  tilpassNå = tilpass;
  return true;
  }

  // ---------- Vis, skjul og hold ved like ----------
  function fjern() {
    // Rydd spor- og leksjonsvalg, ellers ville oppgaver vært skjult uten en meny å slå dem på med.
    valgteMerker.clear(); valgteLeksjoner.clear();
    try { const g = finnTabell(); if (g && haddeValg) g.onFilterToAssignments([]); } catch (_) { /* siden er borte */ }
    haddeValg = false;
    document.getElementById(ID)?.remove();
    document.getElementById(ID + '-stil')?.remove();
    document.getElementById('gradebook-toolbar-instui-nav')?.classList.remove('tf-bryt');
    boks = null;
  }
  const skalVises = () => document.documentElement.dataset.tagfilter === 'vis'; // settes av bro.js
  let feil = 0;
  function puls() {
    if (feil >= 3) return; // Canvas er trolig endret: gi opp stille
    try {
      if (!skalVises()) { if (boks) { fjern(); window.dispatchEvent(new Event('resize')); } return; }
      if (boks && boks.isConnected) { oppdater(); tilpassNå(); }
      else bygg();
    } catch (e) {
      feil++;
      console.warn('[Tagfilter] stoppet:', e && e.message);
      fjern();
    }
  }
  // Canvas laster elevene i puljer, og filtre kan endres utenom menyen – hold visningen fersk.
  setInterval(puls, 1500);
  new MutationObserver(puls).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tagfilter'] });
  puls();
})();
