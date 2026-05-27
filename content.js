let isTranslating = false;
let translatedElements = [];

async function getTargetLanguage() {
  const settings = await chrome.storage.sync.get(['targetLanguage']);
  return settings.targetLanguage || 'zh-CN';
}

async function translateText(text, targetLang) {
  const response = await chrome.runtime.sendMessage({
    type: 'translate',
    text,
    targetLang
  });

  if (!response.success) {
    throw new Error(response.error);
  }

  return response.translation;
}

function createTranslationElement(originalText, translatedText) {
  const container = document.createElement('div');
  container.className = 'ai-trans-result';

  const divider = document.createElement('span');
  divider.className = 'ai-trans-divider';
  divider.textContent = '─────────';

  const text = document.createElement('span');
  text.className = 'ai-trans-text';
  text.textContent = translatedText;

  const copyBtn = document.createElement('button');
  copyBtn.className = 'ai-trans-copy';
  copyBtn.textContent = '📋';
  copyBtn.title = 'Copy translation';
  copyBtn.onclick = (e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(translatedText);
    copyBtn.textContent = '✓';
    setTimeout(() => { copyBtn.textContent = '📋'; }, 1000);
  };

  const closeBtn = document.createElement('button');
  closeBtn.className = 'ai-trans-close';
  closeBtn.textContent = '×';
  closeBtn.title = 'Close';
  closeBtn.onclick = (e) => {
    e.stopPropagation();
    container.remove();
  };

  container.appendChild(divider);
  container.appendChild(text);
  container.appendChild(copyBtn);
  container.appendChild(closeBtn);

  return container;
}

function createLoadingElement() {
  const container = document.createElement('div');
  container.className = 'ai-trans-result ai-trans-loading';
  container.innerHTML = '<span class="ai-trans-divider">─────────</span><span class="ai-trans-text">Translating...</span>';
  return container;
}

async function translateSelection() {
  const selection = window.getSelection();
  const text = selection.toString().trim();

  if (!text) {
    showNotification('No text selected');
    return;
  }

  if (isTranslating) {
    showNotification('Translation in progress');
    return;
  }

  isTranslating = true;

  try {
    const targetLang = await getTargetLanguage();

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();

    const loadingEl = createLoadingElement();
    loadingEl.style.position = 'absolute';
    loadingEl.style.left = `${rect.left + window.scrollX}px`;
    loadingEl.style.top = `${rect.bottom + window.scrollY + 10}px`;
    document.body.appendChild(loadingEl);

    const translation = await translateText(text, targetLang);

    const resultEl = createTranslationElement(text, translation);
    resultEl.style.position = 'absolute';
    resultEl.style.left = `${rect.left + window.scrollX}px`;
    resultEl.style.top = `${rect.bottom + window.scrollY + 10}px`;

    loadingEl.remove();
    document.body.appendChild(resultEl);

    translatedElements.push(resultEl);

    const closeOnClickOutside = (e) => {
      if (!resultEl.contains(e.target)) {
        resultEl.remove();
        translatedElements = translatedElements.filter(el => el !== resultEl);
        document.removeEventListener('click', closeOnClickOutside);
      }
    };
    setTimeout(() => {
      document.addEventListener('click', closeOnClickOutside);
    }, 100);

    const closeOnEsc = (e) => {
      if (e.key === 'Escape') {
        resultEl.remove();
        translatedElements = translatedElements.filter(el => el !== resultEl);
        document.removeEventListener('keydown', closeOnEsc);
      }
    };
    document.addEventListener('keydown', closeOnEsc);

  } catch (error) {
    showNotification(`Translation failed: ${error.message}`);
  } finally {
    isTranslating = false;
  }
}

async function translatePage() {
  if (isTranslating) {
    showNotification('Translation in progress');
    return;
  }

  isTranslating = true;

  try {
    const targetLang = await getTargetLanguage();

    const paragraphs = document.querySelectorAll('p, article, section > div, .content, .post, .article');

    translatedElements.forEach(el => el.remove());
    translatedElements = [];

    const texts = [];
    const elements = [];

    paragraphs.forEach(p => {
      const text = p.textContent.trim();
      if (text.length > 10 && !p.querySelector('.ai-trans-result')) {
        texts.push(text);
        elements.push(p);
      }
    });

    if (texts.length === 0) {
      showNotification('No translatable content found');
      return;
    }

    elements.forEach(el => {
      const loadingEl = createLoadingElement();
      el.insertAdjacentElement('afterend', loadingEl);
      translatedElements.push(loadingEl);
    });

    const translations = await chrome.runtime.sendMessage({
      type: 'translateBatch',
      texts,
      targetLang
    });

    if (!translations.success) {
      throw new Error(translations.error);
    }

    elements.forEach((el, index) => {
      const loadingEl = el.nextElementSibling;
      if (loadingEl && loadingEl.classList.contains('ai-trans-loading')) {
        const resultEl = createTranslationElement(texts[index], translations.translations[index]);
        loadingEl.replaceWith(resultEl);
        translatedElements = translatedElements.filter(e => e !== loadingEl);
        translatedElements.push(resultEl);
      }
    });

  } catch (error) {
    showNotification(`Translation failed: ${error.message}`);
    translatedElements.forEach(el => {
      if (el.classList.contains('ai-trans-loading')) {
        el.remove();
      }
    });
    translatedElements = [];
  } finally {
    isTranslating = false;
  }
}

function showNotification(message) {
  const notification = document.createElement('div');
  notification.className = 'ai-trans-notification';
  notification.textContent = message;
  document.body.appendChild(notification);

  setTimeout(() => {
    notification.classList.add('ai-trans-notification-fade');
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'translateSelection':
      translateSelection();
      break;
    case 'translatePage':
      translatePage();
      break;
  }
});

console.log('AI Translate content script loaded');

// Export functions for testing
export {
  getTargetLanguage,
  translateText,
  createTranslationElement,
  createLoadingElement,
  showNotification,
  translateSelection,
  translatePage
};

// Test helper functions
export function resetIsTranslating() {
  isTranslating = false;
}

export function getTranslatedElements() {
  return [...translatedElements];
}

export function clearTranslatedElements() {
  translatedElements = [];
}
