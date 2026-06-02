# AI Translate - Chrome Extension

[![Tests](https://github.com/Wangdi/chrome_translator/actions/workflows/test.yml/badge.svg)](https://github.com/Wangdi/chrome_translator/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A Chrome extension that translates web pages using AI services or free translation services with bilingual display.

## Features

- **Full-page Translation**: Translate entire web pages with bilingual display
- **Selection Translation**: Select text and translate with keyboard shortcut
- **AI Service Support**: Use OpenAI-compatible APIs (OpenAI, Ollama, LM Studio, etc.)
- **Free Translation Fallback**: Google Translate and Microsoft Translator as fallback
- **Customizable Shortcuts**: Configure keyboard shortcuts in Chrome
- **Dark Mode Support**: Automatically adapts to dark/light theme
- **Multi-language**: Support for 10+ target languages

## Installation

### From Source (Developer Mode)

1. Download or clone this repository:
   ```bash
   git clone https://github.com/Wangdi/chrome_translator.git
   ```

2. Open `chrome://extensions/` in Chrome

3. Enable **"Developer mode"** in the top right corner

4. Click **"Load unpacked"** and select the `chrome_translator` directory

5. The extension icon should appear in your Chrome toolbar

### From Chrome Web Store

*Coming soon*

## Configuration

### AI Service Setup

Create a YAML configuration with your AI service profiles:

```yaml
profiles:
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-your-api-key-here"
    model: "gpt-4o-mini"

  - name: "Ollama Local"
    endpoint: "http://localhost:11434/v1"
    model: "qwen2.5:7b"

  - name: "LM Studio"
    endpoint: "http://localhost:1234/v1"
    model: "local-model"

  - name: "DeepSeek"
    endpoint: "https://api.deepseek.com/v1"
    api_key: "your-deepseek-api-key"
    model: "deepseek-chat"

active_profile: "Ollama Local"
```

Then configure in the extension:

1. Click the extension icon → **Settings** (⚙️)
2. Click **"Paste YAML Config"** and paste your configuration
3. Select the **Active Profile** from the dropdown
4. Click **"Save Settings"**

### Free Translation Services

When AI service is not configured or fails, the extension falls back to free services:

- **Google Translate** (default) - Fast and reliable
- **Microsoft Translator** - Alternative option

You can set your preferred free service in Settings.

### Keyboard Shortcuts

| Action | Default Shortcut |
|--------|------------------|
| Translate selected text | `Ctrl+Shift+T` (Mac: `Cmd+Shift+T`) |
| Translate entire page | `Ctrl+Shift+P` (Mac: `Cmd+Shift+P`) |

To customize shortcuts:
1. Go to `chrome://extensions/shortcuts`
2. Find "AI Translate" and click the edit button
3. Press your desired key combination

## Usage

### Translate Selected Text

1. Select any text on a web page
2. Press `Ctrl+Shift+T` (or your custom shortcut)
3. A translation bubble appears below the selection
4. Click 📋 to copy the translation
5. Click × or press `Escape` to close

### Translate Entire Page

1. Click the extension icon in the toolbar
2. Click **"Translate Page"** button
3. Or press `Ctrl+Shift+P` shortcut
4. Translations appear below each paragraph

### Change Target Language

1. Click the extension icon
2. Select your target language from the dropdown
3. The setting is saved automatically

## Supported Languages (25 languages)

| Code | Language | Code | Language |
|------|----------|------|----------|
| zh-CN | 简体中文 | zh-TW | 繁體中文 |
| ja | 日本語 | ko | 한국어 |
| en | English | es | Español |
| fr | Français | de | Deutsch |
| ru | Русский | pt | Português |
| it | Italiano | nl | Nederlands |
| pl | Polski | tr | Türkçe |
| vi | Tiếng Việt | th | ไทย |
| id | Bahasa Indonesia | ms | Bahasa Melayu |
| ar | العربية | hi | हिन्दी |
| bn | বাংলা | uk | Українська |
| cs | Čeština | sv | Svenska |
| da | Dansk | | |

## Development

### Prerequisites

- Node.js 18+
- npm

### Setup

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

### Project Structure

```
chrome_translator/
├── manifest.json           # Extension manifest (MV3)
├── background.js           # Service worker
├── content.js              # Content script (page injection)
├── lib/
│   ├── translator.js       # Translation service abstraction
│   ├── ai-service.js       # AI API calls
│   ├── free-service.js     # Free translation services
│   ├── config.js           # YAML config parser
│   └── prompt.js           # Translation prompt template
├── popup/                  # Extension popup UI
├── options/                # Settings page
├── styles/                 # Injected CSS
├── tests/                  # Jest test files
└── assets/                 # Icons and static assets
```

### Testing

The project has comprehensive test coverage:

- **275 test cases** across 10 test suites
- Unit tests for all core modules
- Integration tests for service interactions
- Mocked Chrome API tests

```bash
# Run all tests
npm test

# Run specific test file
npm test -- tests/ai-service.test.js

# Run with coverage
npm test -- --coverage
```

## Troubleshooting

### Common Issues

**Q: Translation shows "AI service failed" error**

A: Check your AI service configuration:
- Verify the API endpoint is correct
- Ensure your API key is valid
- Check if the model name is correct
- Try the free translation service as fallback

**Q: Extension doesn't work on certain pages**

A: Some pages are restricted:
- Chrome internal pages (chrome://)
- Chrome Web Store pages
- Other extension pages

**Q: Keyboard shortcuts not working**

A: 
- Check if shortcuts are configured in `chrome://extensions/shortcuts`
- Shortcuts may conflict with other extensions or system shortcuts
- Try a different key combination

**Q: Translation is slow**

A: 
- AI translation takes longer than free services
- Consider using a local model (Ollama) for faster response
- Check your network connection

**Q: Dark mode not working properly**

A: The extension uses CSS `prefers-color-scheme` media query. Make sure your system/Chrome is set to dark mode.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## Changelog

### v1.0.0 (2025-05-27)

- Initial release
- Full-page and selection translation
- AI service support (OpenAI-compatible APIs)
- Free translation fallback (Google, Microsoft)
- Keyboard shortcuts
- Dark mode support
- 10 target languages

## License

MIT License - see [LICENSE](LICENSE) for details.

## Acknowledgments

- OpenAI for the GPT API
- Google Translate and Microsoft Translator for free translation services
- js-yaml for YAML parsing
