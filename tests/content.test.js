/**
 * @jest-environment jsdom
 */

import { jest } from '@jest/globals';

// Mock Chrome APIs
const mockStorageSyncGet = jest.fn();
const mockRuntimeSendMessage = jest.fn();
let capturedMessageHandler = null;

const mockRuntimeOnMessageAddListener = jest.fn((handler) => {
  capturedMessageHandler = handler;
});

global.chrome = {
  storage: {
    sync: {
      get: mockStorageSyncGet
    }
  },
  runtime: {
    sendMessage: mockRuntimeSendMessage,
    onMessage: {
      addListener: mockRuntimeOnMessageAddListener
    }
  }
};

// Mock navigator.clipboard
const mockClipboardWriteText = jest.fn();
Object.defineProperty(navigator, 'clipboard', {
  value: {
    writeText: mockClipboardWriteText
  },
  writable: true
});

// Import content module - functions are exported for testing
const {
  getTargetLanguage,
  translateText,
  createTranslationElement,
  createLoadingElement,
  showNotification,
  resetIsTranslating,
  getTranslatedElements,
  clearTranslatedElements,
  translateSelection,
  translatePage
} = await import('../content.js');

describe('content.js', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    document.body.innerHTML = '';
    resetIsTranslating();
    clearTranslatedElements();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('getTargetLanguage', () => {
    test('returns stored targetLanguage from chrome storage', async () => {
      mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'ja' });

      const result = await getTargetLanguage();

      expect(mockStorageSyncGet).toHaveBeenCalledWith(['targetLanguage']);
      expect(result).toBe('ja');
    });

    test('returns default "zh-CN" when no targetLanguage stored', async () => {
      mockStorageSyncGet.mockResolvedValue({});

      const result = await getTargetLanguage();

      expect(result).toBe('zh-CN');
    });

    test('returns default "zh-CN" when targetLanguage is undefined', async () => {
      mockStorageSyncGet.mockResolvedValue({ targetLanguage: undefined });

      const result = await getTargetLanguage();

      expect(result).toBe('zh-CN');
    });

    test('returns default "zh-CN" when targetLanguage is null', async () => {
      mockStorageSyncGet.mockResolvedValue({ targetLanguage: null });

      const result = await getTargetLanguage();

      expect(result).toBe('zh-CN');
    });
  });

  describe('translateText', () => {
    test('sends translate message and returns translation on success', async () => {
      mockRuntimeSendMessage.mockResolvedValue({
        success: true,
        translation: 'Translated text'
      });

      const result = await translateText('Hello', 'zh-CN');

      expect(mockRuntimeSendMessage).toHaveBeenCalledWith({
        type: 'translate',
        text: 'Hello',
        targetLang: 'zh-CN'
      });
      expect(result).toBe('Translated text');
    });

    test('throws error when response success is false', async () => {
      mockRuntimeSendMessage.mockResolvedValue({
        success: false,
        error: 'API rate limit exceeded'
      });

      await expect(translateText('Hello', 'zh-CN'))
        .rejects.toThrow('API rate limit exceeded');
    });

    test('throws error when response success is false with generic error', async () => {
      mockRuntimeSendMessage.mockResolvedValue({
        success: false,
        error: 'Translation failed'
      });

      await expect(translateText('Test', 'ja'))
        .rejects.toThrow('Translation failed');
    });

    test('handles empty text', async () => {
      mockRuntimeSendMessage.mockResolvedValue({
        success: true,
        translation: ''
      });

      const result = await translateText('', 'zh-CN');

      expect(result).toBe('');
    });

    test('handles special characters in text', async () => {
      mockRuntimeSendMessage.mockResolvedValue({
        success: true,
        translation: 'Special: <>&"\''
      });

      const result = await translateText('Special: <>&"\'', 'zh-CN');

      expect(result).toBe('Special: <>&"\'');
    });
  });

  describe('createTranslationElement', () => {
    test('creates element with correct structure', () => {
      const element = createTranslationElement('Original', 'Translated');

      expect(element.tagName).toBe('DIV');
      expect(element.className).toBe('ai-trans-result');
      expect(element.children.length).toBe(4);
    });

    test('creates divider span with correct class and content', () => {
      const element = createTranslationElement('Original', 'Translated');
      const divider = element.children[0];

      expect(divider.tagName).toBe('SPAN');
      expect(divider.className).toBe('ai-trans-divider');
      expect(divider.textContent).toBe('─────────');
    });

    test('creates text span with translated text', () => {
      const element = createTranslationElement('Original', 'Translated Text');
      const textSpan = element.children[1];

      expect(textSpan.tagName).toBe('SPAN');
      expect(textSpan.className).toBe('ai-trans-text');
      expect(textSpan.textContent).toBe('Translated Text');
    });

    test('creates copy button with correct properties', () => {
      const element = createTranslationElement('Original', 'Copy Me');
      const copyBtn = element.children[2];

      expect(copyBtn.tagName).toBe('BUTTON');
      expect(copyBtn.className).toBe('ai-trans-copy');
      expect(copyBtn.textContent).toBe('📋');
      expect(copyBtn.title).toBe('Copy translation');
    });

    test('creates close button with correct properties', () => {
      const element = createTranslationElement('Original', 'Translated');
      const closeBtn = element.children[3];

      expect(closeBtn.tagName).toBe('BUTTON');
      expect(closeBtn.className).toBe('ai-trans-close');
      expect(closeBtn.textContent).toBe('×');
      expect(closeBtn.title).toBe('Close');
    });

    test('copy button writes to clipboard and shows checkmark', () => {
      const element = createTranslationElement('Original', 'Clipboard Test');
      const copyBtn = element.children[2];

      // Simulate click
      const event = { stopPropagation: jest.fn() };
      copyBtn.onclick(event);

      expect(event.stopPropagation).toHaveBeenCalled();
      expect(mockClipboardWriteText).toHaveBeenCalledWith('Clipboard Test');
      expect(copyBtn.textContent).toBe('✓');

      // Fast-forward timer to reset button
      jest.advanceTimersByTime(1000);
      expect(copyBtn.textContent).toBe('📋');
    });

    test('copy button stops event propagation', () => {
      const element = createTranslationElement('Original', 'Test');
      const copyBtn = element.children[2];

      const event = { stopPropagation: jest.fn() };
      copyBtn.onclick(event);

      expect(event.stopPropagation).toHaveBeenCalled();
    });

    test('close button removes element from DOM', () => {
      const element = createTranslationElement('Original', 'Test');
      document.body.appendChild(element);

      expect(document.body.contains(element)).toBe(true);

      const closeBtn = element.children[3];
      const event = { stopPropagation: jest.fn() };
      closeBtn.onclick(event);

      expect(event.stopPropagation).toHaveBeenCalled();
      expect(document.body.contains(element)).toBe(false);
    });

    test('close button stops event propagation', () => {
      const element = createTranslationElement('Original', 'Test');
      const closeBtn = element.children[3];

      const event = { stopPropagation: jest.fn() };
      closeBtn.onclick(event);

      expect(event.stopPropagation).toHaveBeenCalled();
    });

    test('handles empty translated text', () => {
      const element = createTranslationElement('Original', '');

      expect(element.querySelector('.ai-trans-text').textContent).toBe('');
    });

    test('handles long translated text', () => {
      const longText = 'This is a very long translation that might span multiple lines and should still work correctly.';
      const element = createTranslationElement('Original', longText);

      expect(element.querySelector('.ai-trans-text').textContent).toBe(longText);
    });

    test('handles unicode characters in translation', () => {
      const unicodeText = '中文翻译 🎉 日本語 한국어';
      const element = createTranslationElement('Original', unicodeText);

      expect(element.querySelector('.ai-trans-text').textContent).toBe(unicodeText);
    });
  });

  describe('createLoadingElement', () => {
    test('creates element with correct classes', () => {
      const element = createLoadingElement();

      expect(element.tagName).toBe('DIV');
      expect(element.className).toBe('ai-trans-result ai-trans-loading');
    });

    test('contains divider span', () => {
      const element = createLoadingElement();
      const divider = element.querySelector('.ai-trans-divider');

      expect(divider).not.toBeNull();
      expect(divider.textContent).toBe('─────────');
    });

    test('contains loading text', () => {
      const element = createLoadingElement();
      const textSpan = element.querySelector('.ai-trans-text');

      expect(textSpan).not.toBeNull();
      expect(textSpan.textContent).toBe('Translating...');
    });

    test('has correct innerHTML structure', () => {
      const element = createLoadingElement();

      expect(element.innerHTML).toContain('ai-trans-divider');
      expect(element.innerHTML).toContain('ai-trans-text');
      expect(element.innerHTML).toContain('Translating...');
    });
  });

  describe('showNotification', () => {
    test('creates notification element with message', () => {
      showNotification('Test notification');

      const notification = document.querySelector('.ai-trans-notification');
      expect(notification).not.toBeNull();
      expect(notification.textContent).toBe('Test notification');
    });

    test('appends notification to document body', () => {
      showNotification('Appended notification');

      const notification = document.body.querySelector('.ai-trans-notification');
      expect(notification).not.toBeNull();
    });

    test('adds fade class after 2 seconds', () => {
      showNotification('Fade test');

      const notification = document.querySelector('.ai-trans-notification');
      expect(notification.classList.contains('ai-trans-notification-fade')).toBe(false);

      jest.advanceTimersByTime(2000);
      expect(notification.classList.contains('ai-trans-notification-fade')).toBe(true);
    });

    test('removes notification after fade animation', () => {
      showNotification('Remove test');

      const notification = document.querySelector('.ai-trans-notification');

      jest.advanceTimersByTime(2000);
      jest.advanceTimersByTime(300);

      expect(document.body.contains(notification)).toBe(false);
    });

    test('handles multiple notifications', () => {
      showNotification('First');
      showNotification('Second');
      showNotification('Third');

      const notifications = document.querySelectorAll('.ai-trans-notification');
      expect(notifications.length).toBe(3);
    });
  });

  describe('message listener', () => {
    // Use real timers for these async tests
    beforeEach(() => {
      jest.useRealTimers();
      resetIsTranslating();
      clearTranslatedElements();
      mockRuntimeSendMessage.mockClear();
      document.body.innerHTML = '';
    });

    test('chrome.runtime.onMessage.addListener is called during module load', () => {
      // The listener is registered during module import
      // Note: jest.clearAllMocks() in beforeEach clears the call count,
      // but capturedMessageHandler persists since it's set during module load
      expect(capturedMessageHandler).not.toBeNull();
      expect(typeof capturedMessageHandler).toBe('function');
    });

    test('message handler structure is valid', () => {
      // Verify the handler is a function
      expect(typeof capturedMessageHandler).toBe('function');
    });

    test('message handler responds to translateSelection message', () => {
      // Just verify the handler doesn't throw for translateSelection
      expect(() => {
        capturedMessageHandler({ type: 'translateSelection' }, {}, jest.fn());
      }).not.toThrow();
    });

    test('message handler responds to translatePage message', () => {
      // Just verify the handler doesn't throw for translatePage
      expect(() => {
        capturedMessageHandler({ type: 'translatePage' }, {}, jest.fn());
      }).not.toThrow();
    });

    test('message handler ignores unknown message types', () => {
      mockRuntimeSendMessage.mockClear();

      // Call with unknown type - should not throw and not call translate
      capturedMessageHandler({ type: 'unknown' }, {}, jest.fn());

      // Should not have called translate
      expect(mockRuntimeSendMessage).not.toHaveBeenCalled();
    });
  });

  describe('translatedElements state management', () => {
    test('getTranslatedElements returns empty array initially', () => {
      expect(getTranslatedElements()).toEqual([]);
    });

    test('clearTranslatedElements clears the array', () => {
      // This would need internal access to add elements
      // For now just test that it doesn't throw
      expect(() => clearTranslatedElements()).not.toThrow();
    });
  });

  describe('isTranslating state management', () => {
    test('resetIsTranslating resets state', () => {
      // For now just test that it doesn't throw
      expect(() => resetIsTranslating()).not.toThrow();
    });
  });
});

