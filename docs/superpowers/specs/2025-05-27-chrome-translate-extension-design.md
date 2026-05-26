# Chrome AI Translate Extension - Design Specification

**Date:** 2025-05-27
**Status:** Draft

---

## 1. Overview

A Chrome extension that provides web page translation using AI services or free translation services. Supports both full-page translation and selected text translation with bilingual display.

---

## 2. Features

### 2.1 Translation Modes

| Mode | Trigger | Output |
|------|---------|--------|
| Full-page Translation | Click extension icon / Shortcut | Bilingual display, translation below each paragraph |
| Selection Translation | Select text + Shortcut (Ctrl+Shift+T) | Bubble below selection, original on top, translation below |

### 2.2 Translation Service Priority

```
1. User-configured AI service (priority)
      ↓ Not configured
2. User-selected free service (Google / Microsoft)
```

### 2.3 AI Service Configuration

**Configuration Format:** YAML file

**Supported Services:** OpenAI-compatible APIs (OpenAI, Ollama, LM Studio, etc.)

**Configuration Structure:**
```yaml
profiles:
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-xxx"
    model: "gpt-4o-mini"

  - name: "Ollama Local"
    endpoint: "http://localhost:11434/v1"
    model: "qwen2.5:7b"

  - name: "LM Studio"
    endpoint: "http://localhost:1234/v1"
    model: "local-model"

active_profile: "Ollama Local"
```

**Configuration Management:**
- User specifies YAML file path in settings
- Extension loads and parses configuration
- Multiple profiles supported with switchable active profile

### 2.4 Free Translation Services

- Google Translate
- Microsoft Translator
- User selects preferred service in settings
- Used as fallback when AI service not configured

### 2.5 Target Language

- Auto-detect source language
- Translate to user-configured default target language
- Default: Browser language or user-specified language

---

## 3. User Interface

### 3.1 Extension Popup

```
┌─────────────────────────────┐
│ 🌐 Translate                │
├─────────────────────────────┤
│ 翻译全文 [翻译]             │
│                             │
│ 目标语言: [简体中文 ▼]      │
│ 服务: [Ollama Local ▼]      │
│                             │
│ ⚙️ 设置                     │
└─────────────────────────────┘
```

**Components:**
- Translate button
- Target language selector
- Current service display / switcher
- Settings link

### 3.2 Settings Page

**Modules:**

| Module | Function |
|--------|----------|
| Service Configuration | YAML file path, profile display, active profile switch |
| Free Service Preference | Default free service selection |
| Shortcut Settings | Display current shortcut, link to Chrome settings |
| Target Language | Default target language setting |

### 3.3 Full-page Translation Display

**DOM Injection:** Insert translation below each paragraph

```html
<p class="ai-trans-original">Original paragraph...</p>
<div class="ai-trans-result">
  <span class="ai-trans-divider">─────────</span>
  <span class="ai-trans-text">译文段落...</span>
  <button class="ai-trans-copy" title="Copy">📋</button>
</div>
```

**Visual Design:**
- Translation area distinguishable from original (color, background)
- Loading state during translation
- Collapsible/expandable translation areas

### 3.4 Selection Translation Bubble

**Position:** Below selected text, not covering original

```
┌─────────────────────────────────┐
│ Selected text here...           │
│ ─────────────────────────────── │
│ 选中的文本...                    │
│                      [📋 复制]  │
└─────────────────────────────────┘
         ▲
         │
   选中的文本
```

**Interaction:**
- Click outside or press Esc to close
- Copy button to copy translation
- Consistent styling with full-page translation

---

## 4. Technical Architecture

### 4.1 Extension Structure

```
translate-extension/
├── manifest.json
├── background.js              # Service Worker
├── content.js                 # Content script (page injection)
├── popup/
│   ├── popup.html
│   ├── popup.js
│   └── popup.css
├── options/
│   ├── options.html
│   ├── options.js
│   └── options.css
├── lib/
│   ├── translator.js          # Translation service abstraction
│   ├── ai-service.js          # AI service calls
│   ├── free-service.js        # Free service calls
│   └── config.js              # Configuration parser
├── styles/
│   └── injected.css           # Injected page styles
└── assets/
    └── icons/
```

### 4.2 Core Modules

**translator.js - Translation Service Abstraction**
```javascript
class Translator {
  constructor(config)
  async translate(text, targetLang)
  // Auto-select AI or free service
}
```

**ai-service.js - AI Service**
```javascript
class AIService {
  constructor(endpoint, apiKey, model)
  async translate(text, targetLang)
  // OpenAI-compatible API call
}
```

**free-service.js - Free Service**
```javascript
class FreeService {
  constructor(serviceType) // 'google' | 'microsoft'
  async translate(text, targetLang)
}
```

**config.js - Configuration Parser**
```javascript
class ConfigManager {
  async loadConfig(filePath)
  parseYaml(content)
  getActiveProfile()
}
```

### 4.3 Data Flow

```
User triggers translation
         │
         ▼
content.js captures text
         │
         ▼
Send message to background.js
         │
         ▼
background.js reads config
         │
         ▼
Select translation service (AI > Free)
         │
         ▼
Call translation API
         │
         ▼
Return translation to content.js
         │
         ▼
content.js injects DOM to display translation
```

### 4.4 Storage

| Data | Storage Location |
|------|------------------|
| YAML config file path | chrome.storage.local |
| Free service preference | chrome.storage.sync |
| Default target language | chrome.storage.sync |
| AI Profile cache | chrome.storage.local |

### 4.5 Permissions

```json
{
  "permissions": [
    "storage",
    "activeTab"
  ],
  "host_permissions": [
    "<all_urls>"
  ]
}
```

---

## 5. Error Handling

### 5.1 AI Service Errors

| Error | Handling |
|-------|----------|
| API key invalid | Show error message, prompt to check config |
| Endpoint unreachable | Retry with backoff, then fallback to free service |
| Rate limited | Show message, suggest free service or wait |
| Model not found | Show error, prompt to check model name |

### 5.2 Free Service Errors

| Error | Handling |
|-------|----------|
| Service unavailable | Try alternate free service |
| Network error | Show error, suggest retry |

### 5.3 Content Script Errors

| Error | Handling |
|-------|----------|
| Cannot access page | Show notification (restricted pages) |
| DOM injection failed | Log error, graceful degradation |

---

## 6. Prompt Design (AI Translation)

### 6.1 Translation Prompt Template

```
You are a professional translator. Translate the following text to {target_language}.

Rules:
1. Preserve the original formatting and structure
2. Do not add any explanations or notes
3. Only output the translation, nothing else
4. Maintain the tone and style of the original text

Text to translate:
{text}
```

### 6.2 Full-page Translation Strategy

- Split content into paragraphs
- Batch translate to reduce API calls
- Merge results maintaining original structure

---

## 7. Testing Strategy

### 7.1 Unit Tests

- Config parsing (YAML)
- Translation service selection logic
- Error handling

### 7.2 Integration Tests

- AI service API calls (mocked)
- Free service API calls (mocked)
- Content script DOM injection

### 7.3 E2E Tests

- Full translation workflow
- Selection translation workflow
- Settings configuration

---

## 8. Future Considerations

- PDF translation support
- Subtitle translation (video sites)
- Translation history
- Custom prompt templates
- More free translation services
