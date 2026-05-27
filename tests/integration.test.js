/**
 * @jest-environment jsdom
 *
 * Integration tests for Chrome Translator Extension
 * Tests complete user flows across multiple modules
 */

import { jest } from '@jest/globals';

// ============== Mock Setup ==============

// Chrome API mocks
const mockStorageSyncGet = jest.fn();
const mockStorageSyncSet = jest.fn();
const mockStorageLocalGet = jest.fn();
const mockStorageLocalSet = jest.fn();
const mockRuntimeSendMessage = jest.fn();
const mockRuntimeOnMessageAddListener = jest.fn();
const mockRuntimeOnMessageRemoveListener = jest.fn();
const mockTabsQuery = jest.fn();
const mockTabsSendMessage = jest.fn();

global.chrome = {
  storage: {
    sync: {
      get: mockStorageSyncGet,
      set: mockStorageSyncSet
    },
    local: {
      get: mockStorageLocalGet,
      set: mockStorageLocalSet
    },
    onChanged: {
      addListener: jest.fn()
    }
  },
  runtime: {
    sendMessage: mockRuntimeSendMessage,
    onMessage: {
      addListener: mockRuntimeOnMessageAddListener,
      removeListener: mockRuntimeOnMessageRemoveListener
    }
  },
  tabs: {
    query: mockTabsQuery,
    sendMessage: mockTabsSendMessage
  }
};

// Mock clipboard
const mockClipboardWriteText = jest.fn();
Object.defineProperty(navigator, 'clipboard', {
  value: {
    writeText: mockClipboardWriteText
  },
  writable: true
});

// Mock fetch for API calls
global.fetch = jest.fn();

// ============== Import Modules ==============

const { ConfigManager } = await import('../lib/config.js');
const { AIService } = await import('../lib/ai-service.js');
const { FreeService, FreeServiceType } = await import('../lib/free-service.js');
const { buildTranslationPrompt } = await import('../lib/prompt.js');
const { Translator } = await import('../lib/translator.js');

// ============== Integration Tests ==============

describe('Integration: Config to AI Service Flow', () => {
  let configManager;
  let aiService;

  beforeEach(() => {
    jest.clearAllMocks();
    fetch.mockReset();
    configManager = new ConfigManager();
  });

  test('config profile is used by AI service', async () => {
    const yaml = `
profiles:
  - name: "TestProfile"
    endpoint: "https://api.test.com/v1"
    api_key: "test-key-123"
    model: "test-model"
active_profile: "TestProfile"
`;
    const config = configManager.parseYaml(yaml);
    const profile = configManager.getActiveProfile();

    expect(profile.name).toBe('TestProfile');
    expect(profile.endpoint).toBe('https://api.test.com/v1');
    expect(profile.api_key).toBe('test-key-123');
    expect(profile.model).toBe('test-model');

    // AI Service uses profile settings
    aiService = new AIService(profile);

    // Mock fetch for AI API
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '翻译结果' } }]
      })
    });

    const result = await aiService.translate('Hello', 'zh-CN');

    expect(fetch).toHaveBeenCalledWith(
      'https://api.test.com/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Authorization': 'Bearer test-key-123',
          'Content-Type': 'application/json'
        })
      })
    );
    expect(result).toBe('翻译结果');
  });

  test('empty profiles array results in null active profile', () => {
    // parseYaml doesn't throw for empty profiles, but getActiveProfile returns null
    configManager.parseYaml('profiles: []');
    expect(configManager.getActiveProfile()).toBeNull();
  });

  test('invalid config missing model throws error on validateProfile', () => {
    configManager.parseYaml(`
profiles:
  - name: "Incomplete"
    endpoint: "https://api.test.com"
`);
    const profile = configManager.getActiveProfile();
    expect(() => {
      configManager.validateProfile(profile);
    }).toThrow('model is required');
  });
});

