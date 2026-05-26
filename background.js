import { ConfigManager } from './lib/config.js';
import { Translator } from './lib/translator.js';
import { FreeServiceType } from './lib/free-service.js';

let translator = null;
let configManager = null;

async function initTranslator() {
  const settings = await chrome.storage.sync.get([
    'targetLanguage',
    'freeServiceType',
    'configFilePath'
  ]);

  const localSettings = await chrome.storage.local.get(['configContent']);

  let aiConfig = null;
  if (localSettings.configContent) {
    try {
      configManager = new ConfigManager();
      configManager.parseYaml(localSettings.configContent);
      const profile = configManager.getActiveProfile();
      if (profile) {
        configManager.validateProfile(profile);
        aiConfig = profile;
      }
    } catch (e) {
      console.error('Failed to load AI config:', e);
    }
  }

  translator = new Translator({
    aiConfig,
    freeServiceType: settings.freeServiceType || FreeServiceType.GOOGLE
  });

  return translator;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (!translator) {
        await initTranslator();
      }

      switch (message.type) {
        case 'translate': {
          const result = await translator.translate(message.text, message.targetLang);
          sendResponse({ success: true, translation: result });
          break;
        }

        case 'translateBatch': {
          const results = await translator.translateBatch(message.texts, message.targetLang);
          sendResponse({ success: true, translations: results });
          break;
        }

        case 'getStatus': {
          sendResponse({
            success: true,
            hasAIService: translator.hasAIService(),
            serviceName: translator.getServiceName()
          });
          break;
        }

        case 'reloadConfig': {
          await initTranslator();
          sendResponse({ success: true });
          break;
        }

        default:
          sendResponse({ success: false, error: 'Unknown message type' });
      }
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  })();

  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  switch (command) {
    case 'translate-selection':
      chrome.tabs.sendMessage(tab.id, { type: 'translateSelection' });
      break;
    case 'translate-page':
      chrome.tabs.sendMessage(tab.id, { type: 'translatePage' });
      break;
  }
});

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.storage.sync.set({
    targetLanguage: 'zh-CN',
    freeServiceType: FreeServiceType.GOOGLE
  });

  await initTranslator();
});

chrome.runtime.onStartup.addListener(async () => {
  await initTranslator();
});
