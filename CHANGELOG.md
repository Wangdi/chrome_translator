# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- GitHub Actions CI/CD workflow for automated testing
- Contributing guidelines (CONTRIBUTING.md)
- MIT License file
- Proper extension icons (16x16, 48x48, 128x128)

## [1.0.0] - 2025-05-27

### Added
- **Translation Features**
  - Full-page translation with bilingual display
  - Selection translation with floating bubble
  - Automatic language detection
  - 10 target languages supported

- **AI Service Support**
  - OpenAI-compatible API integration
  - Multiple profile configuration via YAML
  - Support for: OpenAI, Ollama, LM Studio, DeepSeek, etc.
  - Automatic retry with exponential backoff

- **Free Translation Services**
  - Google Translate integration
  - Microsoft Translator integration
  - Automatic fallback when AI fails

- **User Interface**
  - Extension popup with translate button
  - Settings page for configuration
  - Target language selector
  - Service status display

- **Keyboard Shortcuts**
  - `Ctrl+Shift+T` (Mac: `Cmd+Shift+T`) - Translate selection
  - `Ctrl+Shift+P` (Mac: `Cmd+Shift+P`) - Translate page
  - Customizable via Chrome's shortcuts page

- **Dark Mode**
  - Automatic theme detection
  - Dark mode compatible UI

- **Testing**
  - 275 test cases
  - 10 test suites
  - Comprehensive coverage of core modules

[Unreleased]: https://github.com/Wangdi/chrome_translator/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/Wangdi/chrome_translator/releases/tag/v1.0.0
