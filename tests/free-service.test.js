import { jest } from '@jest/globals';
import { FreeService, FreeServiceType } from '../lib/free-service.js';

describe('FreeServiceType', () => {
  it('should have GOOGLE constant with value "google"', () => {
    expect(FreeServiceType.GOOGLE).toBe('google');
  });

  it('should have MICROSOFT constant with value "microsoft"', () => {
    expect(FreeServiceType.MICROSOFT).toBe('microsoft');
  });

  it('should have exactly two service types', () => {
    const keys = Object.keys(FreeServiceType);
    expect(keys).toHaveLength(2);
    expect(keys).toContain('GOOGLE');
    expect(keys).toContain('MICROSOFT');
  });
});

describe('FreeService', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('constructor', () => {
    it('should default to Google service type', () => {
      const service = new FreeService();
      expect(service.serviceType).toBe(FreeServiceType.GOOGLE);
    });

    it('should accept explicit Google service type', () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      expect(service.serviceType).toBe(FreeServiceType.GOOGLE);
    });

    it('should accept explicit Microsoft service type', () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);
      expect(service.serviceType).toBe(FreeServiceType.MICROSOFT);
    });
  });

  describe('translate()', () => {
    it('should route to Google translate when service type is Google', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      // Google API response: outer array containing array of translation segments
      const mockResponse = [[['Hello', 'Hola', null, null]]];
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await service.translate('test', 'es');

      expect(result).toBe('Hello');
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('translate.googleapis.com')
      );
    });

    it('should route to Microsoft translate when service type is Microsoft', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'mock-token' }])
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{
            translations: [{ text: 'Translated text' }]
          }])
        });

      const result = await service.translate('test', 'es');

      expect(result).toBe('Translated text');
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('should throw error for unknown service type', async () => {
      const service = new FreeService('unknown-type');

      await expect(service.translate('test', 'es'))
        .rejects.toThrow('Unknown service type: unknown-type');
    });
  });

  describe('translateGoogle()', () => {
    it('should successfully translate text using Google API', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      // Google API response: data[0] is array of segments, each segment[0] is translation
      const mockResponse = [
        [
          ['Hello', 'Original1', null, null],
          ['World', 'Original2', null, null]
        ]
      ];
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await service.translateGoogle('Hello World', 'es');

      expect(result).toBe('HelloWorld');
    });

    it('should construct correct URL with target language', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([[['test', null, null, null]]])
      });

      await service.translateGoogle('hello', 'zh-CN');

      const calledUrl = global.fetch.mock.calls[0][0];
      expect(calledUrl).toContain('tl=zh-CN');
      expect(calledUrl).toContain('sl=auto');
      expect(calledUrl).toContain('client=gtx');
    });

    it('should properly encode special characters in text', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([[['test', null, null, null]]])
      });

      const specialText = 'hello & goodbye?param=value';
      await service.translateGoogle(specialText, 'es');

      const calledUrl = global.fetch.mock.calls[0][0];
      expect(calledUrl).toContain(encodeURIComponent(specialText));
      expect(calledUrl).toContain('hello%20%26%20goodbye%3Fparam%3Dvalue');
    });

    it('should throw error when Google API returns non-ok response', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 429
      });

      await expect(service.translateGoogle('test', 'es'))
        .rejects.toThrow('Google Translate error: 429');
    });

    it('should throw error when Google API returns 500', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 500
      });

      await expect(service.translateGoogle('test', 'es'))
        .rejects.toThrow('Google Translate error: 500');
    });

    it('should join multiple translation segments correctly', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      const mockResponse = [
        [
          ['Hello', 'Hola', null, null],
          [' World', 'Mundo', null, null],
          ['!', '!', null, null]
        ]
      ];
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockResponse)
      });

      const result = await service.translateGoogle('Hola Mundo!', 'en');

      expect(result).toBe('Hello World!');
    });
  });

  describe('translateMicrosoft()', () => {
    it('should successfully translate text using Microsoft API', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'test-auth-token' }])
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{
            translations: [{ text: 'Hola Mundo' }]
          }])
        });

      const result = await service.translateMicrosoft('Hello World', 'es');

      expect(result).toBe('Hola Mundo');
    });

    it('should fetch token from correct endpoint', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'token' }])
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ translations: [{ text: 'test' }] }])
        });

      await service.translateMicrosoft('test', 'es');

      const tokenCall = global.fetch.mock.calls[0][0];
      expect(tokenCall).toBe('https://edge.microsoft.com/translate/auth');
    });

    it('should send correct request to translation API', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'test-bearer-token' }])
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ translations: [{ text: 'test' }] }])
        });

      await service.translateMicrosoft('Hello', 'fr');

      const translateCall = global.fetch.mock.calls[1];
      const translateUrl = translateCall[0];
      const translateOptions = translateCall[1];

      expect(translateUrl).toContain('https://api-edge.cognitive.microsofttranslator.com/translate');
      expect(translateUrl).toContain('to=fr');
      expect(translateUrl).toContain('api-version=3.0');
      expect(translateOptions.method).toBe('POST');
      expect(translateOptions.headers.Authorization).toBe('Bearer test-bearer-token');
      expect(translateOptions.headers['Content-Type']).toBe('application/json');
      expect(translateOptions.body).toBe(JSON.stringify([{ Text: 'Hello' }]));
    });

    it('should throw error when token fetch fails', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 401
      });

      await expect(service.translateMicrosoft('test', 'es'))
        .rejects.toThrow('Microsoft token error: 401');
    });

    it('should throw error when token fetch returns 503', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 503
      });

      await expect(service.translateMicrosoft('test', 'es'))
        .rejects.toThrow('Microsoft token error: 503');
    });

    it('should throw error when translation API fails', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'valid-token' }])
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 403
        });

      await expect(service.translateMicrosoft('test', 'es'))
        .rejects.toThrow('Microsoft Translator error: 403');
    });

    it('should throw error when translation API returns 500', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'valid-token' }])
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 500
        });

      await expect(service.translateMicrosoft('test', 'es'))
        .rejects.toThrow('Microsoft Translator error: 500');
    });
  });

  describe('translateWithFallback()', () => {
    it('should return translation without fallback on success', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([[['Translated', null, null, null]]])
      });

      const result = await service.translateWithFallback('test', 'es');

      expect(result).toBe('Translated');
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('should fallback to Microsoft when Google fails', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 429
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'fallback-token' }])
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{
            translations: [{ text: 'Fallback Translation' }]
          }])
        });

      const result = await service.translateWithFallback('test', 'es');

      expect(result).toBe('Fallback Translation');
      expect(global.fetch).toHaveBeenCalledTimes(3);
    });

    it('should fallback to Google when Microsoft fails', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 503
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([[['Google Fallback', null, null, null]]])
        });

      const result = await service.translateWithFallback('test', 'es');

      expect(result).toBe('Google Fallback');
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('should use fallback on Google network error', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);

      global.fetch = jest.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'token' }])
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{
            translations: [{ text: 'Microsoft Result' }]
          }])
        });

      const result = await service.translateWithFallback('test', 'de');

      expect(result).toBe('Microsoft Result');
    });

    it('should use fallback on Microsoft token error', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 401
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([[['Google Result', null, null, null]]])
        });

      const result = await service.translateWithFallback('test', 'fr');

      expect(result).toBe('Google Result');
    });

    it('should use fallback on Microsoft translation error', async () => {
      const service = new FreeService(FreeServiceType.MICROSOFT);

      global.fetch = jest.fn()
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([{ Text: 'token' }])
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 400
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve([[['Google Backup', null, null, null]]])
        });

      const result = await service.translateWithFallback('test', 'ja');

      expect(result).toBe('Google Backup');
    });
  });

  describe('URL encoding for special characters', () => {
    it('should encode ampersand in Google translation', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([[['result', null, null, null]]])
      });

      await service.translateGoogle('Tom & Jerry', 'es');

      const url = global.fetch.mock.calls[0][0];
      expect(url).toContain('Tom%20%26%20Jerry');
    });

    it('should encode question mark in Google translation', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([[['result', null, null, null]]])
      });

      await service.translateGoogle('What?', 'es');

      const url = global.fetch.mock.calls[0][0];
      expect(url).toContain('What%3F');
    });

    it('should encode equals sign in Google translation', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([[['result', null, null, null]]])
      });

      await service.translateGoogle('x = y', 'es');

      const url = global.fetch.mock.calls[0][0];
      expect(url).toContain('x%20%3D%20y');
    });

    it('should encode non-ASCII characters in Google translation', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([[['result', null, null, null]]])
      });

      await service.translateGoogle('中文翻译', 'en');

      const url = global.fetch.mock.calls[0][0];
      expect(url).toContain(encodeURIComponent('中文翻译'));
    });

    it('should encode URL characters in Google translation', async () => {
      const service = new FreeService(FreeServiceType.GOOGLE);
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve([[['result', null, null, null]]])
      });

      await service.translateGoogle('https://example.com/path?a=1&b=2', 'es');

      const url = global.fetch.mock.calls[0][0];
      expect(url).toContain('https%3A%2F%2Fexample.com');
    });
  });
});
