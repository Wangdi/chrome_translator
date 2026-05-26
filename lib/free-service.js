export const FreeServiceType = {
  GOOGLE: 'google',
  MICROSOFT: 'microsoft'
};

export class FreeService {
  constructor(serviceType = FreeServiceType.GOOGLE) {
    this.serviceType = serviceType;
  }

  async translate(text, targetLang) {
    switch (this.serviceType) {
      case FreeServiceType.GOOGLE:
        return this.translateGoogle(text, targetLang);
      case FreeServiceType.MICROSOFT:
        return this.translateMicrosoft(text, targetLang);
      default:
        throw new Error(`Unknown service type: ${this.serviceType}`);
    }
  }

  async translateGoogle(text, targetLang) {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Google Translate error: ${response.status}`);
    }

    const data = await response.json();
    const translation = data[0].map(item => item[0]).join('');
    return translation;
  }

  async translateMicrosoft(text, targetLang) {
    const tokenUrl = 'https://edge.microsoft.com/translate/auth';

    const tokenResponse = await fetch(tokenUrl);
    if (!tokenResponse.ok) {
      throw new Error(`Microsoft token error: ${tokenResponse.status}`);
    }
    const tokenData = await tokenResponse.json();
    const token = tokenData[0].Text;

    const translateUrl = 'https://api-edge.cognitive.microsofttranslator.com/translate';
    const params = new URLSearchParams({
      to: targetLang,
      'api-version': '3.0'
    });

    const response = await fetch(`${translateUrl}?${params}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify([{ Text: text }])
    });

    if (!response.ok) {
      throw new Error(`Microsoft Translator error: ${response.status}`);
    }

    const data = await response.json();
    return data[0].translations[0].text;
  }

  async translateWithFallback(text, targetLang) {
    try {
      return await this.translate(text, targetLang);
    } catch (error) {
      const alternateType = this.serviceType === FreeServiceType.GOOGLE
        ? FreeServiceType.MICROSOFT
        : FreeServiceType.GOOGLE;

      const alternateService = new FreeService(alternateType);
      return alternateService.translate(text, targetLang);
    }
  }
}
