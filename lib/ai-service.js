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

        if (error.status === 429) {
          const retryAfter = error.retryAfter || 1000;
          await this.sleep(retryAfter);
          continue;
        }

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
