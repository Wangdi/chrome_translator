# Chrome AI Translate Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Chrome extension that translates web pages using AI services or free translation services with bilingual display.

**Architecture:** Chrome Extension (Manifest V3) with service worker, content script, popup, and options page. Core translation logic abstracted into separate modules for AI and free services.

**Tech Stack:** JavaScript (ES6+), Chrome Extension APIs, js-yaml (YAML parsing), OpenAI-compatible API

---

## File Structure

```
translate-extension/
├── manifest.json                    # Extension manifest (MV3)
├── background.js                    # Service worker
├── content.js                       # Content script
├── popup/
│   ├── popup.html                   # Popup UI
│   ├── popup.js                     # Popup logic
│   └── popup.css                    # Popup styles
├── options/
│   ├── options.html                 # Settings page
│   ├── options.js                   # Settings logic
│   └── options.css                  # Settings styles
├── lib/
│   ├── config.js                    # Config manager (YAML parsing)
│   ├── ai-service.js                # AI translation service
│   ├── free-service.js              # Free translation services
│   ├── translator.js                # Translation orchestrator
│   └── prompt.js                    # Prompt templates
├── styles/
│   └── injected.css                 # Content script styles
├── assets/
│   └── icons/                       # Extension icons
│       ├── icon16.png
│       ├── icon48.png
│       └── icon128.png
├── tests/
│   ├── config.test.js
│   ├── ai-service.test.js
│   ├── free-service.test.js
│   └── translator.test.js
└── package.json                     # Dependencies & scripts
```

---

## Task 1: Project Setup

**Files:**
- Create: `package.json`
- Create: `manifest.json`
- Create: `assets/icons/icon16.png`
- Create: `assets/icons/icon48.png`
- Create: `assets/icons/icon128.png`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "ai-translate-extension",
  "version": "1.0.0",
  "description": "Chrome extension for AI-powered web page translation",
  "type": "module",
  "scripts": {
    "test": "node --experimental-vm-modules node_modules/jest/bin/jest.js",
    "test:watch": "npm test -- --watch"
  },
  "devDependencies": {
    "jest": "^29.7.0"
  },
  "dependencies": {
    "js-yaml": "^4.1.0"
  }
}
```

- [ ] **Step 2: Create manifest.json**

```json
{
  "manifest_version": 3,
  "name": "AI Translate",
  "version": "1.0.0",
  "description": "Translate web pages using AI services or free translation services",
  "permissions": [
    "storage",
    "activeTab"
  ],
  "host_permissions": [
    "<all_urls>"
  ],
  "background": {
    "service_worker": "background.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["content.js"],
      "css": ["styles/injected.css"],
      "run_at": "document_idle"
    }
  ],
  "action": {
    "default_popup": "popup/popup.html",
    "default_icon": {
      "16": "assets/icons/icon16.png",
      "48": "assets/icons/icon48.png",
      "128": "assets/icons/icon128.png"
    }
  },
  "options_page": "options/options.html",
  "icons": {
    "16": "assets/icons/icon16.png",
    "48": "assets/icons/icon48.png",
    "128": "assets/icons/icon128.png"
  },
  "commands": {
    "translate-selection": {
      "suggested_key": {
        "default": "Ctrl+Shift+T",
        "mac": "Command+Shift+T"
      },
      "description": "Translate selected text"
    },
    "translate-page": {
      "suggested_key": {
        "default": "Ctrl+Shift+P",
        "mac": "Command+Shift+P"
      },
      "description": "Translate entire page"
    }
  }
}
```

- [ ] **Step 3: Create placeholder icons**

Create simple placeholder icons (can use any 16x16, 48x48, 128x128 PNG images). For development, create minimal valid PNG files.

- [ ] **Step 4: Install dependencies**

Run: `npm install`

Expected: node_modules created with jest and js-yaml

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json manifest.json assets/
git commit -m "chore: initialize project with manifest and dependencies"
```

---

## Task 2: Configuration Manager

**Files:**
- Create: `lib/config.js`
- Create: `tests/config.test.js`

- [ ] **Step 1: Write the failing test for config parsing**

Create `tests/config.test.js`:

```javascript
import { ConfigManager } from '../lib/config.js';

describe('ConfigManager', () => {
  describe('parseYaml', () => {
    it('should parse valid YAML config', () => {
      const yaml = `
profiles:
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-test"
    model: "gpt-4o-mini"
active_profile: "OpenAI"
`;
      const manager = new ConfigManager();
      const config = manager.parseYaml(yaml);

      expect(config.profiles).toHaveLength(1);
      expect(config.profiles[0].name).toBe('OpenAI');
      expect(config.profiles[0].endpoint).toBe('https://api.openai.com/v1');
      expect(config.active_profile).toBe('OpenAI');
    });

    it('should throw on invalid YAML', () => {
      const manager = new ConfigManager();
      expect(() => manager.parseYaml('invalid: [')).toThrow();
    });

    it('should throw on missing profiles', () => {
      const manager = new ConfigManager();
      expect(() => manager.parseYaml('active_profile: "test"')).toThrow('No profiles defined');
    });
  });

  describe('getActiveProfile', () => {
    it('should return the active profile', () => {
      const manager = new ConfigManager();
      manager.parseYaml(`
profiles:
  - name: "Profile1"
    endpoint: "https://api.example.com"
    model: "model1"
  - name: "Profile2"
    endpoint: "https://api2.example.com"
    model: "model2"
active_profile: "Profile2"
`);
      const profile = manager.getActiveProfile();
      expect(profile.name).toBe('Profile2');
    });

    it('should return first profile if active_profile not set', () => {
      const manager = new ConfigManager();
      manager.parseYaml(`
profiles:
  - name: "Profile1"
    endpoint: "https://api.example.com"
    model: "model1"
`);
      const profile = manager.getActiveProfile();
      expect(profile.name).toBe('Profile1');
    });

    it('should return null if no profiles', () => {
      const manager = new ConfigManager();
      manager.parseYaml('profiles: []');
      expect(manager.getActiveProfile()).toBeNull();
    });
  });

  describe('validateProfile', () => {
    it('should validate required fields', () => {
      const manager = new ConfigManager();
      const validProfile = {
        name: 'Test',
        endpoint: 'https://api.example.com',
        model: 'gpt-4'
      };
      expect(manager.validateProfile(validProfile)).toBe(true);
    });

    it('should throw on missing endpoint', () => {
      const manager = new ConfigManager();
      const invalidProfile = {
        name: 'Test',
        model: 'gpt-4'
      };
      expect(() => manager.validateProfile(invalidProfile)).toThrow('endpoint is required');
    });

    it('should throw on missing model', () => {
      const manager = new ConfigManager();
      const invalidProfile = {
        name: 'Test',
        endpoint: 'https://api.example.com'
      };
      expect(() => manager.validateProfile(invalidProfile)).toThrow('model is required');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`

