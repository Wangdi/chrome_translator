/**
 * @jest-environment node
 */

import { jest } from '@jest/globals';

// ============================================
// Test Suite
// ============================================
describe('background.js', () => {
  // Mock instances that will be shared
  let mockStorageSyncGet;
  let mockStorageSyncSet;
  let mockStorageLocalGet;
  let mockTabsQuery;
  let mockTabsSendMessage;
  let mockOnMessageAddListener;
  let mockOnInstalledAddListener;
  let mockOnStartupAddListener;
  let mockOnCommandAddListener;

  let mockTranslatorInstance;
  let mockConfigManagerInstance;

  let messageListener;
  let commandListener;
  let onInstalledListener;
  let onStartupListener;

  function createMockSendResponse() {
    const responses = [];
    const mockFn = jest.fn((response) => {
      responses.push(response);
    });
    mockFn.responses = responses;
    return mockFn;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();

    // Create fresh mock functions for each test
    mockStorageSyncGet = jest.fn();
    mockStorageSyncSet = jest.fn();
    mockStorageLocalGet = jest.fn();
    mockTabsQuery = jest.fn();
    mockTabsSendMessage = jest.fn();
    mockOnMessageAddListener = jest.fn();
    mockOnInstalledAddListener = jest.fn();
    mockOnStartupAddListener = jest.fn();
    mockOnCommandAddListener = jest.fn();

    // Set up global chrome mock
    global.chrome = {
      storage: {
        sync: {
          get: mockStorageSyncGet,
          set: mockStorageSyncSet
        },
        local: {
          get: mockStorageLocalGet
        }
      },
      runtime: {
        onMessage: {
          addListener: mockOnMessageAddListener
        },
        onInstalled: {
          addListener: mockOnInstalledAddListener
        },
        onStartup: {
          addListener: mockOnStartupAddListener
        }
      },
      tabs: {
        query: mockTabsQuery,
        sendMessage: mockTabsSendMessage
      },
      commands: {
        onCommand: {
          addListener: mockOnCommandAddListener
        }
      }
    };

    // Create mock instances
    mockTranslatorInstance = {
      translate: jest.fn().mockResolvedValue('translated text'),
      translateBatch: jest.fn().mockResolvedValue(['translation 1', 'translation 2']),
      hasAIService: jest.fn().mockReturnValue(false),
      getServiceName: jest.fn().mockReturnValue('Free (google)')
    };

    mockConfigManagerInstance = {
      parseYaml: jest.fn().mockReturnThis(),
      getActiveProfile: jest.fn().mockReturnValue(null),
      validateProfile: jest.fn().mockReturnValue(true)
    };

    // Mock modules
    jest.unstable_mockModule('../lib/config.js', () => ({
      ConfigManager: jest.fn(() => mockConfigManagerInstance)
    }));

    jest.unstable_mockModule('../lib/translator.js', () => ({
      Translator: jest.fn(() => mockTranslatorInstance)
    }));

    jest.unstable_mockModule('../lib/free-service.js', () => ({
      FreeServiceType: {
        GOOGLE: 'google',
        MICROSOFT: 'microsoft'
      }
    }));

    // Default storage responses
    mockStorageSyncGet.mockResolvedValue({
      targetLanguage: 'zh-CN',
      freeServiceType: 'google'
    });
    mockStorageLocalGet.mockResolvedValue({});
    mockStorageSyncSet.mockResolvedValue(undefined);
  });

  describe('Module initialization', () => {
    test('registers message listener on module load', async () => {
      await import('../background.js');

      expect(mockOnMessageAddListener).toHaveBeenCalledTimes(1);
      expect(mockOnMessageAddListener).toHaveBeenCalledWith(expect.any(Function));
    });

    test('registers command listener on module load', async () => {
      await import('../background.js');

      expect(mockOnCommandAddListener).toHaveBeenCalledTimes(1);
      expect(mockOnCommandAddListener).toHaveBeenCalledWith(expect.any(Function));
    });

    test('registers onInstalled listener on module load', async () => {
      await import('../background.js');

      expect(mockOnInstalledAddListener).toHaveBeenCalledTimes(1);
      expect(mockOnInstalledAddListener).toHaveBeenCalledWith(expect.any(Function));
    });

    test('registers onStartup listener on module load', async () => {
      await import('../background.js');

      expect(mockOnStartupAddListener).toHaveBeenCalledTimes(1);
      expect(mockOnStartupAddListener).toHaveBeenCalledWith(expect.any(Function));
    });
  });

  describe('translate message handling', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('translates text successfully', async () => {
      mockTranslatorInstance.translate.mockResolvedValue('Hello translated');

      const sendResponse = createMockSendResponse();

      const result = messageListener(
        { type: 'translate', text: 'Hello', targetLang: 'zh-CN' },
        {},
        sendResponse
      );

      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(result).toBe(true);
      expect(mockTranslatorInstance.translate).toHaveBeenCalledWith('Hello', 'zh-CN');
      expect(sendResponse).toHaveBeenCalledWith({
        success: true,
        translation: 'Hello translated'
      });
    });

    test('reuses existing translator for subsequent messages', async () => {
      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      const sendResponse1 = createMockSendResponse();
      const sendResponse2 = createMockSendResponse();

      // First message - should init translator
      messageListener(
        { type: 'getStatus' },
        {},
        sendResponse1
      );
      await new Promise(resolve => setTimeout(resolve, 10));

      const firstCallCount = Translator.mock.calls.length;

      // Second message - should reuse translator (translator already exists)
      messageListener(
        { type: 'getStatus' },
        {},
        sendResponse2
      );
      await new Promise(resolve => setTimeout(resolve, 10));

      // Translator should not be created again - tests the !translator branch
      expect(Translator.mock.calls.length).toBe(firstCallCount);
      expect(sendResponse2).toHaveBeenCalledWith({
        success: true,
        hasAIService: false,
        serviceName: 'Free (google)'
      });
    });

    test('initializes translator if not already initialized', async () => {
      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'translate', text: 'Test', targetLang: 'en' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(Translator).toHaveBeenCalled();
    });

    test('handles translator error', async () => {
      mockTranslatorInstance.translate.mockRejectedValue(new Error('Translation failed'));

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'translate', text: 'Hello', targetLang: 'zh-CN' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: 'Translation failed'
      });
    });

    test('returns true for async response', () => {
      const result = messageListener(
        { type: 'translate', text: 'Hello', targetLang: 'zh-CN' },
        {},
        jest.fn()
      );

      expect(result).toBe(true);
    });
  });

  describe('translateBatch message handling', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('translates multiple texts successfully', async () => {
      mockTranslatorInstance.translateBatch.mockResolvedValue(['Hello translated', 'World translated']);

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'translateBatch', texts: ['Hello', 'World'], targetLang: 'zh-CN' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(mockTranslatorInstance.translateBatch).toHaveBeenCalledWith(['Hello', 'World'], 'zh-CN');
      expect(sendResponse).toHaveBeenCalledWith({
        success: true,
        translations: ['Hello translated', 'World translated']
      });
    });

    test('handles translateBatch error', async () => {
      mockTranslatorInstance.translateBatch.mockRejectedValue(new Error('Batch translation failed'));

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'translateBatch', texts: ['Hello'], targetLang: 'zh-CN' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: 'Batch translation failed'
      });
    });
  });

  describe('getStatus message handling', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('returns status without AI service', async () => {
      mockTranslatorInstance.hasAIService.mockReturnValue(false);
      mockTranslatorInstance.getServiceName.mockReturnValue('Free (google)');

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'getStatus' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(sendResponse).toHaveBeenCalledWith({
        success: true,
        hasAIService: false,
        serviceName: 'Free (google)'
      });
    });

    test('returns status with AI service', async () => {
      mockTranslatorInstance.hasAIService.mockReturnValue(true);
      mockTranslatorInstance.getServiceName.mockReturnValue('AI (gpt-4)');

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'getStatus' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(sendResponse).toHaveBeenCalledWith({
        success: true,
        hasAIService: true,
        serviceName: 'AI (gpt-4)'
      });
    });
  });

  describe('reloadConfig message handling', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('reinitializes translator and returns success', async () => {
      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(Translator).toHaveBeenCalled();
      expect(sendResponse).toHaveBeenCalledWith({ success: true });
    });

    test('re-reads storage on reload', async () => {
      mockStorageSyncGet.mockResolvedValue({
        targetLanguage: 'ja',
        freeServiceType: 'microsoft'
      });
      mockStorageLocalGet.mockResolvedValue({});

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(mockStorageSyncGet).toHaveBeenCalled();
      expect(mockStorageLocalGet).toHaveBeenCalled();
    });
  });

  describe('unknown message type handling', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('returns error for unknown message type', async () => {
      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'unknownAction' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: 'Unknown message type'
      });
    });

    test('returns error for missing type', async () => {
      const sendResponse = createMockSendResponse();

      messageListener(
        { text: 'Hello' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: 'Unknown message type'
      });
    });
  });

  describe('command listeners', () => {
    beforeEach(async () => {
      await import('../background.js');
      commandListener = mockOnCommandAddListener.mock.calls[0][0];
    });

    test('translate-selection command sends message to active tab', async () => {
      const mockTab = { id: 123 };
      mockTabsQuery.mockResolvedValue([mockTab]);

      await commandListener('translate-selection');

      expect(mockTabsQuery).toHaveBeenCalledWith({
        active: true,
        currentWindow: true
      });
      expect(mockTabsSendMessage).toHaveBeenCalledWith(123, {
        type: 'translateSelection'
      });
    });

    test('translate-page command sends message to active tab', async () => {
      const mockTab = { id: 456 };
      mockTabsQuery.mockResolvedValue([mockTab]);

      await commandListener('translate-page');

      expect(mockTabsQuery).toHaveBeenCalledWith({
        active: true,
        currentWindow: true
      });
      expect(mockTabsSendMessage).toHaveBeenCalledWith(456, {
        type: 'translatePage'
      });
    });

    test('handles unknown command gracefully', async () => {
      mockTabsQuery.mockResolvedValue([{ id: 123 }]);

      // Should not throw
      await expect(commandListener('unknown-command')).resolves.not.toThrow();

      // Should not send message for unknown command
      expect(mockTabsSendMessage).not.toHaveBeenCalled();
    });

    test('throws error when no active tab found', async () => {
      mockTabsQuery.mockResolvedValue([]);

      // The actual code throws when accessing tab.id on undefined
      await expect(commandListener('translate-selection')).rejects.toThrow(
        "Cannot read properties of undefined (reading 'id')"
      );
    });
  });

  describe('onInstalled listener', () => {
    beforeEach(async () => {
      await import('../background.js');
      onInstalledListener = mockOnInstalledAddListener.mock.calls[0][0];
    });

    test('sets default values on install', async () => {
      await onInstalledListener();

      expect(mockStorageSyncSet).toHaveBeenCalledWith({
        targetLanguage: 'zh-CN',
        freeServiceType: 'google'
      });
    });

    test('initializes translator on install', async () => {
      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      await onInstalledListener();

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(Translator).toHaveBeenCalled();
    });
  });

  describe('onStartup listener', () => {
    beforeEach(async () => {
      await import('../background.js');
      onStartupListener = mockOnStartupAddListener.mock.calls[0][0];
    });

    test('initializes translator on startup', async () => {
      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      await onStartupListener();

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(Translator).toHaveBeenCalled();
    });
  });

  describe('initTranslator with AI config', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('loads and parses AI config from storage', async () => {
      const mockProfile = {
        name: 'TestProfile',
        endpoint: 'https://api.example.com',
        model: 'gpt-4',
        apiKey: 'test-key'
      };

      mockConfigManagerInstance.parseYaml.mockReturnValue({});
      mockConfigManagerInstance.getActiveProfile.mockReturnValue(mockProfile);
      mockConfigManagerInstance.validateProfile.mockReturnValue(true);

      mockStorageLocalGet.mockResolvedValue({
        configContent: 'profiles:\n  - name: TestProfile\n    endpoint: https://api.example.com\n    model: gpt-4'
      });

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      const { ConfigManager } = await import('../lib/config.js');
      expect(ConfigManager).toHaveBeenCalled();
      expect(mockConfigManagerInstance.parseYaml).toHaveBeenCalled();
      expect(mockConfigManagerInstance.getActiveProfile).toHaveBeenCalled();
      expect(mockConfigManagerInstance.validateProfile).toHaveBeenCalledWith(mockProfile);
    });

    test('creates translator with AI config when valid', async () => {
      const mockProfile = {
        endpoint: 'https://api.example.com',
        model: 'gpt-4'
      };

      mockConfigManagerInstance.parseYaml.mockReturnValue({});
      mockConfigManagerInstance.getActiveProfile.mockReturnValue(mockProfile);
      mockConfigManagerInstance.validateProfile.mockReturnValue(true);

      mockStorageLocalGet.mockResolvedValue({
        configContent: 'valid yaml content'
      });

      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(Translator).toHaveBeenCalledWith(
        expect.objectContaining({
          aiConfig: mockProfile
        })
      );
    });

    test('handles config parse error gracefully', async () => {
      mockConfigManagerInstance.parseYaml.mockImplementation(() => {
        throw new Error('Invalid YAML');
      });

      mockStorageLocalGet.mockResolvedValue({
        configContent: 'invalid yaml'
      });

      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();

      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Failed to load AI config:',
        expect.any(Error)
      );

      // Should still create translator without AI config
      expect(Translator).toHaveBeenCalledWith(
        expect.objectContaining({
          aiConfig: null
        })
      );

      consoleErrorSpy.mockRestore();
    });

    test('handles missing active profile gracefully', async () => {
      mockConfigManagerInstance.parseYaml.mockReturnValue({});
      mockConfigManagerInstance.getActiveProfile.mockReturnValue(null);

      mockStorageLocalGet.mockResolvedValue({
        configContent: 'profiles: []'
      });

      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      // Should create translator without AI config
      expect(Translator).toHaveBeenCalledWith(
        expect.objectContaining({
          aiConfig: null
        })
      );
    });

    test('handles profile validation error gracefully', async () => {
      mockConfigManagerInstance.parseYaml.mockReturnValue({});
      mockConfigManagerInstance.getActiveProfile.mockReturnValue({
        name: 'InvalidProfile'
      });
      mockConfigManagerInstance.validateProfile.mockImplementation(() => {
        throw new Error('Profile endpoint is required');
      });

      mockStorageLocalGet.mockResolvedValue({
        configContent: 'yaml content'
      });

      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(consoleErrorSpy).toHaveBeenCalled();

      consoleErrorSpy.mockRestore();
    });
  });

  describe('initTranslator without AI config', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('creates translator with free service only', async () => {
      mockStorageLocalGet.mockResolvedValue({});
      mockStorageSyncGet.mockResolvedValue({
        targetLanguage: 'zh-CN',
        freeServiceType: 'microsoft'
      });

      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(Translator).toHaveBeenCalledWith(
        expect.objectContaining({
          aiConfig: null,
          freeServiceType: 'microsoft'
        })
      );
    });

    test('defaults to Google free service when not specified', async () => {
      mockStorageLocalGet.mockResolvedValue({});
      mockStorageSyncGet.mockResolvedValue({});

      const { Translator } = await import('../lib/translator.js');
      Translator.mockClear();

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(Translator).toHaveBeenCalledWith(
        expect.objectContaining({
          freeServiceType: 'google'
        })
      );
    });
  });

  describe('message listener edge cases', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('handles null message gracefully', async () => {
      const sendResponse = createMockSendResponse();

      messageListener(
        null,
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: expect.stringContaining('Cannot read')
      });
    });

    test('handles undefined message gracefully', async () => {
      const sendResponse = createMockSendResponse();

      messageListener(
        undefined,
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(sendResponse).toHaveBeenCalledWith({
        success: false,
        error: expect.stringContaining('Cannot read')
      });
    });
  });

  describe('storage interaction', () => {
    beforeEach(async () => {
      await import('../background.js');
      messageListener = mockOnMessageAddListener.mock.calls[0][0];
    });

    test('reads correct storage keys on translator init', async () => {
      mockStorageSyncGet.mockClear();
      mockStorageLocalGet.mockClear();

      const sendResponse = createMockSendResponse();

      messageListener(
        { type: 'reloadConfig' },
        {},
        sendResponse
      );

      await new Promise(resolve => setTimeout(resolve, 10));

      expect(mockStorageSyncGet).toHaveBeenCalledWith([
        'targetLanguage',
        'freeServiceType',
        'configFilePath'
      ]);
      expect(mockStorageLocalGet).toHaveBeenCalledWith(['configContent']);
    });
  });
});
