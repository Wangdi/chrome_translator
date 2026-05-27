import { ConfigManager } from '../lib/config.js';

const configManager = new ConfigManager();

export async function loadSettings() {
  const settings = await chrome.storage.sync.get([
    'targetLanguage',
    'freeServiceType'
  ]);

  const localSettings = await chrome.storage.local.get([
    'configContent',
    'activeProfile'
  ]);

  document.getElementById('defaultTargetLang').value = settings.targetLanguage || 'zh-CN';
  document.getElementById('freeService').value = settings.freeServiceType || 'google';

  if (localSettings.configContent) {
    loadProfiles(localSettings.configContent, localSettings.activeProfile);
  }
}

export function loadProfiles(yamlContent, activeProfileName) {
  try {
    const config = configManager.parseYaml(yamlContent);

    const profileList = document.getElementById('profileList');
    const activeProfileSelect = document.getElementById('activeProfile');

    activeProfileSelect.innerHTML = '<option value="">-- Select a profile --</option>';

    profileList.innerHTML = '';
    config.profiles.forEach(profile => {
      const item = document.createElement('div');
      item.className = 'profile-item';
      item.textContent = `${profile.name} (${profile.model})`;
      profileList.appendChild(item);

      const option = document.createElement('option');
      option.value = profile.name;
      option.textContent = `${profile.name} (${profile.model})`;
      activeProfileSelect.appendChild(option);
    });

    if (activeProfileName) {
      activeProfileSelect.value = activeProfileName;
    } else if (config.active_profile) {
      activeProfileSelect.value = config.active_profile;
    }

    activeProfileSelect.disabled = false;

  } catch (e) {
    document.getElementById('profileList').innerHTML = `<div class="error">Error: ${e.message}</div>`;
  }
}

export async function saveSettings() {
  const targetLanguage = document.getElementById('defaultTargetLang').value;
  const freeServiceType = document.getElementById('freeService').value;
  const activeProfile = document.getElementById('activeProfile').value;

  await chrome.storage.sync.set({
    targetLanguage,
    freeServiceType
  });

  await chrome.storage.local.set({
    activeProfile
  });

  await chrome.runtime.sendMessage({ type: 'reloadConfig' });

  const status = document.getElementById('saveStatus');
  status.textContent = 'Saved!';
  setTimeout(() => { status.textContent = ''; }, 2000);
}

export async function pasteConfig() {
  const content = prompt('Paste your YAML config content:');
  if (content) {
    await chrome.storage.local.set({ configContent: content });
    loadProfiles(content, null);
  }
}

export async function init() {
  await loadSettings();

  document.getElementById('pasteConfigBtn').addEventListener('click', pasteConfig);
  document.getElementById('reloadConfigBtn').addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'reloadConfig' });
    location.reload();
  });
  document.getElementById('saveBtn').addEventListener('click', saveSettings);

  document.getElementById('configureShortcuts').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });
}

document.addEventListener('DOMContentLoaded', init);