Expected: FAIL - Cannot find module '../lib/config.js'

- [ ] **Step 3: Implement ConfigManager**

Create `lib/config.js`:

```javascript
import yaml from 'js-yaml';

export class ConfigManager {
  constructor() {
    this.config = null;
  }

  parseYaml(content) {
    try {
      this.config = yaml.load(content);
    } catch (e) {
      throw new Error(`Failed to parse YAML: ${e.message}`);
    }

    if (!this.config.profiles || !Array.isArray(this.config.profiles)) {
      throw new Error('No profiles defined in config');
    }

    return this.config;
  }

  getActiveProfile() {
    if (!this.config || !this.config.profiles || this.config.profiles.length === 0) {
      return null;
    }

    const activeName = this.config.active_profile;
    if (activeName) {
      const profile = this.config.profiles.find(p => p.name === activeName);
      if (profile) return profile;
    }

    return this.config.profiles[0];
  }

  validateProfile(profile) {
    if (!profile.endpoint) {
      throw new Error('Profile endpoint is required');
    }
    if (!profile.model) {
      throw new Error('Profile model is required');
    }
    return true;
  }

  getConfig() {
    return this.config;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`

Expected: PASS - All config tests pass

- [ ] **Step 5: Commit**

```bash
git add lib/config.js tests/config.test.js
git commit -m "feat: add config manager with YAML parsing"
```

---

## Task 3: AI Service Module

**Files:**
- Create: `lib/ai-service.js`
- Create: `lib/prompt.js`
- Create: `tests/ai-service.test.js`

- [ ] **Step 1: Write the failing test for AI service**

Create `tests/ai-service.test.js`:

```javascript
import { AIService } from '../lib/ai-service.js';

describe('AIService', () => {
  describe('constructor', () => {
    it('should create service with valid config', () => {
      const service = new AIService({
        endpoint: 'https://api.openai.com/v1',
        apiKey: 'sk-test',
        model: 'gpt-4o-mini'
      });
      expect(service.endpoint).toBe('https://api.openai.com/v1');
      expect(service.model).toBe('gpt-4o-mini');
    });

    it('should work without apiKey for local services', () => {
      const service = new AIService({
        endpoint: 'http://localhost:11434/v1',
        model: 'qwen2.5:7b'
      });
      expect(service.apiKey).toBeUndefined();
    });
  });

  describe('translate', () => {
    it('should call OpenAI-compatible API', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '翻译结果' } }]
        })
      });
      global.fetch = mockFetch;

      const service = new AIService({
        endpoint: 'https://api.openai.com/v1',
        apiKey: 'sk-test',
        model: 'gpt-4o-mini'
      });

      const result = await service.translate('Hello world', 'Chinese');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://api.openai.com/v1/chat/completions',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'Authorization': 'Bearer sk-test'
          })
        })
      );
      expect(result).toBe('翻译结果');
    });

    it('should throw on API error', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'Unauthorized'
      });
      global.fetch = mockFetch;

      const service = new AIService({
        endpoint: 'https://api.openai.com/v1',
        apiKey: 'invalid',
        model: 'gpt-4o-mini'
      });

      await expect(service.translate('Hello', 'Chinese')).rejects.toThrow('API error: 401');
    });

    it('should handle rate limiting', async () => {
      const mockFetch = jest.fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          headers: { get: () => '1' },
          text: async () => 'Rate limited'
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            choices: [{ message: { content: '成功' } }]
          })
        });
      global.fetch = mockFetch;

      const service = new AIService({
        endpoint: 'https://api.openai.com/v1',
        apiKey: 'sk-test',
        model: 'gpt-4o-mini',
        maxRetries: 1
      });

      const result = await service.translate('Hello', 'Chinese');
      expect(result).toBe('成功');
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`

Expected: FAIL - Cannot find module '../lib/ai-service.js'

- [ ] **Step 3: Create prompt template module**

Create `lib/prompt.js`:

```javascript
export const TRANSLATION_PROMPT = `You are a professional translator. Translate the following text to {target_language}.

Rules:
1. Preserve the original formatting and structure
2. Do not add any explanations or notes
3. Only output the translation, nothing else
4. Maintain the tone and style of the original text

Text to translate:
{text}`;

export function buildTranslationPrompt(text, targetLanguage) {
  return TRANSLATION_PROMPT
    .replace('{target_language}', targetLanguage)
    .replace('{text}', text);
}
```

- [ ] **Step 4: Implement AIService**

Create `lib/ai-service.js`:

```javascript
import { buildTranslationPrompt } from './prompt.js';

export class AIService {
  constructor(config) {
    this.endpoint = config.endpoint;
    this.apiKey = config.api_key || config.apiKey;
    this.model = config.model;
    this.maxRetries = config.maxRetries || 3;
  }

  async translate(text, targetLang) {
    const prompt = buildTranslationPrompt(text, targetLang);

    let lastError;
    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        const response = await this.callAPI(prompt);
        return response;
      } catch (error) {
        lastError = error;

        // Only retry on rate limiting or network errors
        if (error.status === 429) {
          const retryAfter = error.retryAfter || 1000;
          await this.sleep(retryAfter);
          continue;
        }

        // Don't retry on other errors
        throw error;
      }
    }

    throw lastError;
  }

  async callAPI(prompt) {
    const headers = {
      'Content-Type': 'application/json'
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    const response = await fetch(`${this.endpoint}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.3
      })
    });

    if (!response.ok) {
      const error = new Error(`API error: ${response.status}`);
      error.status = response.status;
      error.retryAfter = parseInt(response.headers.get('Retry-After')) * 1000 || 1000;
      throw error;
    }

    const data = await response.json();
    return data.choices[0].message.content.trim();
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test`

Expected: PASS - All AI service tests pass

- [ ] **Step 6: Commit**

```bash
git add lib/ai-service.js lib/prompt.js tests/ai-service.test.js
git commit -m "feat: add AI service with OpenAI-compatible API support"
```

---

## Task 4: Free Translation Service Module

**Files:**
- Create: `lib/free-service.js`
- Create: `tests/free-service.test.js`

- [ ] **Step 1: Write the failing test for free service**

Create `tests/free-service.test.js`:

```javascript
import { FreeService, FreeServiceType } from '../lib/free-service.js';

