/**
 * @jest-environment node
 */

import { jest } from '@jest/globals';

// Mock AIService module
jest.unstable_mockModule('../lib/ai-service.js', () => ({
  AIService: jest.fn()
}));

// Mock FreeService module
jest.unstable_mockModule('../lib/free-service.js', () => ({
  FreeService: jest.fn(),
  FreeServiceType: {
    GOOGLE: 'google',
    BING: 'bing',
    DEEPL: 'deepl'
  }
}));

const { AIService } = await import('../lib/ai-service.js');
const { FreeService, FreeServiceType } = await import('../lib/free-service.js');
const { Translator } = await import('../lib/translator.js');

describe('Translator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    test('creates instance with no config (free service only)', () => {
      const translator = new Translator();

      expect(AIService).not.toHaveBeenCalled();
      expect(FreeService).toHaveBeenCalledWith(FreeServiceType.GOOGLE);
      expect(translator.hasAIService()).toBe(false);
    });

    test('creates instance with aiConfig (AI service enabled)', () => {
      const aiConfig = { apiKey: 'test-key', model: 'gpt-4' };
      const translator = new Translator({ aiConfig });

      expect(AIService).toHaveBeenCalledWith(aiConfig);
      expect(FreeService).toHaveBeenCalledWith(FreeServiceType.GOOGLE);
      expect(translator.hasAIService()).toBe(true);
    });

    test('creates instance with custom freeServiceType', () => {
      const translator = new Translator({
        freeServiceType: FreeServiceType.DEEPL
      });

      expect(AIService).not.toHaveBeenCalled();
      expect(FreeService).toHaveBeenCalledWith(FreeServiceType.DEEPL);
    });
  });

  describe('translate', () => {
    test('uses AI service when available', async () => {
      const mockTranslate = jest.fn()
        .mockResolvedValue('AI translated text');

      AIService.mockImplementation(() => ({
        translate: mockTranslate
      }));

      const aiConfig = { apiKey: 'test-key', model: 'gpt-4' };
      const translator = new Translator({ aiConfig });

      const result = await translator.translate('Hello', 'zh');

      expect(result).toBe('AI translated text');
      expect(mockTranslate).toHaveBeenCalledWith('Hello', 'zh');
    });

    test('falls back to free service on AI failure', async () => {
      const mockAITranslate = jest.fn()
        .mockRejectedValue(new Error('AI service error'));

      const mockFreeTranslate = jest.fn()
        .mockReturnValue('Free translated text');

      AIService.mockImplementation(() => ({
        translate: mockAITranslate
      }));

      FreeService.mockImplementation(() => ({
        translateWithFallback: mockFreeTranslate
      }));

      const aiConfig = { apiKey: 'test-key', model: 'gpt-4' };
      const translator = new Translator({ aiConfig });

      const result = await translator.translate('Hello', 'zh');

      expect(result).toBe('Free translated text');
      expect(mockFreeTranslate).toHaveBeenCalledWith('Hello', 'zh');
    });

    test('uses free service when no AI configured', async () => {
      const mockFreeTranslate = jest.fn()
        .mockReturnValue('Free translated text');

      FreeService.mockImplementation(() => ({
        translateWithFallback: mockFreeTranslate
      }));

      const translator = new Translator();

      const result = await translator.translate('Hello', 'zh');

      expect(result).toBe('Free translated text');
      expect(mockFreeTranslate).toHaveBeenCalledWith('Hello', 'zh');
    });
  });

  describe('translateBatch', () => {
    test('translates multiple texts', async () => {
      const mockFreeTranslate = jest.fn()
        .mockReturnValueOnce('Translation 1')
        .mockReturnValueOnce('Translation 2')
        .mockReturnValueOnce('Translation 3');

      FreeService.mockImplementation(() => ({
        translateWithFallback: mockFreeTranslate
      }));

      const translator = new Translator();

      const texts = ['Hello', 'World', 'Test'];
      const results = await translator.translateBatch(texts, 'zh');

      expect(results).toEqual(['Translation 1', 'Translation 2', 'Translation 3']);
      expect(mockFreeTranslate).toHaveBeenCalledTimes(3);
    });

    test('processes in parallel', async () => {
      const callOrder = [];

      const mockFreeTranslate = jest.fn()
        .mockImplementation(async (text) => {
          callOrder.push(`start-${text}`);
          await new Promise(resolve => setTimeout(resolve, 10));
          callOrder.push(`end-${text}`);
          return `translated-${text}`;
        });

      FreeService.mockImplementation(() => ({
        translateWithFallback: mockFreeTranslate
      }));

      const translator = new Translator();

      const texts = ['A', 'B', 'C'];
      const startTime = Date.now();
      const results = await translator.translateBatch(texts, 'zh');
      const duration = Date.now() - startTime;

      // All translations should start before any finish (parallel)
      expect(callOrder.slice(0, 3)).toEqual(
        expect.arrayContaining(['start-A', 'start-B', 'start-C'])
      );

      // Results should be in order
      expect(results).toEqual(['translated-A', 'translated-B', 'translated-C']);

      // Should complete faster than sequential (3 * 10ms = 30ms)
      expect(duration).toBeLessThan(50);
    });
  });

  describe('hasAIService', () => {
    test('returns true when AI service is configured', () => {
      AIService.mockImplementation(() => ({ translate: jest.fn() }));

      const translator = new Translator({
        aiConfig: { apiKey: 'test-key' }
      });

      expect(translator.hasAIService()).toBe(true);
    });

    test('returns false when no AI service configured', () => {
      const translator = new Translator();

      expect(translator.hasAIService()).toBe(false);
    });
  });

  describe('getServiceName', () => {
    test('returns AI config name when provided', () => {
      AIService.mockImplementation(() => ({ translate: jest.fn() }));

      const translator = new Translator({
        aiConfig: { apiKey: 'test-key', name: 'My AI Service', model: 'gpt-4' }
      });

      expect(translator.getServiceName()).toBe('My AI Service');
    });

    test('returns AI model name when config name not provided', () => {
      AIService.mockImplementation(() => ({ translate: jest.fn() }));

      const translator = new Translator({
        aiConfig: { apiKey: 'test-key', model: 'gpt-4' }
      });

      expect(translator.getServiceName()).toBe('AI (gpt-4)');
    });

    test('returns free service type when no AI configured', () => {
      const translator = new Translator({
        freeServiceType: FreeServiceType.DEEPL
      });

      expect(translator.getServiceName()).toBe('Free (deepl)');
    });
  });
});
