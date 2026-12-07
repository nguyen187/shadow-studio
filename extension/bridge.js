// Runs on the Shadow Studio page (localhost or GitHub Pages). Passes transcript requests to the extension.
document.documentElement.dataset.ssExt = '1';
document.documentElement.dataset.ssExtV = chrome.runtime.getManifest().version;
window.addEventListener('message', e => {
  const d = e.data;
  if (e.source !== window || !d || d.type !== 'ss-ext-get' || !/^[\w-]{11}$/.test(d.id)) return;
  chrome.runtime.sendMessage({ type: 'get', id: d.id }, res => {
    const r = chrome.runtime.lastError ? { error: chrome.runtime.lastError.message } : (res || { error: 'no response' });
    window.postMessage({ type: 'ss-ext-result', id: d.id, text: r.text || '', title: r.title || '', error: r.error || '' }, location.origin);
  });
});
window.postMessage({ type: 'ss-ext-ready' }, location.origin);