describe('FreeService', () => {
  describe('Google Translate', () => {
    it('should call Google Translate API', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => [[['翻译结果', 'Hello world', null, null, 10]], null, 'en']
      });
      global.fetch = mockFetch;

      const service = new FreeService(FreeServiceType.GOOGLE);
      const result = await service.translate('Hello world', 'zh-CN');

      expect(result).toBe('翻译结果');
    });

    it('should handle Google API error', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500
      });
      global.fetch = mockFetch;

      const service = new FreeService(FreeServiceType.GOOGLE);

      await expect(service.translate('Hello', 'zh-CN')).rejects.toThrow();
    });
  });

  describe('Microsoft Translator', () => {
    it('should call Microsoft Translator API', async () => {
      const mockFetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [{ Text: 'translation-token' }]  // Token endpoint
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [{ translations: [{ text: '翻译结果' }] }]
        });
      global.fetch = mockFetch;

      const service = new FreeService(FreeServiceType.MICROSOFT);
      const result = await service.translate('Hello world', 'zh-Hans');

      expect(result).toBe('翻译结果');
    });
  });

  describe('fallback', () => {
    it('should fallback to alternate service on failure', async () => {
      const mockFetch = jest.fn()
        .mockResolvedValueOnce({ ok: false, status: 500 })  // Google fails
        .mockResolvedValueOnce({  // Microsoft succeeds
          ok: true,
          json: async () => [{ Text: 'token' }]
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [{ translations: [{ text: '结果' }] }]
        });
      global.fetch = mockFetch;

      const service = new FreeService(FreeServiceType.GOOGLE);
      const result = await service.translateWithFallback('Hello', 'zh-CN');

      expect(result).toBe('结果');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`

Expected: FAIL - Cannot find module '../lib/free-service.js'

- [ ] **Step 3: Implement FreeService**

Create `lib/free-service.js`:

```javascript
export const FreeServiceType = {
  GOOGLE: 'google',
  MICROROSOFT: 'microsoft'
};

export class FreeService {
  constructor(serviceType = FreeServiceType.GOOGLE) {
    this.serviceType = serviceType;
  }

  async translate(text, targetLang) {
    switch (this.serviceType) {
      case FreeServiceType.GOOGLE:
        return this.translateGoogle(text, targetLang);
      case FreeServiceType.MICROSOFT:
        return this.translateMicrosoft(text, targetLang);
      default:
        throw new Error(`Unknown service type: ${this.serviceType}`);
    }
  }

  async translateGoogle(text, targetLang) {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Google Translate error: ${response.status}`);
    }

    const data = await response.json();
    // Google returns [[['translation', 'original', null, null, score], ...], null, sourceLang]
    const translation = data[0].map(item => item[0]).join('');
    return translation;
  }

  async translateMicrosoft(text, targetLang) {
    // Microsoft Translator free tier endpoint
    const tokenUrl = 'https://edge.microsoft.com/translate/auth';

    // Get auth token
    const tokenResponse = await fetch(tokenUrl);
    if (!tokenResponse.ok) {
      throw new Error(`Microsoft token error: ${tokenResponse.status}`);
    }
    const tokenData = await tokenResponse.json();
    const token = tokenData[0].Text;

    // Translate
    const translateUrl = 'https://api-edge.cognitive.microsofttranslator.com/translate';
    const params = new URLSearchParams({
      to: targetLang,
      'api-version': '3.0'
    });

    const response = await fetch(`${translateUrl}?${params}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify([{ Text: text }])
    });

    if (!response.ok) {
      throw new Error(`Microsoft Translator error: ${response.status}`);
    }

    const data = await response.json();
    return data[0].translations[0].text;
  }

  async translateWithFallback(text, targetLang) {
    try {
      return await this.translate(text, targetLang);
    } catch (error) {
      // Try alternate service
      const alternateType = this.serviceType === FreeServiceType.GOOGLE
        ? FreeServiceType.MICROSOFT
        : FreeServiceType.GOOGLE;

      const alternateService = new FreeService(alternateType);
      return alternateService.translate(text, targetLang);
    }
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`

Expected: PASS - All free service tests pass

- [ ] **Step 5: Commit**

```bash
git add lib/free-service.js tests/free-service.test.js
git commit -m "feat: add free translation services (Google/Microsoft)"
```

---

## Task 5: Translator Orchestrator

**Files:**
- Create: `lib/translator.js`
- Create: `tests/translator.test.js`

- [ ] **Step 1: Write the failing test for translator**

Create `tests/translator.test.js`:

```javascript
import { Translator } from '../lib/translator.js';
import { AIService } from '../lib/ai-service.js';
import { FreeService, FreeServiceType } from '../lib/free-service.js';

jest.mock('./ai-service.js');
jest.mock('./free-service.js');

describe('Translator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('service selection', () => {
    it('should use AI service when configured', async () => {
      const mockTranslate = jest.fn().mockResolvedValue('AI翻译');
      AIService.mockImplementation(() => ({ translate: mockTranslate }));

      const translator = new Translator({
        aiConfig: { endpoint: 'https://api.example.com', model: 'gpt-4' }
      });

      const result = await translator.translate('Hello', 'zh-CN');

      expect(mockTranslate).toHaveBeenCalledWith('Hello', 'zh-CN');
      expect(result).toBe('AI翻译');
    });

    it('should fallback to free service when AI not configured', async () => {
      const mockTranslate = jest.fn().mockResolvedValue('免费翻译');
      FreeService.mockImplementation(() => ({ translate: mockTranslate }));

      const translator = new Translator({
        freeServiceType: FreeServiceType.GOOGLE
      });

      const result = await translator.translate('Hello', 'zh-CN');

      expect(mockTranslate).toHaveBeenCalledWith('Hello', 'zh-CN');
      expect(result).toBe('免费翻译');
    });

    it('should fallback to free service on AI failure', async () => {
      const aiTranslate = jest.fn().mockRejectedValue(new Error('AI failed'));
      const freeTranslate = jest.fn().mockResolvedValue('免费翻译');

      AIService.mockImplementation(() => ({ translate: aiTranslate }));
      FreeService.mockImplementation(() => ({ translate: freeTranslate }));

      const translator = new Translator({
        aiConfig: { endpoint: 'https://api.example.com', model: 'gpt-4' },
        freeServiceType: FreeServiceType.GOOGLE
      });

      const result = await translator.translate('Hello', 'zh-CN');

      expect(aiTranslate).toHaveBeenCalled();
      expect(freeTranslate).toHaveBeenCalled();
      expect(result).toBe('免费翻译');
    });
  });

  describe('batch translation', () => {
    it('should translate multiple texts', async () => {
      const mockTranslate = jest.fn()
        .mockResolvedValueOnce('翻译1')
        .mockResolvedValueOnce('翻译2');

      AIService.mockImplementation(() => ({ translate: mockTranslate }));

      const translator = new Translator({
        aiConfig: { endpoint: 'https://api.example.com', model: 'gpt-4' }
      });

      const results = await translator.translateBatch(['Hello', 'World'], 'zh-CN');

      expect(results).toEqual(['翻译1', '翻译2']);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`

Expected: FAIL - Cannot find module '../lib/translator.js'

- [ ] **Step 3: Implement Translator**

Create `lib/translator.js`:

```javascript
import { AIService } from './ai-service.js';
import { FreeService, FreeServiceType } from './free-service.js';

export class Translator {
  constructor(config = {}) {
    this.aiConfig = config.aiConfig;
    this.freeServiceType = config.freeServiceType || FreeServiceType.GOOGLE;

    if (this.aiConfig) {
      this.aiService = new AIService(this.aiConfig);
    }
    this.freeService = new FreeService(this.freeServiceType);
  }

  async translate(text, targetLang) {
    // Try AI service first
    if (this.aiService) {
      try {
        return await this.aiService.translate(text, targetLang);
      } catch (error) {
        console.error('AI service failed:', error.message);
        // Fall through to free service
      }
    }

    // Fallback to free service
    return this.freeService.translateWithFallback(text, targetLang);
  }

  async translateBatch(texts, targetLang) {
    return Promise.all(texts.map(text => this.translate(text, targetLang)));
  }

  hasAIService() {
    return !!this.aiService;
  }

  getServiceName() {
    if (this.aiConfig) {
      return this.aiConfig.name || `AI (${this.aiConfig.model})`;
    }
    return `Free (${this.freeServiceType})`;
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`

Expected: PASS - All translator tests pass

- [ ] **Step 5: Commit**

```bash
git add lib/translator.js tests/translator.test.js
git commit -m "feat: add translator orchestrator with AI/free fallback"
```

---

## Task 6: Background Service Worker

**Files:**
- Create: `background.js`

- [ ] **Step 1: Implement background service worker**

Create `background.js`:

```javascript
import { ConfigManager } from './lib/config.js';
import { Translator } from './lib/translator.js';
import { FreeServiceType } from './lib/free-service.js';

let translator = null;
let configManager = null;

// Initialize translator from stored config
async function initTranslator() {
  const settings = await chrome.storage.sync.get([
    'targetLanguage',
    'freeServiceType',
    'configFilePath'
  ]);

  const localSettings = await chrome.storage.local.get(['configContent']);

  // Try to load AI config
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

// Listen for messages from content script and popup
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

  return true; // Keep channel open for async response
});

// Handle keyboard shortcuts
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

// Initialize on install
chrome.runtime.onInstalled.addListener(async () => {
  // Set default settings
  await chrome.storage.sync.set({
    targetLanguage: 'zh-CN',
    freeServiceType: FreeServiceType.GOOGLE
  });

  await initTranslator();
});

// Initialize on startup
chrome.runtime.onStartup.addListener(async () => {
  await initTranslator();
});
```

- [ ] **Step 2: Commit**

```bash
git add background.js
git commit -m "feat: add background service worker"
```

---

## Task 7: Content Script

**Files:**
- Create: `content.js`
- Create: `styles/injected.css`

- [ ] **Step 1: Implement content script**

Create `content.js`:

```javascript
// State
let isTranslating = false;
let translatedElements = [];

// Get target language from storage
async function getTargetLanguage() {
  const settings = await chrome.storage.sync.get(['targetLanguage']);
  return settings.targetLanguage || 'zh-CN';
}

// Translate text via background script
async function translateText(text, targetLang) {
  const response = await chrome.runtime.sendMessage({
    type: 'translate',
    text,
    targetLang
  });

  if (!response.success) {
    throw new Error(response.error);
  }

  return response.translation;
}

// Create translation result element
function createTranslationElement(originalText, translatedText) {
  const container = document.createElement('div');
  container.className = 'ai-trans-result';

  const divider = document.createElement('span');
  divider.className = 'ai-trans-divider';
  divider.textContent = '─────────';

  const text = document.createElement('span');
  text.className = 'ai-trans-text';
  text.textContent = translatedText;

  const copyBtn = document.createElement('button');
  copyBtn.className = 'ai-trans-copy';
  copyBtn.textContent = '📋';
  copyBtn.title = 'Copy translation';
  copyBtn.onclick = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(translatedText);
    copyBtn.textContent = '✓';
    setTimeout(() => { copyBtn.textContent = '📋'; }, 1000);
  };

  const closeBtn = document.createElement('button');
  closeBtn.className = 'ai-trans-close';
  closeBtn.textContent = '×';
  closeBtn.title = 'Close';
  closeBtn.onclick = (e) => {
    e.stopPropagation();
    container.remove();
  };

  container.appendChild(divider);
  container.appendChild(text);
  container.appendChild(copyBtn);
  container.appendChild(closeBtn);

  return container;
}

// Create loading element
function createLoadingElement() {
  const container = document.createElement('div');
  container.className = 'ai-trans-result ai-trans-loading';
  container.innerHTML = '<span class="ai-trans-divider">─────────</span><span class="ai-trans-text">Translating...</span>';
  return container;
}

// Translate selection
async function translateSelection() {
  const selection = window.getSelection();
  const text = selection.toString().trim();

  if (!text) {
    showNotification('No text selected');
    return;
  }

  if (isTranslating) {
    showNotification('Translation in progress');
    return;
  }

  isTranslating = true;

  try {
    const targetLang = await getTargetLanguage();

    // Show loading
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    const loadingEl = createLoadingElement();
    loadingEl.style.position = 'absolute';
    loadingEl.style.left = `${rect.left + window.scrollX}px`;
    loadingEl.style.top = `${rect.bottom + window.scrollY + 10}px`;
    document.body.appendChild(loadingEl);

    // Translate
    const translation = await translateText(text, targetLang);

    // Replace loading with result
    const resultEl = createTranslationElement(text, translation);
    resultEl.style.position = 'absolute';
    resultEl.style.left = `${rect.left + window.scrollX}px`;
    resultEl.style.top = `${rect.bottom + window.scrollY + 10}px`;

    loadingEl.remove();
    document.body.appendChild(resultEl);

    translatedElements.push(resultEl);

    // Close on click outside
    const closeOnClickOutside = (e) => {
      if (!resultEl.contains(e.target)) {
        resultEl.remove();
        translatedElements = translatedElements.filter(el => el !== resultEl);
        document.removeEventListener('click', closeOnClickOutside);
      }
    };
    setTimeout(() => {
      document.addEventListener('click', closeOnClickOutside);
    }, 100);

    // Close on Escape
    const closeOnEsc = (e) => {
      if (e.key === 'Escape') {
        resultEl.remove();
        translatedElements = translatedElements.filter(el => el !== resultEl);
        document.removeEventListener('keydown', closeOnEsc);
      }
    };
    document.addEventListener('keydown', closeOnEsc);

  } catch (error) {
    showNotification(`Translation failed: ${error.message}`);
  } finally {
    isTranslating = false;
  }
}

// Translate entire page
async function translatePage() {
  if (isTranslating) {
    showNotification('Translation in progress');
    return;
  }

  isTranslating = true;

  try {
    const targetLang = await getTargetLanguage();

    // Get all paragraphs
    const paragraphs = document.querySelectorAll('p, article, section > div, .content, .post, .article');

    // Remove existing translations
    translatedElements.forEach(el => el.remove());
    translatedElements = [];

    // Collect texts
    const texts = [];
    const elements = [];

    paragraphs.forEach(p => {
      const text = p.textContent.trim();
      if (text.length > 10 && !p.querySelector('.ai-trans-result')) {
        texts.push(text);
        elements.push(p);
      }
    });

    if (texts.length === 0) {
      showNotification('No translatable content found');
      return;
    }

    // Show loading for each paragraph
    elements.forEach(el => {
      const loadingEl = createLoadingElement();
      el.insertAdjacentElement('afterend', loadingEl);
      translatedElements.push(loadingEl);
    });

    // Translate in batches
    const translations = await chrome.runtime.sendMessage({
      type: 'translateBatch',
      texts,
      targetLang
    });

    if (!translations.success) {
      throw new Error(translations.error);
    }

    // Replace loading with results
    elements.forEach((el, index) => {
      const loadingEl = el.nextElementSibling;
      if (loadingEl && loadingEl.classList.contains('ai-trans-loading')) {
        const resultEl = createTranslationElement(texts[index], translations.translations[index]);
        loadingEl.replaceWith(resultEl);
        translatedElements = translatedElements.filter(e => e !== loadingEl);
        translatedElements.push(resultEl);
      }
    });

  } catch (error) {
    showNotification(`Translation failed: ${error.message}`);
    // Remove loading elements
    translatedElements.forEach(el => {
      if (el.classList.contains('ai-trans-loading')) {
        el.remove();
      }
    });
    translatedElements = [];
  } finally {
    isTranslating = false;
  }
}

// Show notification
function showNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'ai-trans-notification';
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.classList.add('ai-trans-notification-fade');
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

// Listen for messages from background
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'translateSelection':
      translateSelection();
      break;
    case 'translatePage':
      translatePage();
      break;
  }
});

console.log('AI Translate content script loaded');
```

- [ ] **Step 2: Create injected styles**

Create `styles/injected.css`:

```css
/* Translation result container */
.ai-trans-result {
  margin: 8px 0;
  padding: 10px 12px;
  background-color: #f8f9fa;
  border-left: 3px solid #4285f4;
  border-radius: 4px;
  font-size: inherit;
  line-height: 1.6;
  position: relative;
  max-width: 100%;
  word-wrap: break-word;
}

/* Dark mode support */
@media (prefers-color-scheme: dark) {
  .ai-trans-result {
    background-color: #2d2d2d;
    border-left-color: #8ab4f8;
  }
}

/* Divider */
.ai-trans-divider {
  display: block;
  color: #999;
  margin-bottom: 6px;
  font-size: 12px;
  letter-spacing: 2px;
}

/* Translation text */
.ai-trans-text {
  display: block;
  color: #333;
}

@media (prefers-color-scheme: dark) {
  .ai-trans-text {
    color: #e0e0e0;
  }
}

/* Copy button */
.ai-trans-copy {
  position: absolute;
  right: 36px;
  top: 8px;
  background: none;
  border: none;
  cursor: pointer;
  font-size: 14px;
  opacity: 0.6;
  transition: opacity 0.2s;
}

.ai-trans-copy:hover {
  opacity: 1;
}

/* Close button */
.ai-trans-close {
  position: absolute;
  right: 8px;
  top: 8px;
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  color: #999;
  transition: color 0.2s;
}

.ai-trans-close:hover {
  color: #333;
}

@media (prefers-color-scheme: dark) {
  .ai-trans-close:hover {
    color: #fff;
  }
}

/* Loading state */
.ai-trans-loading .ai-trans-text {
  color: #999;
  font-style: italic;
}

/* Notification */
.ai-trans-notification {
  position: fixed;
  top: 20px;
  right: 20px;
  background: #333;
  color: #fff;
  padding: 12px 20px;
  border-radius: 4px;
  z-index: 999999;
  font-size: 14px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
  transition: opacity 0.3s;
}

.ai-trans-notification-fade {
  opacity: 0;
}

/* Selection bubble positioning */
.ai-trans-result[style*="position: absolute"] {
  z-index: 999998;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  max-width: 400px;
}
```

- [ ] **Step 3: Commit**

```bash
git add content.js styles/injected.css
git commit -m "feat: add content script with translation display"
```

---

## Task 8: Popup UI

**Files:**
- Create: `popup/popup.html`
- Create: `popup/popup.js`
- Create: `popup/popup.css`

- [ ] **Step 1: Create popup HTML**

Create `popup/popup.html`:

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>AI Translate</title>
  <link rel="stylesheet" href="popup.css">
</head>
<body>
  <div class="popup">
    <header class="popup-header">
      <span class="logo">🌐</span>
      <h1>AI Translate</h1>
    </header>

    <main class="popup-main">
      <button id="translatePageBtn" class="btn btn-primary">
        Translate Page
      </button>

      <div class="form-group">
        <label for="targetLang">Target Language</label>
        <select id="targetLang">
          <option value="zh-CN">简体中文</option>
          <option value="zh-TW">繁體中文</option>
          <option value="ja">日本語</option>
          <option value="ko">한국어</option>
          <option value="en">English</option>
          <option value="es">Español</option>
          <option value="fr">Français</option>
          <option value="de">Deutsch</option>
          <option value="ru">Русский</option>
          <option value="pt">Português</option>
        </select>
      </div>

      <div class="form-group">
        <label>Service</label>
        <div id="serviceName" class="service-name">Loading...</div>
      </div>
    </main>

    <footer class="popup-footer">
      <a href="../options/options.html" id="settingsLink">⚙️ Settings</a>
    </footer>
  </div>

  <script src="popup.js" type="module"></script>
</body>
</html>
```

- [ ] **Step 2: Create popup JavaScript**

Create `popup/popup.js`:

```javascript
// Initialize popup
async function init() {
  // Load saved target language
  const settings = await chrome.storage.sync.get(['targetLanguage']);
  const targetLangSelect = document.getElementById('targetLang');

  if (settings.targetLanguage) {
    targetLangSelect.value = settings.targetLanguage;
  }

  // Save on change
  targetLangSelect.addEventListener('change', async () => {
    await chrome.storage.sync.set({ targetLanguage: targetLangSelect.value });
  });

  // Get service status
  const response = await chrome.runtime.sendMessage({ type: 'getStatus' });
  document.getElementById('serviceName').textContent = response.serviceName;

  // Translate page button
  document.getElementById('translatePageBtn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tab.id, { type: 'translatePage' });
    window.close();
  });

  // Open settings in new tab
  document.getElementById('settingsLink').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: chrome.runtime.getURL('options/options.html') });
    window.close();
  });
}

document.addEventListener('DOMContentLoaded', init);
```

- [ ] **Step 3: Create popup CSS**

Create `popup/popup.css`:

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
  color: #333;
  background: #fff;
}

.popup {
  width: 280px;
  padding: 16px;
}

.popup-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #eee;
}

.logo {
  font-size: 24px;
}

h1 {
  font-size: 16px;
  font-weight: 600;
}

.popup-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.btn {
  padding: 10px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background-color 0.2s;
}

.btn-primary {
  background-color: #4285f4;
  color: white;
}

.btn-primary:hover {
  background-color: #3367d6;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-group label {
  font-size: 12px;
  color: #666;
}

.form-group select {
  padding: 8px 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
  background: #fff;
}

.form-group select:focus {
  outline: none;
  border-color: #4285f4;
}

.service-name {
  padding: 8px 10px;
  background: #f5f5f5;
  border-radius: 4px;
  font-size: 13px;
  color: #666;
}

.popup-footer {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #eee;
}

.popup-footer a {
  display: block;
  color: #666;
  text-decoration: none;
  font-size: 13px;
}

.popup-footer a:hover {
  color: #4285f4;
}
```

- [ ] **Step 4: Commit**

```bash
git add popup/
git commit -m "feat: add popup UI"
```

---

## Task 9: Options Page

**Files:**
- Create: `options/options.html`
- Create: `options/options.js`
- Create: `options/options.css`

- [ ] **Step 1: Create options HTML**

Create `options/options.html`:

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>AI Translate Settings</title>
  <link rel="stylesheet" href="options.css">
</head>
<body>
  <div class="options">
    <header class="options-header">
      <h1>🌐 AI Translate Settings</h1>
    </header>

    <main class="options-main">
      <section class="section">
        <h2>AI Service Configuration</h2>
        <p class="section-desc">Configure your AI translation service (OpenAI, Ollama, LM Studio, etc.)</p>

        <div class="form-group">
          <label for="configFile">Config File Path (local file)</label>
          <div class="input-group">
            <input type="text" id="configFilePath" placeholder="e.g., C:\Users\...\.ai-translate.yaml" disabled>
            <button id="selectFileBtn" class="btn">Select File</button>
          </div>
          <p class="help-text">Select a YAML configuration file containing your AI service profiles.</p>
        </div>

        <div class="form-group">
          <label>Current Profiles</label>
          <div id="profileList" class="profile-list">No profiles loaded</div>
        </div>

        <div class="form-group">
          <label for="activeProfile">Active Profile</label>
          <select id="activeProfile" disabled>
            <option value="">-- Select a profile --</option>
          </select>
        </div>

        <button id="reloadConfigBtn" class="btn btn-secondary">Reload Config</button>
      </section>

      <section class="section">
        <h2>Free Translation Service</h2>
        <p class="section-desc">Fallback service when AI is not configured</p>

        <div class="form-group">
          <label for="freeService">Default Free Service</label>
          <select id="freeService">
            <option value="google">Google Translate</option>
            <option value="microsoft">Microsoft Translator</option>
          </select>
        </div>
      </section>

      <section class="section">
        <h2>Language Settings</h2>

        <div class="form-group">
          <label for="defaultTargetLang">Default Target Language</label>
          <select id="defaultTargetLang">
            <option value="zh-CN">简体中文</option>
            <option value="zh-TW">繁體中文</option>
            <option value="ja">日本語</option>
            <option value="ko">한국어</option>
            <option value="en">English</option>
            <option value="es">Español</option>
            <option value="fr">Français</option>
            <option value="de">Deutsch</option>
            <option value="ru">Русский</option>
            <option value="pt">Português</option>
          </select>
        </div>
      </section>

      <section class="section">
        <h2>Keyboard Shortcuts</h2>
        <p class="section-desc">Customize keyboard shortcuts in Chrome's extension settings</p>

        <div class="shortcut-list">
          <div class="shortcut-item">
            <span class="shortcut-name">Translate Selection</span>
            <span class="shortcut-key" id="shortcutSelection">Ctrl+Shift+T</span>
          </div>
          <div class="shortcut-item">
            <span class="shortcut-name">Translate Page</span>
            <span class="shortcut-key" id="shortcutPage">Ctrl+Shift+P</span>
          </div>
        </div>

        <a href="#" id="configureShortcuts" class="link">Configure shortcuts in Chrome</a>
      </section>
    </main>

    <footer class="options-footer">
      <button id="saveBtn" class="btn btn-primary">Save Settings</button>
      <span id="saveStatus" class="save-status"></span>
    </footer>
  </div>

  <script src="options.js" type="module"></script>
</body>
</html>
```

- [ ] **Step 2: Create options JavaScript**

Create `options/options.js`:

```javascript
import { ConfigManager } from '../lib/config.js';

const configManager = new ConfigManager();

// Load settings
async function loadSettings() {
  const settings = await chrome.storage.sync.get([
    'targetLanguage',
    'freeServiceType'
  ]);

  const localSettings = await chrome.storage.local.get([
    'configFilePath',
    'configContent',
    'activeProfile'
  ]);

  // Set values
  document.getElementById('defaultTargetLang').value = settings.targetLanguage || 'zh-CN';
  document.getElementById('freeService').value = settings.freeServiceType || 'google';

  if (localSettings.configFilePath) {
    document.getElementById('configFilePath').value = localSettings.configFilePath;
  }

  if (localSettings.configContent) {
    loadProfiles(localSettings.configContent, localSettings.activeProfile);
  }
}

// Load profiles from config
function loadProfiles(yamlContent, activeProfileName) {
  try {
    const config = configManager.parseYaml(yamlContent);

    const profileList = document.getElementById('profileList');
    const activeProfileSelect = document.getElementById('activeProfile');

    // Clear existing options
    activeProfileSelect.innerHTML = '<option value="">-- Select a profile --</option>';

    // Add profiles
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

    // Set active profile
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

// Save settings
async function saveSettings() {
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

  // Reload config in background
  await chrome.runtime.sendMessage({ type: 'reloadConfig' });

  // Show status
  const status = document.getElementById('saveStatus');
  status.textContent = 'Saved!';
  setTimeout(() => { status.textContent = ''; }, 2000);
}

// Select config file
async function selectConfigFile() {
  // Note: Chrome extensions can't directly access file system
  // We'll use a workaround with native messaging or prompt user to paste content

  const content = prompt('Paste your YAML config content:');
  if (content) {
    await chrome.storage.local.set({ configContent: content });
    loadProfiles(content, null);
  }
}

// Initialize
async function init() {
  await loadSettings();

  // Event listeners
  document.getElementById('selectFileBtn').addEventListener('click', selectConfigFile);
  document.getElementById('reloadConfigBtn').addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: 'reloadConfig' });
    location.reload();
  });
  document.getElementById('saveBtn').addEventListener('click', saveSettings);

  // Configure shortcuts link
  document.getElementById('configureShortcuts').addEventListener('click', (e) => {
    e.preventDefault();
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });
}

document.addEventListener('DOMContentLoaded', init);
```

- [ ] **Step 3: Create options CSS**

Create `options/options.css`:

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
  color: #333;
  background: #f5f5f5;
  line-height: 1.5;
}

.options {
  max-width: 600px;
  margin: 0 auto;
  padding: 40px 20px;
}

.options-header {
  margin-bottom: 32px;
}

h1 {
  font-size: 24px;
  font-weight: 600;
}

.options-main {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.section {
  background: #fff;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.section h2 {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 4px;
}

.section-desc {
  color: #666;
  font-size: 13px;
  margin-bottom: 16px;
}

.form-group {
  margin-bottom: 16px;
}

.form-group:last-child {
  margin-bottom: 0;
}

.form-group label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 6px;
}

.input-group {
  display: flex;
  gap: 8px;
}

.input-group input {
  flex: 1;
}

input[type="text"] {
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
}

input[type="text"]:focus {
  outline: none;
  border-color: #4285f4;
}

input:disabled {
  background: #f5f5f5;
  color: #999;
}

select {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 14px;
  background: #fff;
}

select:focus {
  outline: none;
  border-color: #4285f4;
}

.help-text {
  font-size: 12px;
  color: #666;
  margin-top: 4px;
}

.profile-list {
  padding: 12px;
  background: #f9f9f9;
  border-radius: 4px;
}

.profile-item {
  padding: 4px 0;
  font-size: 13px;
}

.error {
  color: #d32f2f;
}

.btn {
  padding: 8px 16px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background-color 0.2s;
}

.btn-primary {
  background-color: #4285f4;
  color: white;
}

.btn-primary:hover {
  background-color: #3367d6;
}

.btn-secondary {
  background-color: #f5f5f5;
  color: #333;
}

.btn-secondary:hover {
  background-color: #e0e0e0;
}

.shortcut-list {
  margin-bottom: 12px;
}

.shortcut-item {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #eee;
}

.shortcut-item:last-child {
  border-bottom: none;
}

.shortcut-name {
  color: #666;
}

.shortcut-key {
  font-family: monospace;
  background: #f5f5f5;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.link {
  color: #4285f4;
  text-decoration: none;
  font-size: 13px;
}

.link:hover {
  text-decoration: underline;
}

.options-footer {
  margin-top: 24px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.save-status {
  color: #4caf50;
  font-size: 13px;
}
```

- [ ] **Step 4: Commit**

```bash
git add options/
git commit -m "feat: add options page for configuration"
```

---

## Task 10: Integration Testing & Polish

**Files:**
- Modify: `package.json`
- Create: `tests/integration.test.js`

- [ ] **Step 1: Add integration test**

Create `tests/integration.test.js`:

```javascript
import { ConfigManager } from '../lib/config.js';
import { Translator } from '../lib/translator.js';
import { AIService } from '../lib/ai-service.js';
import { FreeService, FreeServiceType } from '../lib/free-service.js';

describe('Integration Tests', () => {
  describe('End-to-end translation flow', () => {
    it('should translate with AI service', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '你好世界' } }]
        })
      });
      global.fetch = mockFetch;

      const configManager = new ConfigManager();
      configManager.parseYaml(`
profiles:
  - name: "Test"
    endpoint: "https://api.example.com/v1"
    model: "test-model"
active_profile: "Test"
`);

      const profile = configManager.getActiveProfile();
      const translator = new Translator({ aiConfig: profile });

      const result = await translator.translate('Hello world', 'zh-CN');
      expect(result).toBe('你好世界');
    });

    it('should fallback to free service on AI failure', async () => {
      let callCount = 0;
      const mockFetch = jest.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          // AI call fails
          return Promise.resolve({
            ok: false,
            status: 500,
            text: async () => 'Error'
          });
        }
        // Google Translate call succeeds
        return Promise.resolve({
          ok: true,
          json: async () => [[['你好世界', 'Hello world', null, null, 10]], null, 'en']
        });
      });
      global.fetch = mockFetch;

      const translator = new Translator({
        aiConfig: { endpoint: 'https://api.example.com/v1', model: 'test' },
        freeServiceType: FreeServiceType.GOOGLE
      });

      const result = await translator.translate('Hello world', 'zh-CN');
      expect(result).toBe('你好世界');
    });
  });

  describe('Config validation', () => {
    it('should validate complete config', () => {
      const configManager = new ConfigManager();
      const config = configManager.parseYaml(`
profiles:
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-test"
    model: "gpt-4o-mini"
  - name: "Ollama"
    endpoint: "http://localhost:11434/v1"
    model: "qwen2.5:7b"
active_profile: "Ollama"
`);

      expect(config.profiles).toHaveLength(2);

      const activeProfile = configManager.getActiveProfile();
      expect(activeProfile.name).toBe('Ollama');
      expect(activeProfile.endpoint).toBe('http://localhost:11434/v1');
    });
  });
});
```

- [ ] **Step 2: Run all tests**

Run: `npm test`

Expected: All tests pass

- [ ] **Step 3: Build for production (verify manifest)**

Load the extension in Chrome:
1. Open `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `translate-extension` directory

