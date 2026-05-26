import { AIService } from './ai-service.js';
import { FreeService, FreeServiceType } from './free-service.js';

export class Translator {
  constructor(config = {}) {
    this.aiConfig = config.aiConfig;
    this.freeServiceType = config.freeServiceType || FreeServiceType.GOOGLE;

    if (this.aiConfig) {
      this.aiService = new AIService(this.aiConfig);
    }
    this.freeService = new FreeService(this.freeServiceType);
  }

  async translate(text, targetLang) {
    if (this.aiService) {
      try {
        return await this.aiService.translate(text, targetLang);
      } catch (error) {
        console.error('AI service failed:', error.message);
      }
    }

    return this.freeService.translateWithFallback(text, targetLang);
  }

  async translateBatch(texts, targetLang) {
    return Promise.all(texts.map(text => this.translate(text, targetLang)));
  }

  hasAIService() {
    return !!this.aiService;
  }

  getServiceName() {
    if (this.aiConfig) {
      return this.aiConfig.name || `AI (${this.aiConfig.model})`;
    }
    return `Free (${this.freeServiceType})`;
  }
}
