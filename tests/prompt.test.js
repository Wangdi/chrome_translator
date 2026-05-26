import { TRANSLATION_PROMPT, buildTranslationPrompt } from '../lib/prompt.js';

describe('Prompt Module', () => {
  describe('TRANSLATION_PROMPT constant', () => {
    it('should be a non-empty string', () => {
      expect(typeof TRANSLATION_PROMPT).toBe('string');
      expect(TRANSLATION_PROMPT.length).toBeGreaterThan(0);
    });

    it('should contain placeholder for target_language', () => {
      expect(TRANSLATION_PROMPT).toContain('{target_language}');
    });

    it('should contain placeholder for text', () => {
      expect(TRANSLATION_PROMPT).toContain('{text}');
    });

    it('should include translation rules', () => {
      expect(TRANSLATION_PROMPT.toLowerCase()).toContain('preserv');
      expect(TRANSLATION_PROMPT).toContain('formatting');
    });
  });

  describe('buildTranslationPrompt', () => {
    it('should replace target_language placeholder', () => {
      const result = buildTranslationPrompt('Hello', 'Chinese');
      expect(result).toContain('Chinese');
      expect(result).not.toContain('{target_language}');
    });

    it('should replace text placeholder', () => {
      const result = buildTranslationPrompt('Hello world', 'Chinese');
      expect(result).toContain('Hello world');
      expect(result).not.toContain('{text}');
    });

    it('should handle empty text', () => {
      const result = buildTranslationPrompt('', 'Chinese');
      expect(result).toContain('Text to translate:');
      expect(result).not.toContain('{text}');
    });

    it('should handle special characters in text', () => {
      const specialText = 'Hello\nWorld\t"Quotes" \'Apostrophes\'';
      const result = buildTranslationPrompt(specialText, 'Chinese');
      expect(result).toContain('Hello');
      expect(result).toContain('World');
      expect(result).toContain('Quotes');
      expect(result).toContain('Apostrophes');
    });

    it('should handle various target languages', () => {
      const languages = ['Chinese', 'Japanese', 'Spanish', 'French', 'German'];
      languages.forEach(lang => {
        const result = buildTranslationPrompt('Test', lang);
        expect(result).toContain(lang);
      });
    });

    it('should only replace each placeholder once', () => {
      const result = buildTranslationPrompt('Hello', 'Chinese');
      const targetLangCount = (result.match(/Chinese/g) || []).length;
      expect(targetLangCount).toBe(1);
    });

    it('should preserve prompt structure', () => {
      const result = buildTranslationPrompt('Test', 'Chinese');
      expect(result).toContain('You are a professional translator');
      expect(result).toContain('Rules:');
      expect(result).toContain('Text to translate:');
    });
  });
});