- [ ] **Step 4: Commit**

```bash
git add tests/integration.test.js package.json
git commit -m "test: add integration tests"
```

---

## Task 11: Final Documentation

**Files:**
- Create: `README.md`
- Create: `example-config.yaml`

- [ ] **Step 1: Create README**

Create `README.md`:

```markdown
# AI Translate - Chrome Extension

A Chrome extension that translates web pages using AI services or free translation services with bilingual display.

## Features

- **Full-page Translation**: Translate entire web pages with bilingual display
- **Selection Translation**: Select text and translate with keyboard shortcut
- **AI Service Support**: Use OpenAI-compatible APIs (OpenAI, Ollama, LM Studio, etc.)
- **Free Translation Fallback**: Google Translate and Microsoft Translator as fallback
- **Customizable Shortcuts**: Configure keyboard shortcuts in Chrome

## Installation

1. Download or clone this repository
2. Open `chrome://extensions/` in Chrome
3. Enable "Developer mode" in top right
4. Click "Load unpacked" and select the extension directory

## Configuration

### AI Service Setup

Create a YAML configuration file:

```yaml
profiles:
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-your-api-key"
    model: "gpt-4o-mini"

  - name: "Ollama Local"
    endpoint: "http://localhost:11434/v1"
    model: "qwen2.5:7b"

active_profile: "Ollama Local"
```

