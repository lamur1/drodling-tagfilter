// bro.js – forteller meny.js om menyen skal vises. Leser bare utvidelsens eget vis/skjul-valg.
(() => {
  const sett = (vis) => { document.documentElement.dataset.tagfilter = vis === false ? 'skjul' : 'vis'; };
  chrome.storage.local.get({ vis: true }, (d) => sett(d.vis));
  chrome.storage.onChanged.addListener((e, omrade) => { if (omrade === 'local' && e.vis) sett(e.vis.newValue); });
})();
