// meny.js – Tagfilter i Canvas' vurderingsoversikt.
// Kjører i sidens egen verden (world: MAIN), for bare der kan vi nå Canvas' tabell.
// Rekkefølge: Gruppe → Status → Spor → Leksjon → Oppgavegruppe, med egen ✕ (nullstill) for hver del.
// Menyen ligger ALLTID mellom «Vurderingsoversikt» og knappene til høyre (Importer), og flyter fritt:
// den skyver aldri på resten av siden. Blir det trangere, velges neste trinn (data-steg):
//   0 full størrelse → 1 litt tettere → 2 minste størrelse (24 px, må kunne treffes)
//   → 3 leksjonene bak en knapp → smal: «Filter ▾» + det som er valgt
//   → topp: som smal, men i den tomme stripen OVER linjen, når det ikke er rom ved siden av overskriften
// Spor og leksjon endrer bare visningen i nettleseren. Gruppe og status slår Canvas' egne
// filtre av og på (Canvas husker valget, som når læreren velger det selv).
// Sender ingenting ut. Finner den ikke det den trenger, vises ingenting og siden får være i fred.
(() => {
  const ID = 'tagfilter-boks';
  const SPOR = ['🔷', '🟦'];
  // Samme rekkefølge som «Spor:»-linjen i Læringslupas hovervindu.
  const OMRADER = [['📝', 'Skriving'], ['💬', 'Muntlig'], ['👀', 'Lesing'], ['📚', 'Lærestoff']];
  const IKKE_VURDERT = 'has-ungraded-submissions'; // Canvas' eget navn på filteret
  const valgteMerker = new Set();
  const valgteLeksjoner = new Set();
  const valgteOppgrupper = new Set(); // nøkler fra oppgruppe()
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
    // Kjennetegn: en kort funksjon med ett argument som bare lagrer det som appliedFilters.
    // Skrivemåten kan variere mellom Canvas-versjoner (x=>{s({appliedFilters:x})}, x=>s({…}), function(x){…}).
    const erSetter = (fn) => {
      if (typeof fn !== 'function' || fn.length !== 1) return false;
      const t = String(fn);
      const navn = t.length < 160 && (t.match(/^(?:function\s*\w*\s*)?\(?\s*([\w$]+)/) || [])[1];
      return !!navn && (t.match(/\w+\s*:/g) || []).length === 1 && new RegExp(`\\bappliedFilters:\\s*${navn.replace(/\$/g, '\\$')}\\s*\\}`).test(t);
    };
    const rotter = new Set();
    for (const el of document.querySelectorAll('#gradebook_wrapper *')) {
      let f = fiber(el);
      if (!f) continue;
      while (f.return) f = f.return;
      // React har to utgaver av treet; bare «current» er sikkert oppdatert.
      rotter.add((f.stateNode && f.stateNode.current) || f);
    }
    for (const rot of rotter) {
      const ko = [rot];
      while (ko.length) {
        const f = ko.pop();
        if (f.sibling) ko.push(f.sibling);
        if (f.child) ko.push(f.child);
        if (typeof f.type !== 'function' || f.stateNode) continue;
        for (let h = f.memoizedState, i = 0; h && typeof h === 'object' && 'memoizedState' in h && i < 100; h = h.next, i++) {
          if (erSetter(h.memoizedState)) return h.memoizedState;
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
  // Fag uten difftag: ingen oppgaver har spor-ikon i tittelen → «Spor» vises ikke i menyen.
  const harSpor = (g) => Object.values(g.assignments || {}).some((a) => merke(a.name));
  const moduler = (g) => (g.props.modules && g.props.modules.length ? g.props.modules : (g.state && g.state.modules) || []);
  const modulNr = (navn) => { const m = (navn || '').match(/^\s*Leksjon\s*(\d+)\b/i); return m ? +m[1] : null; };
  function leksjon(a, nrForModul) {
    const m = (a.name || '').replace(/^[^\p{L}\d]*/u, '').match(/^L(?:eksjon)?\s*(\d+)(?!\d)/i);
    if (m) return +m[1];
    return (a.module_ids || []).map((id) => nrForModul[id]).find(Boolean) || null;
  }
  // Oppgavegruppe = lærernes egen inndeling på siden «Oppgaver». Spor-ikonet foran navnet tas bort, og grupper
  // med samme navn slås sammen («🔷 Selvrettende» + «🟦 Selvrettende» + «Selvrettende»). Sporet velges i «Spor».
  function oppgruppe(g, a) {
    const gr = (g.assignmentGroups || {})[a.assignment_group_id];
    if (!gr || !gr.name) return null;
    const navn = gr.name.replace(/\uFE0F/g, '').replace(/^[\s🔷🔹🔵🟦]+/u, '').trim() || gr.name.trim();
    return { nokkel: navn.toLowerCase(), navn, plass: gr.position || 0 };
  }
  // Bare grupper med oppgaver læreren kan se. Tomme grupper og grupper med bare upubliserte oppgaver er ute.
  function oppgruppeListe(g) {
    const ut = new Map();
    Object.values(g.assignments || {})
      .filter((a) => ['SubmissionTypes', 'PublishedStatus', 'SuppressStatus'].every((n) => typeof g[`filterAssignmentBy${n}`] !== 'function' || g[`filterAssignmentBy${n}`](a)))
      .forEach((a) => {
        const o = oppgruppe(g, a);
        if (o && (!ut.has(o.nokkel) || o.plass < ut.get(o.nokkel).plass)) ut.set(o.nokkel, o);
      });
    return [...ut.values()].sort((a, b) => a.plass - b.plass);
  }
  // Endres denne, må menyen bygges på nytt (oppgavene kom til etter at menyen ble laget).
  const signatur = (g) => `${harSpor(g)}|${oppgruppeListe(g).map((o) => o.nokkel).join('|')}`;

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
  // verdier = liste; tom liste = filteret av. Flere grupper = ett filter per gruppe, slik Canvas selv gjør det.
  function settFilter(type, verdier) {
    const g = finnTabell();
    if (!g) return;
    const andre = filtre(g).filter((f) => f.type !== type);
    settFiltre([...andre, ...verdier.map((v) => ({ id: `tagfilter-${type}-${v}`, type, value: v, created_at: new Date().toISOString() }))]);
    [100, 600, 1500].forEach((ms) => setTimeout(oppdater, ms));
  }

  // Canvas' statusfilter tar med for mye: oppgaver der noen i en ANNEN gruppe venter, og felt som er
  // «vurdert» uten karakter og uten innlevering. Behold bare oppgaver der noen i gruppen faktisk venter.
  function noenVenter(g, a, grupper) {
    return Object.values(g.students).some((s) =>
      (!grupper.length || (s.enrollments || []).some((e) => grupper.includes(String(e.course_section_id))))
      && venter(g.submissionStateMap.getSubmission(s.id, a.id)));
  }

  // Canvas henter elever og innleveringer i puljer (ca. 12 s i et stort fag). Tall før det er ferdig, er feil.
  const ferdigLastet = (g) => g.props.isStudentDataLoaded !== false && g.props.isSubmissionDataLoaded !== false;

  // Oppgavene Canvas ville vist uten menyens utvalg og uten statusfilteret (upubliserte o.l. er ute).
  // Bruker Canvas' egne delregler; mangler en av dem, hoppes den over.
  const CANVAS_REGLER = ['SubmissionTypes', 'PublishedStatus', 'SuppressStatus', 'AssignmentGroup', 'GradingPeriod', 'Module', 'StartDate', 'EndDate']
    .map((n) => `filterAssignmentBy${n}`);
  const synligeOppgaver = (g) => Object.values(g.assignments)
    .filter((a) => CANVAS_REGLER.every((n) => typeof g[n] !== 'function' || g[n](a)));

  // Per synlig oppgave: spor, leksjon og hvor mange leveringer som venter i de valgte gruppene.
  function oversikt(g) {
    const nr = {};
    moduler(g).forEach((m) => { nr[m.id] = modulNr(m.name); });
    const grupper = valgteGrupper(g);
    const elever = Object.values(g.students).filter((s) =>
      !grupper.length || (s.enrollments || []).some((e) => grupper.includes(String(e.course_section_id))));
    return synligeOppgaver(g).map((a) => ({
      merke: merke(a.name),
      leksjon: leksjon(a, nr),
      oppgruppe: (oppgruppe(g, a) || {}).nokkel,
      venter: elever.reduce((n, s) => n + (venter(g.submissionStateMap.getSubmission(s.id, a.id)) ? 1 : 0), 0),
    }));
  }

  let sisteFilter = '';
  const filterNokkel = (g) => `${valgteGrupper(g)}|${statusPå(g)}|${g.props.isSubmissionDataLoaded}`;
  function bruk() {
    const g = finnTabell();
    if (!g) return;
    sisteFilter = filterNokkel(g);
    const grupper = valgteGrupper(g);
    const sjekkVenter = statusPå(g) && g.props.isSubmissionDataLoaded; // aldri på halvlastede data
    if (!valgteMerker.size && !valgteLeksjoner.size && !valgteOppgrupper.size && !sjekkVenter) {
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
        .filter((a) => !valgteOppgrupper.size || valgteOppgrupper.has((oppgruppe(g, a) || {}).nokkel))
        .filter((a) => !sjekkVenter || noenVenter(g, a, grupper))
        .map((a) => a.id);
      // Tom liste betyr «vis alle» for Canvas – send en ID som ikke finnes når ingen passer.
      g.onFilterToAssignments(treff.length ? treff : ['ingen-treff']);
    }
    oppdater();
  }

  // ---------- Bygg menyen. Returnerer false når siden ikke er klar ennå. ----------
  let bygdMed = '';
  let boks = null, oppdater = () => {}, tilpassNå = () => {}, settFiltre = null;
  function bygg() {
  const g0 = document.querySelector('#gradebook_grid') && finnTabell();
  const linje = document.getElementById('gradebook-toolbar-instui-nav');
  if (!g0 || !linje || g0.props.isModulesLoading || !Object.keys(g0.assignments || {}).length) return false;
  document.getElementById(ID)?.remove();
  document.getElementById(ID + '-stil')?.remove();

  settFiltre = finnSettFiltre();
  bygdMed = signatur(g0);
  const bygdMedSpor = harSpor(g0);
  const oppgrupper = oppgruppeListe(g0);
  [...valgteOppgrupper].forEach((k) => { if (!oppgrupper.some((o) => o.nokkel === k)) valgteOppgrupper.delete(k); });
  if (!bygdMedSpor) valgteMerker.clear();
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
    gruppe: () => settFilter('section', []),
    status: () => settFilter('submissions', []),
    spor: () => { valgteMerker.clear(); bruk(); },
    leksjon: () => { valgteLeksjoner.clear(); bruk(); },
    oppgavegruppe: () => { valgteOppgrupper.clear(); bruk(); },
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

  // Nedtrekk: en knapp som åpner innholdet i en del oppå siden. Bare ett er åpent om gangen.
  const nedtrekk = [];
  function visNedtrekk(d) {
    nedtrekk.forEach((n) => { n.classList.toggle('tf-apen', n === d); n.querySelector('.tf-velg').setAttribute('aria-expanded', n === d); });
  }
  function lagNedtrekk(d, hjelp) {
    const b = knapp('Alle ▾', hjelp, () => visNedtrekk(d.classList.contains('tf-apen') ? null : d));
    b.classList.add('tf-velg'); b.setAttribute('aria-expanded', 'false');
    d.insertBefore(b, d.lastElementChild);
    nedtrekk.push(d);
  }
  const teller = el('span', 'tf-teller');
  teller.setAttribute('role', 'status');
  const deler = el('div', 'tf-deler');
  if (seksjoner.length) {
    deler.append(del('gruppe', ekteGrupper.length ? 'Gruppe' : 'Seksjon', Math.ceil(seksjoner.length / 2), seksjoner.map((s) => {
      const id = String(s.id);
      return knapp(kortNavn(s), s.name, () => {
        // Hver bokstav slås av og på for seg. Tillater ikke Canvas flervalg, byttes gruppen i stedet.
        const g = finnTabell(), nå = valgteGrupper(g);
        const flere = g.options && g.options.multiselect_gradebook_filters_enabled;
        settFilter('section', nå.includes(id) ? nå.filter((v) => v !== id) : flere ? [...nå, id] : [id]);
      }, 'gruppe', id);
    })));
  }
  if (settFiltre) {
    deler.append(del('status', 'Status', 1, [
      knapp('Å vurdere', 'Levert, men ikke satt til Fullført ennå',
        () => settFilter('submissions', statusPå(finnTabell()) ? [] : [IKKE_VURDERT]), 'status', '1'),
      teller,
    ]));
  }
  if (bygdMedSpor) deler.append(del('spor', 'Spor', 5, SPOR.flatMap((s) => [
    knapp(s, `Hele raden: alle ${s}-oppgaver`, () => {
      const rad = OMRADER.map(([i]) => s + i);
      const på = rad.every((m) => valgteMerker.has(m));
      rad.forEach((m) => (på ? valgteMerker.delete(m) : valgteMerker.add(m)));
      bruk();
    }, 'rad', s),
    ...OMRADER.map(([i, navn]) => knapp(i, `${s}${i} ${navn}`, () => { veksle(valgteMerker, s + i); bruk(); }, 'merke', s + i)),
  ])));
  if (leksjoner.length) {
    const d = del('leksjon', 'Leksjon', Math.ceil(leksjoner.length / 2), leksjoner.map((n) =>
      knapp(String(n), `Leksjon ${n}`, () => { veksle(valgteLeksjoner, n); bruk(); }, 'leksjon', n)));
    lagNedtrekk(d, 'Velg leksjon'); // knappen vises bare når det er trangt
    deler.append(d);
  }
  if (oppgrupper.length > 1) {
    const d = del('oppgavegruppe', 'Oppgavegruppe', 1, oppgrupper.map((o) => {
      const b = knapp('', o.navn, () => { veksle(valgteOppgrupper, o.nokkel); bruk(); }, 'oppgruppe', o.nokkel);
      b.append(el('span', '', o.navn), el('span', 'tf-antall'));
      return b;
    }));
    lagNedtrekk(d, 'Velg oppgavegruppe');
    deler.append(d);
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
  boks.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; visNedtrekk(null); if (!panel.hidden) { visPanel(false); åpne.focus(); } });
  const klikkUtenfor = (e) => { if (!minBoks.isConnected) document.removeEventListener('click', klikkUtenfor, true); else {
    if (!panel.hidden && !minBoks.contains(e.target)) visPanel(false);
    if (!nedtrekk.some((d) => d.contains(e.target))) visNedtrekk(null);
  } };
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
        rad: () => OMRADER.every(([i]) => valgteMerker.has(v + i)), leksjon: () => valgteLeksjoner.has(+v), oppgruppe: () => valgteOppgrupper.has(v) }[b.dataset.type]();
      b.setAttribute('aria-pressed', på);
    });
    const aktiv = { gruppe: grupper.length > 0, status, spor: valgteMerker.size > 0, leksjon: valgteLeksjoner.size > 0, oppgavegruppe: valgteOppgrupper.size > 0 };
    boks.querySelectorAll('[data-nullstill]').forEach((x) => { x.style.visibility = aktiv[x.dataset.nullstill] ? 'visible' : 'hidden'; });

    const kol = g.gradebookGrid.grid.getColumns().filter((k) => k.type === 'assignment').length;
    const rader = g.gradebookGrid.grid.getDataLength();
    const lastet = ferdigLastet(g);
    // Antall som venter (i valgte grupper), og hvilke knapper som ikke gir treff med det som ellers er valgt.
    const oppgaver = oversikt(g);
    const antall = oppgaver.reduce((n, o) => n + o.venter, 0);
    const tekst = !lastet ? 'Laster …' : status && (!kol || !rader) ? 'Ingen å vurdere'
      : kol >= oppgaver.length ? `Viser alle ${kol} oppg.` : `Viser ${kol} av ${oppgaver.length} oppg.`;
    // «Viser» skjules når det er trangt (trinn 2 og 3): «17 av 95 oppg.»
    if (teller.textContent !== tekst) {
      const m = tekst.match(/^(Viser )(.*)$/);
      teller.replaceChildren(...(m ? [el('span', 'tf-viser', m[1]), m[2]] : [tekst]));
      teller.title = m ? tekst.replace('oppg.', 'oppgaver') : '';
    }
    const statusKnapp = boks.querySelector('button[data-type=status]');
    if (statusKnapp) {
      const t = lastet ? `Å vurdere · ${antall}` : 'Å vurdere';
      if (statusKnapp.textContent !== t) {
        statusKnapp.textContent = t;
        const hjelp = lastet ? `${antall} ${antall === 1 ? 'levering' : 'leveringer'} venter: levert, men ikke satt til Fullført ennå` : 'Teller innleveringer …';
        statusKnapp.title = hjelp; statusKnapp.setAttribute('aria-label', `Å vurdere. ${hjelp}`);
      }
    }
    const aktuelle = status && lastet ? oppgaver.filter((o) => o.venter) : oppgaver;
    // Oppgavene som er igjen med alt som er valgt, bortsett fra i delen knappen selv hører til.
    const uten = (del) => aktuelle.filter((o) => (del === 'spor' || !valgteMerker.size || valgteMerker.has(o.merke))
      && (del === 'leksjon' || !valgteLeksjoner.size || valgteLeksjoner.has(o.leksjon))
      && (del === 'oppgruppe' || !valgteOppgrupper.size || valgteOppgrupper.has(o.oppgruppe)));
    const forSpor = uten('spor'), forLeksjon = uten('leksjon'), forOppgruppe = uten('oppgruppe');
    boks.querySelectorAll('button[data-type=merke],button[data-type=rad],button[data-type=leksjon],button[data-type=oppgruppe]').forEach((b) => {
      const v = b.dataset.verdi, type = b.dataset.type;
      const n = type === 'leksjon' ? forLeksjon.filter((o) => o.leksjon === +v).length
        : type === 'oppgruppe' ? forOppgruppe.filter((o) => o.oppgruppe === v).length
        : forSpor.filter((o) => o.merke && (type === 'rad' ? o.merke.startsWith(v) : o.merke === v)).length;
      const treff = n > 0;
      if (type === 'oppgruppe' && b.lastElementChild.textContent !== String(n)) b.lastElementChild.textContent = n;
      b.classList.toggle('tf-tom', !treff && b.getAttribute('aria-pressed') !== 'true');
      const navn = b.dataset.navn || (b.dataset.navn = b.title);
      const hjelp = treff ? navn : `${navn} – ingen treff`;
      if (b.title !== hjelp) { b.title = hjelp; b.setAttribute('aria-label', hjelp); }
    });

    const valgteNavn = oppgrupper.filter((o) => valgteOppgrupper.has(o.nokkel)).map((o) => o.navn);
    const oppgTekst = valgteNavn.length > 1 ? `${valgteNavn.length} valgt` : valgteNavn[0];
    nedtrekk.forEach((d) => {
      const erLeksjon = d.classList.contains('tf-leksjon'), på = erLeksjon ? aktiv.leksjon : aktiv.oppgavegruppe;
      const b = d.querySelector('.tf-velg'), t = (på ? (erLeksjon ? spenn(valgteLeksjoner) : oppgTekst) : 'Alle') + ' ▾';
      if (b.textContent !== t) b.textContent = t;
      b.classList.toggle('tf-valgt', på);
    });
    const tekster = {
      gruppe: aktiv.gruppe && (ekteGrupper.length ? 'Gruppe ' : '') + seksjoner.filter((s) => grupper.includes(String(s.id))).map(kortNavn).join(', '),
      status: aktiv.status && 'Å vurdere',
      spor: aktiv.spor && SPOR.map((s) => { const t = OMRADER.filter(([i]) => valgteMerker.has(s + i)).map(([i]) => i).join(''); return t && s + t; }).filter(Boolean).join(' '),
      leksjon: aktiv.leksjon && `L ${spenn(valgteLeksjoner)}`,
      oppgavegruppe: aktiv.oppgavegruppe && (valgteNavn.length > 1 ? `${valgteNavn.length} oppgavegrupper` : oppgTekst),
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
    #gradebook-toolbar-instui-nav{position:relative}
    #${ID}{--b:28px;--h:26px;--i:34px;--g:8px;--p:8px;--t:128px;--f:13px;position:absolute;bottom:3px;z-index:20;font:var(--f)/1 Lato,sans-serif;color:#2d3b45}
    #${ID}[data-steg="1"]{--b:26px;--h:25px;--i:30px;--g:7px;--p:7px;--t:118px}
    #${ID}[data-steg="2"],#${ID}[data-steg="3"]{--b:24px;--h:24px;--i:27px;--g:5px;--p:6px;--t:90px;--f:12px}
    #${ID} .tf-deler{display:flex;gap:var(--g);width:max-content}
    /* Lyse felt samler det som hører sammen. Nøytral grå med vilje: blått betyr bare «valgt». */
    #${ID} .tf-del{position:relative;box-sizing:border-box;padding:3px var(--p) 6px;border-radius:8px;background:#f3f5f7}
    #${ID} .tf-topp{display:flex;align-items:center;justify-content:space-between;height:17px;margin-bottom:2px;font-size:12px;color:#586874}
    #${ID} .tf-rute{display:grid;gap:3px;grid-auto-rows:var(--h);justify-content:start}
    #${ID} button{box-sizing:border-box;height:var(--h);min-width:var(--b);padding:0 3px;margin:0;border:1px solid #c7cdd1;border-radius:5px;background:#fff;color:#2d3b45;font:inherit;cursor:pointer;white-space:nowrap}
    #${ID} button:hover{background:#f0f7fb}
    #${ID} button:focus-visible{outline:2px solid #0770a3;outline-offset:1px}
    #${ID} button[aria-pressed=true],#${ID} .tf-valgt{background:#cfe6f3;border-color:#0770a3;box-shadow:inset 0 0 0 1px #0770a3}
    #${ID} button.tf-tom{color:#75808a;background:transparent;border-color:#dde2e6}
    #${ID} .tf-spor button.tf-tom{color:rgba(45,59,69,.32)}
    #${ID} .tf-spor .tf-rute button{font-size:15px;min-width:var(--i)}
    #${ID} button[data-type=rad]:not([aria-pressed=true]){border-color:transparent;background:transparent}
    #${ID} button[data-type=rad]:hover{background:#f0f7fb}
    #${ID} .tf-x{height:17px;min-width:22px;padding:0;border:0;background:transparent;color:#0770a3;visibility:hidden}
    #${ID} .tf-teller{min-width:var(--t);line-height:var(--h);font-size:12px;color:#586874;white-space:nowrap}
    #${ID}[data-steg="2"] .tf-teller,#${ID}[data-steg="3"] .tf-teller{font-size:11px}
    #${ID}[data-steg="2"] .tf-viser,#${ID}[data-steg="3"] .tf-viser{display:none}
    #${ID} .tf-teller::first-letter{text-transform:uppercase}
    #${ID}[data-steg="2"] .tf-rute,#${ID}[data-steg="3"] .tf-rute{gap:2px}
    #${ID} .tf-velg{display:none;width:74px;overflow:hidden;text-overflow:ellipsis}
    #${ID}[data-steg="3"] .tf-velg{display:block}
    #${ID} .tf-oppgavegruppe .tf-velg{display:block;width:128px;text-align:left;padding:0 8px}
    #${ID}[data-steg="1"] .tf-oppgavegruppe .tf-velg{width:112px}
    #${ID}[data-steg="2"] .tf-oppgavegruppe .tf-velg,#${ID}[data-steg="3"] .tf-oppgavegruppe .tf-velg{width:100px;padding:0 6px}
    #${ID}[data-steg="3"] .tf-leksjon .tf-rute,#${ID} .tf-oppgavegruppe .tf-rute{display:none;position:absolute;top:calc(27px + var(--h));right:0;padding:10px;border:1px solid #c7cdd1;border-radius:8px;background:#fff;box-shadow:0 6px 18px rgba(45,59,69,.18)}
    #${ID}[data-steg="3"] .tf-leksjon.tf-apen .tf-rute,#${ID} .tf-oppgavegruppe.tf-apen .tf-rute{display:grid}
    #${ID} .tf-oppgavegruppe .tf-rute button{display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;padding:0 9px}
    #${ID} .tf-oppgavegruppe .tf-rute{box-sizing:border-box;width:max-content;min-width:100%;grid-template-columns:1fr!important;justify-content:stretch}
    #${ID} .tf-oppgavegruppe .tf-rute button span:first-child{max-width:260px;overflow:hidden;text-overflow:ellipsis;line-height:1.4}
    #${ID} .tf-antall{flex:none;font-size:12px;color:#586874}
    #${ID} .tf-panel .tf-oppgavegruppe .tf-velg{display:none}
    #${ID} .tf-panel .tf-oppgavegruppe .tf-rute{display:flex;flex-wrap:wrap;position:static;width:auto;justify-content:flex-start;padding:0;border:0;box-shadow:none}
    #${ID} .tf-panel .tf-oppgavegruppe .tf-rute button{width:auto;height:26px;gap:8px}
    #${ID} .tf-smal{display:none;position:relative;align-items:center;gap:8px;height:56px}
    #${ID}[data-steg=smal] .tf-smal,#${ID}[data-steg=topp] .tf-smal{display:flex}
    #${ID}[data-steg=smal]{bottom:3px}
    #${ID}[data-steg=topp]{bottom:auto;top:-26px}
    #${ID}[data-steg=topp] .tf-smal{height:30px}
    #${ID} .tf-smal>button{flex:none;height:30px;padding:0 10px;font-size:14px}
    #${ID} .tf-brikker{display:flex;flex-wrap:wrap;gap:3px 6px;align-items:center;max-height:56px;overflow:hidden}
    #${ID} .tf-brikke{display:inline-flex;align-items:center;height:25px;padding-left:9px;border-radius:13px;background:#cfe6f3;white-space:nowrap}
    #${ID} .tf-brikke button{height:25px;min-width:24px;padding:0;border:0;border-radius:13px;background:transparent}
    #${ID} .tf-brikker .tf-teller{min-width:0;line-height:25px}
    #${ID} .tf-panel{position:absolute;top:60px;left:0;box-sizing:border-box;width:max-content;padding:10px 14px 14px;border:1px solid #c7cdd1;border-radius:8px;background:#fff;box-shadow:0 6px 18px rgba(45,59,69,.18)}
    #${ID}[data-steg=topp] .tf-brikker{flex-wrap:nowrap}
    #${ID}[data-steg=topp] .tf-panel{top:36px}
    #${ID} .tf-panel[hidden]{display:none}
    #${ID} .tf-panel .tf-deler{flex-wrap:wrap;width:auto;gap:8px}`;
  document.head.append(stil);

  // ---------- Legg menyen mellom «Vurderingsoversikt» og knappene til høyre ----------
  const LUFT_V = 16, LUFT_H = 10, MINST_SMAL = 330; // under dette får ikke «Filter ▾» + valgene plass på linjen
  linje.append(boks);
  bruk();
  const bredder = ['0', '1', '2', '3'].map((st) => { boks.dataset.steg = st; return Math.ceil(deler.getBoundingClientRect().width); });
  // Ytterkanten av knappene, ikke av boksene rundt – de kan være strukket ut.
  const kanter = (n) => {
    const k = n ? [...n.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((x) => x.width) : [];
    return k.length ? { v: Math.min(...k.map((x) => x.left)), h: Math.max(...k.map((x) => x.right)) } : null;
  };
  let sist = '';
  function tilpass() {
    const l = linje.getBoundingClientRect();
    if (!minBoks.isConnected || !l.width) return;
    const venstre = kanter(linje.querySelector('.gradebook-menus')), hoyre = kanter(document.getElementById('gradebook-actions'));
    const fra = (venstre ? venstre.h - l.left : 0) + LUFT_V;
    const plass = Math.floor((hoyre ? hoyre.v - l.left : l.width) - LUFT_H - fra);
    const nokkel = `${Math.round(fra)}|${plass}|${Math.round(l.width)}`;
    if (nokkel === sist) return;
    sist = nokkel;
    const i = bredder.findIndex((b) => b <= plass);
    const steg = i >= 0 ? String(i) : plass >= MINST_SMAL ? 'smal' : 'topp';
    const topp = steg === 'topp';
    minBoks.style.left = topp ? '0' : `${Math.round(fra)}px`;
    minBoks.style.width = topp ? '100%' : `${plass}px`;
    panel.style.maxWidth = `${Math.round(topp ? l.width : l.width - fra)}px`;
    if (steg === minBoks.dataset.steg) return;
    minBoks.dataset.steg = steg;
    visNedtrekk(null);
    if (steg === 'smal' || topp) panel.append(deler); else { visPanel(false); minBoks.prepend(deler); }
  }
  tilpass();
  const maaler = new ResizeObserver(() => { if (minBoks.isConnected) setTimeout(tilpass, 0); else maaler.disconnect(); });
  maaler.observe(linje);
  tilpassNå = tilpass;
  return true;
  }

  // ---------- Vis, skjul og hold ved like ----------
  function fjern() {
    // Rydd spor- og leksjonsvalg, ellers ville oppgaver vært skjult uten en meny å slå dem på med.
    valgteMerker.clear(); valgteLeksjoner.clear(); valgteOppgrupper.clear();
    try { const g = finnTabell(); if (g && haddeValg) g.onFilterToAssignments([]); } catch (_) { /* siden er borte */ }
    haddeValg = false;
    document.getElementById(ID)?.remove();
    document.getElementById(ID + '-stil')?.remove();
    boks = null;
  }
  const skalVises = () => document.documentElement.dataset.tagfilter === 'vis'; // settes av bro.js
  let feil = 0;
  let letinger = 0; // Canvas kan være uferdig når menyen bygges: let videre i ca. ett minutt, ellers mangler Gruppe og Status
  function puls() {
    if (feil >= 3) return; // Canvas er trolig endret: gi opp stille
    try {
      if (!skalVises()) { if (boks) fjern(); return; }
      const g = boks && boks.isConnected && finnTabell();
      // Bygg på nytt hvis oppgavene med spor-ikon først kom til (eller forsvant) etter at menyen ble laget.
      const fantSetter = g && !settFiltre && letinger++ < 40 && finnSettFiltre();
      if (g && !fantSetter && signatur(g) === bygdMed) { oppdater(); tilpassNå(); }
      else if (bygg() !== false && settFiltre) letinger = 0;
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
