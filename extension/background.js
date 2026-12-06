// Opens the YouTube video in a background tab, reads the transcript panel the page shows, closes the tab.
chrome.runtime.onMessage.addListener((m, sender, send) => {
  if (!m || m.type !== 'get' || !/^[\w-]{11}$/.test(m.id)) return;
  getTranscript(m.id).then(send, err => send({ error: String((err && err.message) || err) }));
  return true; // answer asynchronously
});

const running = new Map(); // one fetch per video at a time
function getTranscript(id) {
  if (!running.has(id)) running.set(id, fetchOnce(id).finally(() => running.delete(id)));
  return running.get(id);
}

async function fetchOnce(id) {
  const tab = await chrome.tabs.create({ url: 'https://www.youtube.com/watch?v=' + id, active: false });
  try {
    await chrome.tabs.update(tab.id, { muted: true });
    await loaded(tab.id);
    const run = chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readTranscript });
    const limit = new Promise((_, no) => setTimeout(() => no(new Error('YouTube phản hồi quá lâu, thử lại sau.')), 40000));
    const [r] = await Promise.race([run, limit]);
    return r && r.result ? r.result : { error: 'Không đọc được trang YouTube.' };
  } finally {
    chrome.tabs.remove(tab.id).catch(() => {});
  }
}

function loaded(tabId) {
  return new Promise(resolve => {
    const done = () => { chrome.tabs.onUpdated.removeListener(on); clearTimeout(t); resolve(); };
    const on = (id, info) => { if (id === tabId && info.status === 'complete') done(); };
    const t = setTimeout(done, 20000);
    chrome.tabs.onUpdated.addListener(on);
    chrome.tabs.get(tabId).then(t2 => { if (t2.status === 'complete') done(); }, done);
  });
}

// Injected into the YouTube page.
async function readTranscript() {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const pause = () => { const v = document.querySelector('video'); if (v) { v.muted = true; v.pause(); } };
  const read = () => {
    const out = [];
    for (const r of document.querySelectorAll('transcript-segment-view-model, ytd-transcript-segment-renderer')) {
      const ts = r.querySelector('.segment-timestamp, [class*="Timestamp"]:not([class*="A11y"])');
      const tx = r.querySelector('.segment-text, .ytAttributedStringHost, [role="text"]');
      const t = ts && ts.textContent.trim(), x = tx && tx.textContent.replace(/\s+/g, ' ').trim();
      if (t && x && /^\d+(:\d\d)+$/.test(t)) out.push(t + '\n' + x);
    }
    return out.join('\n');
  };
  const findBtn = () =>
    document.querySelector('ytd-video-description-transcript-section-renderer button') ||
    [...document.querySelectorAll('button')].find(b => /^(show transcript|hiện bản chép lời)$/i.test((b.getAttribute('aria-label') || b.textContent || '').trim()));
  const title = () => document.title.replace(/^\(\d+\)\s*/, '').replace(/ - YouTube$/, '');

  // deadlines in real time: timers in a hidden tab run slower than asked
  let text = read(), btn = null, until = Date.now() + 12000;
  while (!text && !(btn = findBtn()) && Date.now() < until) { pause(); await sleep(250); text = read(); }
  if (!text) {
    if (!btn) return { error: 'Video này không có transcript trên YouTube.' };
    btn.click();
    until = Date.now() + 12000;
    while (!(text = read()) && Date.now() < until) { pause(); await sleep(250); }
    await sleep(400); text = read();
  }
  pause();
  return text ? { text, title: title() } : { error: 'Không đọc được transcript, thử lại sau.' };
}
