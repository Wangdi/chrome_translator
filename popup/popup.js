async function init() {
  const settings = await chrome.storage.sync.get(['targetLanguage']);
  const targetLangSelect = document.getElementById('targetLang');

  if (settings.targetLanguage) {
    targetLangSelect.value = settings.targetLanguage;
  }

  targetLangSelect.addEventListener('change', async () => {
    await chrome.storage.sync.set({ targetLanguage: targetLangSelect.value });
  });

  const response = await chrome.runtime.sendMessage({ type: 'getStatus' });
  document.getElementById('serviceName').textContent = response.serviceName;

  document.getElementById('translatePageBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { type: 'translatePage' });
    window.close();
  });

  document.getElementById('settingsLink').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') });
    window.close();
  });
}

document.addEventListener('DOMContentLoaded', init);
