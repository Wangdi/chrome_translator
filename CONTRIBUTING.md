# Contributing to AI Translate

Thank you for your interest in contributing to AI Translate! This document provides guidelines and instructions for contributing.

## Code of Conduct

By participating in this project, you agree to maintain a respectful and inclusive environment. Please be considerate of others and follow standard open-source community guidelines.

## How to Contribute

### Reporting Bugs

If you find a bug, please create an issue with:

1. **Clear title** describing the problem
2. **Steps to reproduce** the issue
3. **Expected behavior** vs actual behavior
4. **Environment details** (Chrome version, OS, extension version)
5. **Screenshots** if applicable

### Suggesting Features

Feature suggestions are welcome! Please create an issue with:

1. **Clear title** describing the feature
2. **Use case** - why would this feature be useful?
3. **Proposed solution** - how should it work?
4. **Alternatives considered** - other approaches you've thought about

### Pull Requests

1. **Fork** the repository
2. **Create a branch** for your changes:
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make your changes** following the code style
4. **Add tests** for new functionality
5. **Run tests** to ensure nothing is broken:
   ```bash
   npm test
   ```
6. **Commit** with clear messages:
   ```bash
   git commit -m "Add: feature description"
   ```
7. **Push** to your fork:
   ```bash
   git push origin feature/your-feature-name
   ```
8. **Create a Pull Request** with:
   - Description of changes
   - Reference to related issues
   - Screenshots for UI changes

## Development Setup

### Prerequisites

- Node.js 18+
- npm
- Chrome browser for testing

### Getting Started

```bash
# Clone your fork
git clone https://github.com/YOUR_USERNAME/chrome_translator.git
cd chrome_translator

# Install dependencies
npm install

# Run tests
npm test

# Load extension in Chrome
# 1. Open chrome://extensions/
# 2. Enable Developer mode
# 3. Click "Load unpacked"
# 4. Select the project directory
```

## Code Style

### JavaScript

- Use ES6+ syntax (const/let, arrow functions, template literals)
- Use async/await for asynchronous code
- Add JSDoc comments for public functions
- Follow existing naming conventions

### CSS

- Use kebab-case for class names (e.g., `.ai-trans-result`)
- Use CSS custom properties for theming when possible
- Support dark mode with `@media (prefers-color-scheme: dark)`

### Commit Messages

Follow conventional commits:

- `Add:` - New feature
- `Fix:` - Bug fix
- `Update:` - Enhancement to existing feature
- `Refactor:` - Code refactoring
- `Docs:` - Documentation changes
- `Test:` - Adding or updating tests

## Project Structure

```
chrome_translator/
├── background.js           # Service worker - handles messages and commands
├── content.js              # Content script - DOM manipulation and translation display
├── lib/                    # Core library modules
│   ├── translator.js       # Translation service abstraction
│   ├── ai-service.js       # AI API calls (OpenAI-compatible)
│   ├── free-service.js     # Free translation services
│   ├── config.js           # YAML config parser
│   └── prompt.js           # Translation prompt template
├── popup/                  # Extension popup UI
├── options/                # Settings page
├── styles/                 # Injected CSS
├── tests/                  # Jest test files
└── assets/                 # Icons and static assets
```

## Testing

### Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test -- tests/ai-service.test.js

# Run in watch mode
npm run test:watch
```

### Writing Tests

- Place test files in `tests/` directory
- Follow naming convention: `*.test.js`
- Use Jest as the test framework
- Mock Chrome APIs and external services
- Aim for high coverage on core modules

### Test Categories

1. **Unit Tests** - Test individual functions and classes
2. **Integration Tests** - Test module interactions
3. **UI Tests** - Test popup and options pages

## Extension Development Tips

### Debugging

1. **Background script**: `chrome://extensions/` → Click "Service Worker" link
2. **Content script**: Use page DevTools console
3. **Popup/Options**: Right-click on the page → Inspect

### Hot Reloading

Chrome doesn't auto-reload extensions. After code changes:

1. Go to `chrome://extensions/`
2. Click the refresh icon on the extension card
3. Or use the "Reload" button in the extension's settings page

### Testing with Different Profiles

Create test YAML configurations for different scenarios:

```yaml
# Test with mock endpoint
profiles:
  - name: "Test Mock"
    endpoint: "http://localhost:3000/v1"
    model: "test-model"
active_profile: "Test Mock"
```

## Questions?

Feel free to create an issue with the "question" label, or start a discussion in the repository.

Thank you for contributing! 🎉
