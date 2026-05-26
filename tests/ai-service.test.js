import { jest } from '@jest/globals';
import { AIService } from '../lib/ai-service.js';

// Mock prompt.js module
jest.mock('../lib/prompt.js', () => ({
  buildTranslationPrompt: jest.fn((text, targetLang) => `Translate "${text}" to ${targetLang}`)
}));

describe('AIService', () => {
  let originalFetch;

  beforeAll(() => {
    originalFetch = global.fetch;
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    test('sets endpoint, apiKey, and model from config', () => {
      const config = {
        endpoint: 'https://api.example.com/v1',
        api_key: 'test-key',
        model: 'gpt-4'
      };
      const service = new AIService(config);

      expect(service.endpoint).toBe('https://api.example.com/v1');
      expect(service.apiKey).toBe('test-key');
      expect(service.model).toBe('gpt-4');
    });

    test('accepts apiKey as camelCase alternative', () => {
      const config = {
        endpoint: 'https://api.example.com/v1',
        apiKey: 'test-key-camel',
        model: 'gpt-4'
      };
      const service = new AIService(config);

      expect(service.apiKey).toBe('test-key-camel');
    });

    test('sets default maxRetries to 3', () => {
      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        model: 'gpt-4'
      });

      expect(service.maxRetries).toBe(3);
    });

    test('allows custom maxRetries', () => {
      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        model: 'gpt-4',
        maxRetries: 5
      });

      expect(service.maxRetries).toBe(5);
    });
  });

  describe('translate', () => {
    test('returns translated text on successful API call', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            choices: [{ message: { content: '  Hola  ' } }]
          })
        })
      );

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        apiKey: 'test-key',
        model: 'gpt-4'
      });

      const result = await service.translate('Hello', 'es');
      expect(result).toBe('Hola');
    });

    test('throws immediately on non-429 errors', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 500,
          headers: {
            get: jest.fn(() => null)
          }
        })
      );

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        apiKey: 'test-key',
        model: 'gpt-4'
      });

      await expect(service.translate('Hello', 'es')).rejects.toThrow('API error: 500');
    });

    test('retries on 429 rate limit error', async () => {
      let callCount = 0;
      global.fetch = jest.fn(() => {
        callCount++;
        if (callCount < 3) {
          return Promise.resolve({
            ok: false,
            status: 429,
            headers: {
              get: jest.fn(() => '1')
            }
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            choices: [{ message: { content: 'Hola' } }]
          })
        });
      });

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        apiKey: 'test-key',
        model: 'gpt-4',
        maxRetries: 3
      });

      // Mock sleep to avoid delays in tests
      service.sleep = jest.fn(() => Promise.resolve());

      const result = await service.translate('Hello', 'es');
      expect(result).toBe('Hola');
      expect(callCount).toBe(3);
    });

    test('throws after maxRetries exhausted on persistent 429', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 429,
          headers: {
            get: jest.fn(() => '1')
          }
        })
      );

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        apiKey: 'test-key',
        model: 'gpt-4',
        maxRetries: 3
      });

      // Mock sleep to avoid delays in tests
      service.sleep = jest.fn(() => Promise.resolve());

      await expect(service.translate('Hello', 'es')).rejects.toThrow('API error: 429');
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    test('uses default retry delay when Retry-After header is missing', async () => {
      let callCount = 0;
      let sleepCalls = [];
      global.fetch = jest.fn(() => {
        callCount++;
        if (callCount < 2) {
          return Promise.resolve({
            ok: false,
            status: 429,
            headers: {
              get: jest.fn(() => null) // No Retry-After header
            }
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            choices: [{ message: { content: 'Hola' } }]
          })
        });
      });

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        apiKey: 'test-key',
        model: 'gpt-4',
        maxRetries: 3
      });

      // Capture sleep calls
      service.sleep = jest.fn((ms) => {
        sleepCalls.push(ms);
        return Promise.resolve();
      });

      const result = await service.translate('Hello', 'es');
      expect(result).toBe('Hola');
      expect(sleepCalls[0]).toBe(1000); // Default delay
    });
  });

  describe('callAPI', () => {
    test('builds correct request with model and prompt', async () => {
      let capturedBody;
      global.fetch = jest.fn((url, options) => {
        capturedBody = JSON.parse(options.body);
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            choices: [{ message: { content: 'response' } }]
          })
        });
      });

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        apiKey: 'test-key',
        model: 'gpt-4'
      });

      await service.callAPI('Test prompt');

      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.example.com/v1/chat/completions',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json'
          })
        })
      );
      expect(capturedBody).toEqual({
        model: 'gpt-4',
        messages: [{ role: 'user', content: 'Test prompt' }],
        temperature: 0.3
      });
    });

    test('sets Authorization header when apiKey provided', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            choices: [{ message: { content: 'response' } }]
          })
        })
      );

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        apiKey: 'my-secret-key',
        model: 'gpt-4'
      });

      await service.callAPI('Test prompt');

      expect(global.fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer my-secret-key'
          })
        })
      );
    });

    test('does not set Authorization header when apiKey not provided', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            choices: [{ message: { content: 'response' } }]
          })
        })
      );

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        model: 'gpt-4'
      });

      await service.callAPI('Test prompt');

      const callArgs = global.fetch.mock.calls[0][1];
      expect(callArgs.headers).not.toHaveProperty('Authorization');
    });

    test('throws error with status on failed response', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 401,
          headers: {
            get: jest.fn(() => null)
          }
        })
      );

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        model: 'gpt-4'
      });

      await expect(service.callAPI('Test prompt')).rejects.toMatchObject({
        status: 401,
        message: 'API error: 401'
      });
    });

    test('parses Retry-After header for 429 errors', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 429,
          headers: {
            get: jest.fn((header) => {
              if (header === 'Retry-After') return '2';
              return null;
            })
          }
        })
      );

      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        model: 'gpt-4'
      });

      try {
        await service.callAPI('Test prompt');
      } catch (error) {
        expect(error.retryAfter).toBe(2000);
      }
    });
  });

  describe('sleep', () => {
    test('resolves after specified milliseconds', async () => {
      const service = new AIService({
        endpoint: 'https://api.example.com/v1',
        model: 'gpt-4'
      });

      const start = Date.now();
      await service.sleep(50);
      const elapsed = Date.now() - start;

      expect(elapsed).toBeGreaterThanOrEqual(40);
    });
  });
});