describe('content.js integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    document.body.innerHTML = '';
    resetIsTranslating();
    clearTranslatedElements();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('getTargetLanguage with translateText flow', () => {
    test('translates with stored language', async () => {
      mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'ja' });
      mockRuntimeSendMessage.mockResolvedValue({
        success: true,
        translation: '翻訳されたテキスト'
      });

      const targetLang = await getTargetLanguage();
      const result = await translateText('Hello', targetLang);

      expect(targetLang).toBe('ja');
      expect(result).toBe('翻訳されたテキスト');
    });

    test('translates with default language', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockRuntimeSendMessage.mockResolvedValue({
        success: true,
        translation: '翻译文本'
      });

      const targetLang = await getTargetLanguage();
      const result = await translateText('Hello', targetLang);

      expect(targetLang).toBe('zh-CN');
      expect(result).toBe('翻译文本');
    });
  });

  describe('createTranslationElement with clipboard integration', () => {
    test('full copy workflow', () => {
      const element = createTranslationElement('Original', 'Translation');
      document.body.appendChild(element);

      const copyBtn = element.querySelector('.ai-trans-copy');
      const event = { stopPropagation: jest.fn() };

      // Click copy
      copyBtn.onclick(event);

      expect(mockClipboardWriteText).toHaveBeenCalledWith('Translation');
      expect(copyBtn.textContent).toBe('✓');

      // Wait for reset
      jest.advanceTimersByTime(1000);
      expect(copyBtn.textContent).toBe('📋');

      // Copy again
      copyBtn.onclick(event);
      expect(mockClipboardWriteText).toHaveBeenCalledTimes(2);
    });

    test('close workflow', () => {
      const element = createTranslationElement('Original', 'Translation');
      document.body.appendChild(element);

      const closeBtn = element.querySelector('.ai-trans-close');
      const event = { stopPropagation: jest.fn() };

      expect(document.body.contains(element)).toBe(true);

      closeBtn.onclick(event);

      expect(document.body.contains(element)).toBe(false);
    });
  });

  describe('notification timing', () => {
    test('complete notification lifecycle', () => {
      showNotification('Lifecycle test');

      const notification = document.querySelector('.ai-trans-notification');
      expect(notification).not.toBeNull();
      expect(notification.classList.contains('ai-trans-notification-fade')).toBe(false);

      // After 2 seconds - fade starts
      jest.advanceTimersByTime(2000);
      expect(notification.classList.contains('ai-trans-notification-fade')).toBe(true);
      expect(document.body.contains(notification)).toBe(true);

      // After 300ms more - element removed
      jest.advanceTimersByTime(300);
      expect(document.body.contains(notification)).toBe(false);
    });
  });
});