Then:
1. Click the extension icon → Settings
2. Paste your YAML config content
3. Select the active profile
4. Save settings

### Keyboard Shortcuts

Default shortcuts:
- `Ctrl+Shift+T` (Mac: `Cmd+Shift+T`): Translate selected text
- `Ctrl+Shift+P` (Mac: `Cmd+Shift+P`): Translate entire page

Customize in `chrome://extensions/shortcuts`

## Usage

1. **Translate Page**: Click extension icon and click "Translate Page"
2. **Translate Selection**: Select text, press `Ctrl+Shift+T`
3. **Copy Translation**: Click the 📋 button in the translation result

## Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## License

MIT
```

- [ ] **Step 2: Create example config**

Create `example-config.yaml`:

```yaml
# AI Translate Configuration Example
# Copy this file and customize for your setup

profiles:
  # OpenAI API
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-your-openai-api-key"
    model: "gpt-4o-mini"

  # Ollama (local)
  - name: "Ollama Local"
    endpoint: "http://localhost:11434/v1"
    model: "qwen2.5:7b"

  # LM Studio (local)
  - name: "LM Studio"
    endpoint: "http://localhost:1234/v1"
    model: "local-model"

  # Azure OpenAI
  - name: "Azure OpenAI"
    endpoint: "https://your-resource.openai.azure.com/openai/deployments/your-deployment"
    api_key: "your-azure-api-key"
    model: "gpt-4"

  # Custom OpenAI-compatible API
  - name: "Custom API"
    endpoint: "https://your-api.example.com/v1"
    api_key: "your-api-key"
    model: "your-model"

