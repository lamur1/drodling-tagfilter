const boks = document.getElementById('vis');
chrome.storage.local.get({ vis: true }, (d) => { boks.checked = d.vis; });
boks.addEventListener('change', () => chrome.storage.local.set({ vis: boks.checked }));
document.getElementById('versjon').textContent = 'Versjon ' + chrome.runtime.getManifest().version;