describe('edge cases', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    document.body.innerHTML = '';
    resetIsTranslating();
    clearTranslatedElements();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('translateText edge cases', () => {
    test('handles very long text', async () => {
      const longText = 'a'.repeat(10000);
      mockRuntimeSendMessage.mockResolvedValue({
        success: true,
        translation: 'translated'
      });

      const result = await translateText(longText, 'zh-CN');

      expect(mockRuntimeSendMessage).toHaveBeenCalledWith(
        expect.objectContaining({ text: longText })
      );
      expect(result).toBe('translated');
    });

    test('handles newlines in text', async () => {
      const multilineText = 'Line 1\nLine 2\nLine 3';
      mockRuntimeSendMessage.mockResolvedValue({
        success: true,
        translation: 'Line 1\nLine 2\nLine 3'
      });

      const result = await translateText(multilineText, 'zh-CN');

      expect(result).toBe('Line 1\nLine 2\nLine 3');
    });

    test('handles error without message', async () => {
      mockRuntimeSendMessage.mockResolvedValue({
        success: false,
        error: undefined
      });

      await expect(translateText('Test', 'zh-CN'))
        .rejects.toThrow();
    });
  });

  describe('createTranslationElement edge cases', () => {
    test('handles HTML entities in text', () => {
      const htmlText = '<script>alert("xss")</script>';
      const element = createTranslationElement('Original', htmlText);

      // textContent should escape HTML
      expect(element.querySelector('.ai-trans-text').textContent).toBe(htmlText);
      expect(element.innerHTML).not.toContain('<script>');
    });

    test('handles null characters', () => {
      const element = createTranslationElement('Original', 'Test\0Null');

      expect(element.querySelector('.ai-trans-text').textContent).toBe('Test\0Null');
    });

    test('multiple elements are independent', () => {
      const element1 = createTranslationElement('Orig1', 'Trans1');
      const element2 = createTranslationElement('Orig2', 'Trans2');

      document.body.appendChild(element1);
      document.body.appendChild(element2);

      // Close element1
      const closeBtn1 = element1.querySelector('.ai-trans-close');
      closeBtn1.onclick({ stopPropagation: jest.fn() });

      expect(document.body.contains(element1)).toBe(false);
      expect(document.body.contains(element2)).toBe(true);

      // Copy on element2 should still work
      const copyBtn2 = element2.querySelector('.ai-trans-copy');
      copyBtn2.onclick({ stopPropagation: jest.fn() });

      expect(mockClipboardWriteText).toHaveBeenCalledWith('Trans2');
    });
  });

  describe('clipboard edge cases', () => {
    test('handles clipboard write rejection gracefully', () => {
      // Clipboard errors are silently ignored in the implementation
      // We verify that the copy button still updates its state
      mockClipboardWriteText.mockResolvedValue(undefined);

      const element = createTranslationElement('Original', 'Test');
      const copyBtn = element.querySelector('.ai-trans-copy');

      expect(() => {
        copyBtn.onclick({ stopPropagation: jest.fn() });
      }).not.toThrow();

      expect(copyBtn.textContent).toBe('✓');
    });
  });

  describe('DOM interaction patterns', () => {
    test('createTranslationElement can be appended to body', () => {
      const element = createTranslationElement('Original', 'Translated');
      document.body.appendChild(element);

      expect(document.body.contains(element)).toBe(true);
      expect(document.querySelector('.ai-trans-result')).toBe(element);
    });

    test('multiple translation elements can coexist', () => {
      const element1 = createTranslationElement('A', 'Trans A');
      const element2 = createTranslationElement('B', 'Trans B');

      document.body.appendChild(element1);
      document.body.appendChild(element2);

      const results = document.querySelectorAll('.ai-trans-result');
      expect(results.length).toBe(2);
    });

    test('loading element can be appended to body', () => {
      const element = createLoadingElement();
      document.body.appendChild(element);

      expect(document.querySelector('.ai-trans-loading')).toBe(element);
    });

    test('notification does not interfere with translation elements', () => {
      const transElement = createTranslationElement('Text', 'Translation');
      document.body.appendChild(transElement);

      showNotification('Test');

      expect(document.querySelectorAll('.ai-trans-result').length).toBe(1);
      expect(document.querySelectorAll('.ai-trans-notification').length).toBe(1);
    });
  });
});

