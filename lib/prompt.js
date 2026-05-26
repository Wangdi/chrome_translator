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