describe('Integration: Translator Fallback Chain', () => {
  let translator;

  beforeEach(() => {
    jest.clearAllMocks();
    fetch.mockReset();
  });

  test('falls back to free service when AI fails', async () => {
    // AI fails
    fetch.mockRejectedValueOnce(new Error('AI error'));

    // Google succeeds (called by freeService.translateWithFallback)
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [[['Hello translated', null, null, null]]]
    });

    const translator = new Translator({
      aiConfig: {
        name: 'TestAI',
        endpoint: 'https://api.test.com/v1',
        api_key: 'test-key',
        model: 'test-model'
      },
      freeServiceType: FreeServiceType.GOOGLE
    });

    const result = await translator.translate('Hello', 'zh-CN');

    expect(result).toBe('Hello translated');
  });

  test('returns AI result when available', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'AI翻译结果' } }]
      })
    });

    const translator = new Translator({
      aiConfig: {
        name: 'TestAI',
        endpoint: 'https://api.test.com/v1',
        api_key: 'test-key',
        model: 'test-model'
      },
      freeServiceType: FreeServiceType.GOOGLE
    });

    const result = await translator.translate('Hello', 'zh-CN');

    expect(result).toBe('AI翻译结果');
    expect(fetch).toHaveBeenCalledTimes(1); // Only AI called
  });

  test('uses free service only when no AI config', async () => {
    // Google translate mock
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [[['Free translation', null, null, null]]]
    });

    const translator = new Translator({
      freeServiceType: FreeServiceType.GOOGLE
    });

    const result = await translator.translate('Hello', 'zh-CN');
    expect(result).toBe('Free translation');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('Integration: Prompt Generation with Config', () => {
  let configManager;

  beforeEach(() => {
    jest.clearAllMocks();
    configManager = new ConfigManager();
  });

  test('prompt uses config system_prompt setting', () => {
    const yaml = `
profiles:
  - name: "CustomModel"
    endpoint: "https://api.test.com/v1"
    model: "gpt-4-turbo"
    system_prompt: "You are a technical translator"
active_profile: "CustomModel"
`;
    const config = configManager.parseYaml(yaml);
    const profile = configManager.getActiveProfile();

    expect(profile.system_prompt).toBe('You are a technical translator');

    // Generate prompt using the function
    const prompt = buildTranslationPrompt('Hello world', 'zh-CN');

    expect(prompt).toContain('Hello world');
    expect(prompt).toContain('zh-CN');
  });

  test('default prompt generated without config', () => {
    const prompt = buildTranslationPrompt('Test', 'ja');

    expect(prompt).toContain('Test');
    expect(prompt).toContain('ja');
    expect(prompt).toContain('translator');
  });
});

describe('Integration: Free Service Selection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fetch.mockReset();
  });

  test('Google Translate API call structure', async () => {
    const freeService = new FreeService(FreeServiceType.GOOGLE);

    // Google returns nested array: [[[text, null, null, null], ...], null, src, null]
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [[['Hola', null, null, null]]]
    });

    const result = await freeService.translate('Hello', 'es');

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('translate.googleapis.com')
    );
    expect(result).toBe('Hola');
  });

  test('Microsoft Translator API call structure', async () => {
    const freeService = new FreeService(FreeServiceType.MICROSOFT);

    // Mock token endpoint
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ Text: 'mock-token' }]
    });

    // Mock translate endpoint
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ translations: [{ text: 'Bonjour' }] }]
    });

    const result = await freeService.translate('Hello', 'fr');

    expect(result).toBe('Bonjour');
    expect(fetch).toHaveBeenCalledTimes(2); // Token + translate
  });

  test('service handles API error gracefully', async () => {
    const freeService = new FreeService(FreeServiceType.GOOGLE);

    fetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      statusText: 'Too Many Requests'
    });

    await expect(freeService.translate('Hello', 'es')).rejects.toThrow();
  });

  test('free service fallback chain (Google -> Microsoft)', async () => {
    const freeService = new FreeService(FreeServiceType.GOOGLE);

    // First call (Google) fails
    fetch.mockRejectedValueOnce(new Error('Google failed'));

    // Second call (Microsoft token) succeeds
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ Text: 'mock-token' }]
    });

    // Third call (Microsoft translate) succeeds
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ translations: [{ text: 'Fallback result' }] }]
    });

    const result = await freeService.translateWithFallback('Test', 'zh-CN');
    expect(result).toBe('Fallback result');
  });
});

describe('Integration: Config Validation Flow', () => {
  let configManager;

  beforeEach(() => {
    configManager = new ConfigManager();
  });

  test('full config validation pipeline', () => {
    const validYaml = `
profiles:
  - name: "Profile1"
    endpoint: "https://api1.example.com/v1"
    api_key: "key1"
    model: "model1"
  - name: "Profile2"
    endpoint: "https://api2.example.com/v1"
    api_key: "key2"
    model: "model2"
active_profile: "Profile2"
`;
    const config = configManager.parseYaml(validYaml);

    expect(config.profiles).toHaveLength(2);
    expect(config.active_profile).toBe('Profile2');

    const activeProfile = configManager.getActiveProfile();
    expect(activeProfile.name).toBe('Profile2');
    expect(activeProfile.model).toBe('model2');
  });

  test('missing active_profile defaults to first', () => {
    const yaml = `
profiles:
  - name: "FirstProfile"
    endpoint: "https://api.example.com/v1"
    model: "model"
  - name: "SecondProfile"
    endpoint: "https://api2.example.com/v1"
    model: "model2"
`;
    configManager.parseYaml(yaml);

    const profile = configManager.getActiveProfile();
    expect(profile.name).toBe('FirstProfile');
  });

  test('config with extra fields preserves them', () => {
    const yaml = `
profiles:
  - name: "ExtendedProfile"
    endpoint: "https://api.example.com/v1"
    model: "model"
    custom_field: "custom_value"
    temperature: 0.7
active_profile: "ExtendedProfile"
`;
    const config = configManager.parseYaml(yaml);
    const profile = configManager.getActiveProfile();

    expect(profile.custom_field).toBe('custom_value');
    expect(profile.temperature).toBe(0.7);
  });

  test('YAML parse error is handled', () => {
    expect(() => {
      configManager.parseYaml('invalid: [yaml: content');
    }).toThrow('Failed to parse YAML');
  });
});