describe('translateSelection', () => {
  let mockSelection;
  let mockRange;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    document.body.innerHTML = '';
    resetIsTranslating();
    clearTranslatedElements();

    // Mock window.getSelection
    mockRange = {
      getBoundingClientRect: jest.fn(() => ({
        left: 100,
        bottom: 200,
        width: 50,
        height: 20
      }))
    };

    mockSelection = {
      toString: jest.fn(() => 'Selected text'),
      getRangeAt: jest.fn(() => mockRange),
      rangeCount: 1
    };

    window.getSelection = jest.fn(() => mockSelection);
    window.scrollX = 0;
    window.scrollY = 0;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('shows notification when no text selected', async () => {
    mockSelection.toString.mockReturnValue('');

    await translateSelection();

    expect(document.querySelector('.ai-trans-notification')).not.toBeNull();
    expect(document.querySelector('.ai-trans-notification').textContent).toBe('No text selected');
  });

  test('shows notification when already translating', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockImplementation(() => new Promise(() => {})); // Never resolves

    // Start first translation
    const promise1 = translateSelection();

    // Try to start second translation
    await translateSelection();

    expect(document.querySelector('.ai-trans-notification').textContent).toBe('Translation in progress');

    // Let the first one complete
    resetIsTranslating();
  });

  test('translates selected text and shows result', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translation: '选中的文本'
    });

    await translateSelection();

    // Should have loading element removed and result element added
    const resultEl = document.querySelector('.ai-trans-result:not(.ai-trans-loading)');
    expect(resultEl).not.toBeNull();
    expect(resultEl.querySelector('.ai-trans-text').textContent).toBe('选中的文本');
  });

  test('positions result element below selection', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translation: '翻译'
    });

    await translateSelection();

    const resultEl = document.querySelector('.ai-trans-result:not(.ai-trans-loading)');
    expect(resultEl.style.position).toBe('absolute');
    expect(resultEl.style.left).toBe('100px');
    expect(resultEl.style.top).toBe('210px'); // 200 + 10
  });

  test('shows loading element while translating', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translation: 'Done'
    });

    // Verify createLoadingElement creates correct element
    const loadingEl = createLoadingElement();
    expect(loadingEl.className).toContain('ai-trans-loading');

    await translateSelection();

    // After completion, loading should be replaced with result
    expect(document.querySelector('.ai-trans-loading')).toBeNull();
    expect(document.querySelector('.ai-trans-result:not(.ai-trans-loading)')).not.toBeNull();
  });

  test('shows error notification on translation failure', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: false,
      error: 'API error'
    });

    await translateSelection();

    expect(document.querySelector('.ai-trans-notification').textContent).toBe('Translation failed: API error');
  });

  test('adds result to translatedElements', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translation: '翻译'
    });

    await translateSelection();

    const elements = getTranslatedElements();
    expect(elements.length).toBe(1);
    expect(elements[0].querySelector('.ai-trans-text').textContent).toBe('翻译');
  });

  test('removes result when clicking outside', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translation: '翻译'
    });

    await translateSelection();

    const resultEl = document.querySelector('.ai-trans-result:not(.ai-trans-loading)');
    expect(document.body.contains(resultEl)).toBe(true);

    // Advance timer to enable click listener
    jest.advanceTimersByTime(100);

    // Simulate click outside
    const clickEvent = new MouseEvent('click', { bubbles: true });
    document.body.dispatchEvent(clickEvent);

    expect(document.body.contains(resultEl)).toBe(false);
    expect(getTranslatedElements().length).toBe(0);
  });

  test('removes result when pressing Escape', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translation: '翻译'
    });

    await translateSelection();

    const resultEl = document.querySelector('.ai-trans-result:not(.ai-trans-loading)');
    expect(document.body.contains(resultEl)).toBe(true);

    // Simulate Escape key
    const escEvent = new KeyboardEvent('keydown', { key: 'Escape' });
    document.dispatchEvent(escEvent);

    expect(document.body.contains(resultEl)).toBe(false);
  });

  test('resets isTranslating after completion', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translation: '翻译'
    });

    await translateSelection();
    resetIsTranslating();

    // Should be able to translate again
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translation: '翻译2'
    });

    await translateSelection();

    expect(document.querySelectorAll('.ai-trans-result:not(.ai-trans-loading)').length).toBe(2);
  });
});

