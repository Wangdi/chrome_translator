# AI Translate - Chrome Extension

A Chrome extension that translates web pages using AI services or free translation services with bilingual display.

## Features

- **Full-page Translation**: Translate entire web pages with bilingual display
- **Selection Translation**: Select text and translate with keyboard shortcut
- **AI Service Support**: Use OpenAI-compatible APIs (OpenAI, Ollama, LM Studio, etc.)
- **Free Translation Fallback**: Google Translate and Microsoft Translator as fallback
- **Customizable Shortcuts**: Configure keyboard shortcuts in Chrome

## Installation

1. Download or clone this repository
2. Open `chrome://extensions/` in Chrome
3. Enable "Developer mode" in top right
4. Click "Load unpacked" and select the extension directory

## Configuration

### AI Service Setup

Create a YAML configuration file:

```yaml
profiles:
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-your-api-key"
    model: "gpt-4o-mini"

  - name: "Ollama Local"
    endpoint: "http://localhost:11434/v1"
    model: "qwen2.5:7b"

active_profile: "Ollama Local"
```

Then:
1. Click the extension icon → Settings
2. Paste your YAML config content
3. Select the active profile
4. Save settings

### Keyboard Shortcuts

Default shortcuts:
- `Ctrl+Shift+T` (Mac: `Cmd+Shift+T`): Translate selected text
- `Ctrl+Shift+P` (Mac: `Cmd+Shift+P`): Translate entire page

Customize in `chrome://extensions/shortcuts`

## Usage

1. **Translate Page**: Click extension icon and click "Translate Page"
2. **Translate Selection**: Select text, press `Ctrl+Shift+T`
3. **Copy Translation**: Click the 📋 button in the translation result

## Development

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## License

MIT