describe('Integration: Multi-language Translation', () => {
  let translator;

  beforeEach(() => {
    jest.clearAllMocks();
    fetch.mockReset();

    translator = new Translator({
      aiConfig: {
        name: 'TestAI',
        endpoint: 'https://api.test.com/v1',
        api_key: 'test-key',
        model: 'test-model'
      },
      freeServiceType: FreeServiceType.GOOGLE
    });
  });

  test('translates to Chinese (Simplified)', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '你好世界' } }]
      })
    });

    const result = await translator.translate('Hello World', 'zh-CN');
    expect(result).toBe('你好世界');
  });

  test('translates to Japanese', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'こんにちは世界' } }]
      })
    });

    const result = await translator.translate('Hello World', 'ja');
    expect(result).toBe('こんにちは世界');
  });

  test('translates to Spanish', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Hola Mundo' } }]
      })
    });

    const result = await translator.translate('Hello World', 'es');
    expect(result).toBe('Hola Mundo');
  });

  test('translates to French', async () => {
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'Bonjour le monde' } }]
      })
    });

    const result = await translator.translate('Hello World', 'fr');
    expect(result).toBe('Bonjour le monde');
  });
});

describe('Integration: Error Recovery', () => {
  let translator;

  beforeEach(() => {
    jest.clearAllMocks();
    fetch.mockReset();

    translator = new Translator({
      aiConfig: {
        name: 'TestAI',
        endpoint: 'https://api.test.com/v1',
        api_key: 'test-key',
        model: 'test-model'
      },
      freeServiceType: FreeServiceType.GOOGLE
    });
  });

  test('recovers from transient network error via fallback', async () => {
    // First call (AI) fails
    fetch.mockRejectedValueOnce(new Error('Network timeout'));

    // Fallback (Google) succeeds
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [[['成功', null, null, null]]]
    });

    const result = await translator.translate('Success', 'zh-CN');
    expect(result).toBe('成功');
  });

  test('handles rate limiting from AI service', async () => {
    // AI returns rate limit error (throws in AIService)
    fetch.mockResolvedValueOnce({
      ok: false,
      status: 429,
      statusText: 'Rate Limited'
    });

    // Free service succeeds
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [[['Rate limit fallback', null, null, null]]]
    });

    const result = await translator.translate('Test', 'es');
    expect(result).toBe('Rate limit fallback');
  });

  test('handles malformed AI response', async () => {
    // AI returns malformed response (missing choices)
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ /* missing choices */ })
    });

    // Should throw from AI service
    await expect(translator.translate('Test', 'ja')).rejects.toThrow();
  });
});

describe('Integration: Batch Translation Flow', () => {
  let translator;

  beforeEach(() => {
    jest.clearAllMocks();
    fetch.mockReset();

    translator = new Translator({
      aiConfig: {
        name: 'TestAI',
        endpoint: 'https://api.test.com/v1',
        api_key: 'test-key',
        model: 'test-model'
      },
      freeServiceType: FreeServiceType.GOOGLE
    });
  });

  test('translates multiple texts sequentially', async () => {
    const texts = ['Hello', 'World', 'Goodbye'];

    // Mock responses for each text
    texts.forEach((_, i) => {
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: `翻译${i + 1}` } }]
        })
      });
    });

    const results = await translator.translateBatch(texts, 'zh-CN');

    expect(results).toEqual(['翻译1', '翻译2', '翻译3']);
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});

describe('Integration: End-to-End Config Flow', () => {
  test('complete config to translation flow', async () => {
    // 1. Parse config
    const configManager = new ConfigManager();
    const yaml = `
profiles:
  - name: "Production"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-test-key"
    model: "gpt-4o-mini"
    system_prompt: "Professional translator"
active_profile: "Production"
`;
    const config = configManager.parseYaml(yaml);
    const profile = configManager.getActiveProfile();

    // 2. Create translator with config
    const translator = new Translator({
      aiConfig: profile,
      freeServiceType: FreeServiceType.GOOGLE
    });

    // 3. Build prompt
    const prompt = buildTranslationPrompt('Hello', 'zh-CN');

    // 4. Mock AI response
    fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '你好' } }]
      })
    });

    // 5. Translate
    const result = await translator.translate('Hello', 'zh-CN');

    expect(result).toBe('你好');
    expect(prompt).toContain('Hello');
    expect(prompt).toContain('zh-CN');
    expect(translator.hasAIService()).toBe(true);
    expect(translator.getServiceName()).toBe('Production');
  });

  test('translator service name with AI config without name', async () => {
    const translator = new Translator({
      aiConfig: {
        endpoint: 'https://api.test.com/v1',
        model: 'gpt-4'
      },
      freeServiceType: FreeServiceType.GOOGLE
    });

    expect(translator.getServiceName()).toBe('AI (gpt-4)');
  });

  test('translator service name without AI config', async () => {
    const translator = new Translator({
      freeServiceType: FreeServiceType.GOOGLE
    });

    expect(translator.getServiceName()).toBe('Free (google)');
    expect(translator.hasAIService()).toBe(false);
  });
});