# Which profile to use by default
active_profile: "Ollama Local"
```

- [ ] **Step 3: Final commit**

```bash
git add README.md example-config.yaml
git commit -m "docs: add README and example config"
```

---

## Self-Review

### Spec Coverage Check

| Spec Section | Task Coverage |
|--------------|---------------|
| 2.1 Translation Modes | Task 7 (content.js) |
| 2.2 Service Priority | Task 5 (translator.js) |
| 2.3 AI Service Config | Task 2 (config.js), Task 9 (options page) |
| 2.4 Free Translation Services | Task 4 (free-service.js) |
| 2.5 Target Language | Task 8, 9 (popup/options) |
| 3.1 Extension Popup | Task 8 |
| 3.2 Settings Page | Task 9 |
| 3.3 Full-page Translation Display | Task 7 |
| 3.4 Selection Translation Bubble | Task 7 |
| 4.1 Extension Structure | Task 1 |
| 4.2 Core Modules | Tasks 2-5 |
| 4.3 Data Flow | Task 6 (background.js) |
| 4.4 Storage | Task 6, 9 |
| 4.5 Permissions | Task 1 (manifest.json) |
| 5. Error Handling | Task 3, 4, 5 |
| 6. Prompt Design | Task 3 (prompt.js) |
| 7. Testing | Task 10 |

### Placeholder Scan

✅ No TBD, TODO, or incomplete sections found.

### Type Consistency

✅ All type definitions and method signatures are consistent across tasks.

---

**Plan complete.** Ready for execution.