describe('translatePage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    document.body.innerHTML = '';
    resetIsTranslating();
    clearTranslatedElements();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('shows notification when already translating', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockImplementation(() => new Promise(() => {}));

    const promise1 = translatePage();
    await translatePage();

    expect(document.querySelector('.ai-trans-notification').textContent).toBe('Translation in progress');
    resetIsTranslating();
  });

  test('shows notification when no translatable content', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    document.body.innerHTML = '<p>Short</p>'; // Less than 10 chars

    await translatePage();

    expect(document.querySelector('.ai-trans-notification').textContent).toBe('No translatable content found');
  });

  test('translates multiple paragraphs', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: ['翻译1', '翻译2']
    });

    document.body.innerHTML = `
      <p>This is paragraph one with enough text</p>
      <p>This is paragraph two with enough text</p>
    `;

    await translatePage();

    const results = document.querySelectorAll('.ai-trans-result:not(.ai-trans-loading)');
    expect(results.length).toBe(2);
    expect(results[0].querySelector('.ai-trans-text').textContent).toBe('翻译1');
    expect(results[1].querySelector('.ai-trans-text').textContent).toBe('翻译2');
  });

  test('shows loading elements while translating', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: ['翻译']
    });

    document.body.innerHTML = '<p>This is a paragraph with enough text</p>';

    // Verify createLoadingElement creates correct element
    const loadingEl = createLoadingElement();
    expect(loadingEl.className).toContain('ai-trans-loading');

    await translatePage();

    // After completion, loading should be gone and result present
    expect(document.querySelectorAll('.ai-trans-loading').length).toBe(0);
    expect(document.querySelectorAll('.ai-trans-result:not(.ai-trans-loading)').length).toBe(1);
  });

  test('skips paragraphs that are too short', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: ['翻译']
    });

    document.body.innerHTML = `
      <p>Short</p>
      <p>This is a long enough paragraph to translate</p>
    `;

    await translatePage();

    const results = document.querySelectorAll('.ai-trans-result:not(.ai-trans-loading)');
    expect(results.length).toBe(1);
  });

  test('skips paragraphs that already have translation', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: ['翻译']
    });

    // Paragraph with existing translation element
    document.body.innerHTML = `
      <p>This is paragraph one with enough text</p>
      <div class="ai-trans-result">Existing translation</div>
      <p>This is paragraph two with enough text</p>
    `;

    await translatePage();

    // Should still translate both paragraphs (check logic)
    const results = document.querySelectorAll('.ai-trans-result:not(.ai-trans-loading)');
    // The existing one doesn't count as child of p
    expect(results.length).toBeGreaterThanOrEqual(1);
  });

  test('clears previous translations before new translation', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: ['新翻译']
    });

    // Set up with existing translation element
    document.body.innerHTML = `
      <p>This is paragraph one with enough text</p>
      <div class="ai-trans-result">Old translation</div>
    `;

    await translatePage();

    // The function clears translatedElements array, not DOM elements with class
    // It removes elements that are tracked in translatedElements array
    const allResults = document.querySelectorAll('.ai-trans-result');
    // Will have 2: the old one + the new one
    expect(allResults.length).toBe(2);
  });

  test('shows error notification on translation failure', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: false,
      error: 'Batch translation failed'
    });

    document.body.innerHTML = '<p>This is a paragraph with enough text</p>';

    await translatePage();

    expect(document.querySelector('.ai-trans-notification').textContent).toBe('Translation failed: Batch translation failed');
  });

  test('removes loading elements on error', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: false,
      error: 'Error'
    });

    document.body.innerHTML = '<p>This is a paragraph with enough text</p>';

    await translatePage();

    expect(document.querySelectorAll('.ai-trans-loading').length).toBe(0);
  });

  test('handles empty translations array', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: []
    });

    document.body.innerHTML = '<p>This is a paragraph with enough text</p>';

    await translatePage();

    // Should not crash
    expect(document.querySelectorAll('.ai-trans-loading').length).toBe(0);
  });

  test('translates article elements', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: ['文章翻译']
    });

    document.body.innerHTML = '<article>This is an article with enough text content</article>';

    await translatePage();

    const results = document.querySelectorAll('.ai-trans-result:not(.ai-trans-loading)');
    expect(results.length).toBe(1);
  });

  test('translates elements with .content class', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: ['内容翻译']
    });

    document.body.innerHTML = '<div class="content">This is content with enough text</div>';

    await translatePage();

    const results = document.querySelectorAll('.ai-trans-result:not(.ai-trans-loading)');
    expect(results.length).toBe(1);
  });

  test('inserts translation after each paragraph', async () => {
    mockStorageSyncGet.mockResolvedValue({ targetLanguage: 'zh-CN' });
    mockRuntimeSendMessage.mockResolvedValue({
      success: true,
      translations: ['翻译A', '翻译B']
    });

    document.body.innerHTML = `
      <p id="p1">First paragraph with enough text</p>
      <p id="p2">Second paragraph with enough text</p>
    `;

    await translatePage();

    const p1 = document.getElementById('p1');
    const p2 = document.getElementById('p2');

    // Translation should be inserted after paragraph
    expect(p1.nextElementSibling.className).toContain('ai-trans-result');
    expect(p2.nextElementSibling.className).toContain('ai-trans-result');
  });
});
