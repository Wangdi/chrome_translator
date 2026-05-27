/**
 * @jest-environment node
 *
 * Unit tests for popup/popup.js
 * Tests Chrome extension popup functionality with mocked Chrome and DOM APIs
 */

import { jest, describe, beforeEach, afterEach, test, expect } from '@jest/globals';

// Store original globals
const originalChrome = global.chrome;
const originalWindow = global.window;
const originalDocument = global.document;

describe('popup.js', () => {
  let mockChrome;
  let mockElements;
  let initCallback;

  // Create mock DOM elements
  function createMockDOM() {
    const elements = {
      targetLang: {
        value: '',
        addEventListener: jest.fn()
      },
      serviceName: {
        textContent: ''
      },
      translatePageBtn: {
        addEventListener: jest.fn()
      },
      settingsLink: {
        addEventListener: jest.fn()
      }
    };

    global.document = {
      getElementById: jest.fn((id) => {
        const idMap = {
          targetLang: elements.targetLang,
          serviceName: elements.serviceName,
          translatePageBtn: elements.translatePageBtn,
          settingsLink: elements.settingsLink
        };
        return idMap[id] || null;
      }),
      addEventListener: jest.fn((event, callback) => {
        if (event === 'DOMContentLoaded') {
          initCallback = callback;
        }
      })
    };

    return elements;
  }

  // Create mock Chrome APIs
  function createMockChrome() {
    return {
      storage: {
        sync: {
          get: jest.fn(),
          set: jest.fn()
        }
      },
      runtime: {
        sendMessage: jest.fn(),
        getURL: jest.fn((path) => `chrome-extension://test-id/${path}`)
      },
      tabs: {
        query: jest.fn(),
        sendMessage: jest.fn(),
        create: jest.fn()
      }
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset mocks
    mockChrome = createMockChrome();
    global.chrome = mockChrome;
    global.window = { close: jest.fn() };
    mockElements = createMockDOM();
    initCallback = null;
  });

  afterEach(() => {
    global.chrome = originalChrome;
    global.window = originalWindow;
    global.document = originalDocument;

    // Clear module cache to allow re-importing
    jest.resetModules();
  });

  // Helper to load popup module and trigger init
  async function loadPopupAndInit() {
    await import('../popup/popup.js');
    if (initCallback) {
      await initCallback();
    }
  }

  describe('target language initialization', () => {
    test('should set target language from storage when available', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({ targetLanguage: 'ja' });
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'OpenAI' });

      await loadPopupAndInit();

      expect(mockChrome.storage.sync.get).toHaveBeenCalledWith(['targetLanguage']);
      expect(mockElements.targetLang.value).toBe('ja');
    });

    test('should not change target language select if storage is empty', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Google' });

      await loadPopupAndInit();

      expect(mockElements.targetLang.value).toBe('');
    });

    test('should not change target language select if targetLanguage is null', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({ targetLanguage: null });
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'DeepL' });

      await loadPopupAndInit();

      expect(mockElements.targetLang.value).toBe('');
    });

    test('should not change target language select if targetLanguage is undefined', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({ targetLanguage: undefined });
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });

      await loadPopupAndInit();

      expect(mockElements.targetLang.value).toBe('');
    });
  });

  describe('service name display', () => {
    test('should display service name from getStatus response', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'OpenAI GPT-4' });

      await loadPopupAndInit();

      expect(mockChrome.runtime.sendMessage).toHaveBeenCalledWith({ type: 'getStatus' });
      expect(mockElements.serviceName.textContent).toBe('OpenAI GPT-4');
    });

    test('should handle empty service name', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: '' });

      await loadPopupAndInit();

      expect(mockElements.serviceName.textContent).toBe('');
    });

    test('should handle missing serviceName in response', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({});

      await loadPopupAndInit();

      expect(mockElements.serviceName.textContent).toBeUndefined();
    });
  });

  describe('language select change event', () => {
    test('should save to storage when language is changed', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });
      mockChrome.storage.sync.set.mockResolvedValue(undefined);

      await loadPopupAndInit();

      const changeHandler = mockElements.targetLang.addEventListener.mock.calls.find(
        call => call[0] === 'change'
      )?.[1];

      expect(changeHandler).toBeDefined();

      // Simulate user changing language
      mockElements.targetLang.value = 'ko';
      await changeHandler();

      expect(mockChrome.storage.sync.set).toHaveBeenCalledWith({ targetLanguage: 'ko' });
    });

    test('should save different language values on change', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });
      mockChrome.storage.sync.set.mockResolvedValue(undefined);

      await loadPopupAndInit();

      const changeHandler = mockElements.targetLang.addEventListener.mock.calls.find(
        call => call[0] === 'change'
      )?.[1];

      const testLanguages = ['zh-CN', 'en', 'ja', 'fr', 'de'];

      for (const lang of testLanguages) {
        mockChrome.storage.sync.set.mockClear();
        mockElements.targetLang.value = lang;
        await changeHandler();

        expect(mockChrome.storage.sync.set).toHaveBeenCalledWith({ targetLanguage: lang });
      }
    });
  });

  describe('translatePageBtn click event', () => {
    test('should send translatePage message to active tab and close window', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });

      const mockTab = { id: 123, url: 'https://example.com' };
      mockChrome.tabs.query.mockResolvedValue([mockTab]);
      mockChrome.tabs.sendMessage.mockResolvedValue(undefined);

      await loadPopupAndInit();

      const clickHandler = mockElements.translatePageBtn.addEventListener.mock.calls.find(
        call => call[0] === 'click'
      )?.[1];

      expect(clickHandler).toBeDefined();

      await clickHandler();

      expect(mockChrome.tabs.query).toHaveBeenCalledWith({ active: true, currentWindow: true });
      expect(mockChrome.tabs.sendMessage).toHaveBeenCalledWith(123, { type: 'translatePage' });
      expect(global.window.close).toHaveBeenCalled();
    });

    test('should throw when tab query returns empty array', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });
      mockChrome.tabs.query.mockResolvedValue([]);

      await loadPopupAndInit();

      const clickHandler = mockElements.translatePageBtn.addEventListener.mock.calls.find(
        call => call[0] === 'click'
      )?.[1];

      // Current implementation throws when no tabs returned (edge case: no active tab)
      await expect(clickHandler()).rejects.toThrow();
    });

    test('should use first tab from query result', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });

      const mockTabs = [
        { id: 111, url: 'https://first.com' },
        { id: 222, url: 'https://second.com' }
      ];
      mockChrome.tabs.query.mockResolvedValue(mockTabs);
      mockChrome.tabs.sendMessage.mockResolvedValue(undefined);

      await loadPopupAndInit();

      const clickHandler = mockElements.translatePageBtn.addEventListener.mock.calls.find(
        call => call[0] === 'click'
      )?.[1];

      await clickHandler();

      // Should use the first tab (destructuring [tab])
      expect(mockChrome.tabs.sendMessage).toHaveBeenCalledWith(111, { type: 'translatePage' });
    });
  });

  describe('settingsLink click event', () => {
    test('should open options page and close window', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });

      await loadPopupAndInit();

      const clickHandler = mockElements.settingsLink.addEventListener.mock.calls.find(
        call => call[0] === 'click'
      )?.[1];

      expect(clickHandler).toBeDefined();

      const mockEvent = {
        preventDefault: jest.fn()
      };

      clickHandler(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockChrome.runtime.getURL).toHaveBeenCalledWith('options/options.html');
      expect(mockChrome.tabs.create).toHaveBeenCalledWith({
        url: 'chrome-extension://test-id/options/options.html'
      });
      expect(global.window.close).toHaveBeenCalled();
    });

    test('should prevent default link navigation', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });

      await loadPopupAndInit();

      const clickHandler = mockElements.settingsLink.addEventListener.mock.calls.find(
        call => call[0] === 'click'
      )?.[1];

      const mockEvent = {
        preventDefault: jest.fn()
      };

      clickHandler(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
    });
  });

  describe('DOMContentLoaded event listener', () => {
    test('should register DOMContentLoaded listener on module load', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });

      await loadPopupAndInit();

      expect(global.document.addEventListener).toHaveBeenCalledWith(
        'DOMContentLoaded',
        expect.any(Function)
      );
    });
  });

  describe('event listener registration', () => {
    test('should register all required event listeners', async () => {
      mockChrome.storage.sync.get.mockResolvedValue({});
      mockChrome.runtime.sendMessage.mockResolvedValue({ serviceName: 'Test' });

      await loadPopupAndInit();

      expect(mockElements.targetLang.addEventListener).toHaveBeenCalledWith(
        'change',
        expect.any(Function)
      );
      expect(mockElements.translatePageBtn.addEventListener).toHaveBeenCalledWith(
        'click',
        expect.any(Function)
      );
      expect(mockElements.settingsLink.addEventListener).toHaveBeenCalledWith(
        'click',
        expect.any(Function)
      );
    });
  });
});
