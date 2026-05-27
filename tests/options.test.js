import { jest } from '@jest/globals';

// Mock ConfigManager before importing options module
const mockParseYaml = jest.fn();
jest.unstable_mockModule('../lib/config.js', () => ({
  ConfigManager: jest.fn().mockImplementation(() => ({
    parseYaml: mockParseYaml
  }))
}));

// Mock chrome APIs
const mockStorageSyncGet = jest.fn();
const mockStorageSyncSet = jest.fn();
const mockStorageLocalGet = jest.fn();
const mockStorageLocalSet = jest.fn();
const mockRuntimeSendMessage = jest.fn();
const mockTabsCreate = jest.fn();

global.chrome = {
  storage: {
    sync: {
      get: mockStorageSyncGet,
      set: mockStorageSyncSet
    },
    local: {
      get: mockStorageLocalGet,
      set: mockStorageLocalSet
    }
  },
  runtime: {
    sendMessage: mockRuntimeSendMessage
  },
  tabs: {
    create: mockTabsCreate
  }
};

// Mock DOM elements
const mockElements = {};
let timeoutCallbacks = [];

function createElementMock(tagName, id) {
  const element = {
    tagName: tagName.toUpperCase(),
    id: id || '',
    value: '',
    textContent: '',
    innerHTML: '',
    className: '',
    disabled: false,
    children: [],
    options: [],
    eventListeners: {},
    appendChild: jest.fn(function(child) {
      this.children.push(child);
      if (this.tagName === 'SELECT') {
        this.options.push(child);
      }
      return child;
    }),
    addEventListener: jest.fn(function(event, handler) {
      this.eventListeners[event] = handler;
    }),
    dispatchEvent: jest.fn(),
    click: function() {
      if (this.eventListeners['click']) {
        return this.eventListeners['click']();
      }
    }
  };
  return element;
}

global.document = {
  getElementById: jest.fn((id) => {
    if (!mockElements[id]) {
      mockElements[id] = createElementMock('div', id);
    }
    return mockElements[id];
  }),
  createElement: jest.fn((tag) => createElementMock(tag)),
  addEventListener: jest.fn((event, handler) => {
    if (event === 'DOMContentLoaded') {
      // Store handler but don't auto-trigger - tests control when
      mockElements._DOMContentLoadedHandler = handler;
    }
  })
};

global.location = { reload: jest.fn() };
global.prompt = jest.fn();
global.setTimeout = jest.fn((fn, delay) => {
  timeoutCallbacks.push({ fn, delay });
  return timeoutCallbacks.length;
});

// Helper to trigger timeout callbacks
function triggerTimeoutCallbacks() {
  timeoutCallbacks.forEach(({ fn }) => {
    if (typeof fn === 'function') fn();
  });
  timeoutCallbacks = [];
}

describe('options.js', () => {
  let loadSettings, loadProfiles, saveSettings, pasteConfig, init;

  beforeEach(async () => {
    // Clear all state
    jest.clearAllMocks();
    Object.keys(mockElements).forEach(key => delete mockElements[key]);
    timeoutCallbacks = [];

    // Re-import module
    const module = await import('../options/options.js');
    loadSettings = module.loadSettings;
    loadProfiles = module.loadProfiles;
    saveSettings = module.saveSettings;
    pasteConfig = module.pasteConfig;
    init = module.init;
  });

  describe('loadSettings', () => {
    it('should load settings from chrome.storage.sync', async () => {
      mockStorageSyncGet.mockResolvedValue({
        targetLanguage: 'ja',
        freeServiceType: 'deepl'
      });
      mockStorageLocalGet.mockResolvedValue({});

      await loadSettings();

      expect(mockStorageSyncGet).toHaveBeenCalledWith(['targetLanguage', 'freeServiceType']);
      expect(mockStorageLocalGet).toHaveBeenCalledWith(['configContent', 'activeProfile']);
      expect(mockElements.defaultTargetLang.value).toBe('ja');
      expect(mockElements.freeService.value).toBe('deepl');
    });

    it('should set default values when storage is empty', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});

      await loadSettings();

      expect(mockElements.defaultTargetLang.value).toBe('zh-CN');
      expect(mockElements.freeService.value).toBe('google');
    });

    it('should load profiles when configContent exists', async () => {
      const yamlContent = `
profiles:
  - name: "TestProfile"
    model: "gpt-4"
active_profile: "TestProfile"
`;
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({
        configContent: yamlContent,
        activeProfile: 'TestProfile'
      });

      mockParseYaml.mockReturnValue({
        profiles: [{ name: 'TestProfile', model: 'gpt-4' }],
        active_profile: 'TestProfile'
      });

      await loadSettings();

      expect(mockParseYaml).toHaveBeenCalledWith(yamlContent);
    });

    it('should not call loadProfiles when no configContent', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});

      await loadSettings();

      expect(mockParseYaml).not.toHaveBeenCalled();
    });
  });

  describe('loadProfiles', () => {
    it('should populate profile list and select elements', () => {
      mockParseYaml.mockReturnValue({
        profiles: [
          { name: 'Profile1', model: 'gpt-4' },
          { name: 'Profile2', model: 'claude-3' }
        ],
        active_profile: 'Profile1'
      });

      loadProfiles('test-yaml', null);

      const profileList = mockElements.profileList;
      expect(profileList.children.length).toBe(2);
      expect(profileList.children[0].textContent).toBe('Profile1 (gpt-4)');
      expect(profileList.children[1].textContent).toBe('Profile2 (claude-3)');
    });

    it('should populate activeProfile select with options', () => {
      mockParseYaml.mockReturnValue({
        profiles: [
          { name: 'OpenAI', model: 'gpt-4o' },
          { name: 'Anthropic', model: 'claude-3' }
        ]
      });

      loadProfiles('test-yaml', null);

      const activeProfile = mockElements.activeProfile;
      // First option is default "-- Select a profile --"
      expect(activeProfile.innerHTML).toContain('-- Select a profile --');
      expect(activeProfile.appendChild).toHaveBeenCalledTimes(2);
    });

    it('should set active profile from parameter', () => {
      mockParseYaml.mockReturnValue({
        profiles: [
          { name: 'Profile1', model: 'gpt-4' },
          { name: 'Profile2', model: 'claude-3' }
        ]
      });

      loadProfiles('test-yaml', 'Profile2');

      expect(mockElements.activeProfile.value).toBe('Profile2');
    });

    it('should set active profile from config.active_profile when no param', () => {
      mockParseYaml.mockReturnValue({
        profiles: [
          { name: 'Profile1', model: 'gpt-4' },
          { name: 'Profile2', model: 'claude-3' }
        ],
        active_profile: 'Profile2'
      });

      loadProfiles('test-yaml', null);

      expect(mockElements.activeProfile.value).toBe('Profile2');
    });

    it('should prioritize parameter over config.active_profile', () => {
      mockParseYaml.mockReturnValue({
        profiles: [
          { name: 'Profile1', model: 'gpt-4' },
          { name: 'Profile2', model: 'claude-3' }
        ],
        active_profile: 'Profile2'
      });

      loadProfiles('test-yaml', 'Profile1');

      expect(mockElements.activeProfile.value).toBe('Profile1');
    });

    it('should enable activeProfile select after loading', () => {
      mockParseYaml.mockReturnValue({
        profiles: [{ name: 'Test', model: 'gpt-4' }]
      });

      loadProfiles('test-yaml', null);

      expect(mockElements.activeProfile.disabled).toBe(false);
    });

    it('should show error message on invalid YAML', () => {
      mockParseYaml.mockImplementation(() => {
        throw new Error('Invalid YAML syntax');
      });

      loadProfiles('invalid-yaml', null);

      expect(mockElements.profileList.innerHTML).toContain('Error');
      expect(mockElements.profileList.innerHTML).toContain('Invalid YAML syntax');
    });

    it('should show error message with error class', () => {
      mockParseYaml.mockImplementation(() => {
        throw new Error('Test error');
      });

      loadProfiles('invalid-yaml', null);

      expect(mockElements.profileList.innerHTML).toContain('class="error"');
    });

    it('should clear profile list before populating', () => {
      mockParseYaml.mockReturnValue({
        profiles: [{ name: 'Test', model: 'gpt-4' }]
      });

      loadProfiles('test-yaml', null);

      expect(mockElements.profileList.innerHTML).toBe(''); // Cleared first
      expect(mockElements.profileList.appendChild).toHaveBeenCalled();
    });
  });

  describe('saveSettings', () => {
    it('should save settings to chrome.storage.sync', async () => {
      mockStorageSyncSet.mockResolvedValue();
      mockStorageLocalSet.mockResolvedValue();
      mockRuntimeSendMessage.mockResolvedValue();

      // Ensure elements exist
      document.getElementById('defaultTargetLang');
      document.getElementById('freeService');
      document.getElementById('activeProfile');

      mockElements.defaultTargetLang.value = 'en';
      mockElements.freeService.value = 'google';
      mockElements.activeProfile.value = 'Profile1';

      await saveSettings();

      expect(mockStorageSyncSet).toHaveBeenCalledWith({
        targetLanguage: 'en',
        freeServiceType: 'google'
      });
    });

    it('should save activeProfile to chrome.storage.local', async () => {
      mockStorageSyncSet.mockResolvedValue();
      mockStorageLocalSet.mockResolvedValue();
      mockRuntimeSendMessage.mockResolvedValue();

      // Ensure elements exist
      document.getElementById('defaultTargetLang');
      document.getElementById('freeService');
      document.getElementById('activeProfile');

      mockElements.activeProfile.value = 'TestProfile';

      await saveSettings();

      expect(mockStorageLocalSet).toHaveBeenCalledWith({
        activeProfile: 'TestProfile'
      });
    });

    it('should send reloadConfig message', async () => {
      mockStorageSyncSet.mockResolvedValue();
      mockStorageLocalSet.mockResolvedValue();
      mockRuntimeSendMessage.mockResolvedValue();

      await saveSettings();

      expect(mockRuntimeSendMessage).toHaveBeenCalledWith({ type: 'reloadConfig' });
    });

    it('should show saved status', async () => {
      mockStorageSyncSet.mockResolvedValue();
      mockStorageLocalSet.mockResolvedValue();
      mockRuntimeSendMessage.mockResolvedValue();

      await saveSettings();

      expect(mockElements.saveStatus.textContent).toBe('Saved!');
    });

    it('should clear saved status after timeout', async () => {
      mockStorageSyncSet.mockResolvedValue();
      mockStorageLocalSet.mockResolvedValue();
      mockRuntimeSendMessage.mockResolvedValue();

      await saveSettings();

      expect(global.setTimeout).toHaveBeenCalledWith(expect.any(Function), 2000);
      expect(mockElements.saveStatus.textContent).toBe('Saved!');

      // Trigger the timeout callback
      triggerTimeoutCallbacks();

      expect(mockElements.saveStatus.textContent).toBe('');
    });
  });

  describe('pasteConfig', () => {
    it('should save config content when user provides input', async () => {
      mockStorageLocalSet.mockResolvedValue();
      mockParseYaml.mockReturnValue({
        profiles: [{ name: 'Test', model: 'gpt-4' }]
      });

      global.prompt.mockReturnValue('test yaml content');

      await pasteConfig();

      expect(mockStorageLocalSet).toHaveBeenCalledWith({ configContent: 'test yaml content' });
      expect(mockParseYaml).toHaveBeenCalledWith('test yaml content');
    });

    it('should not save when user cancels prompt', async () => {
      global.prompt.mockReturnValue(null);

      await pasteConfig();

      expect(mockStorageLocalSet).not.toHaveBeenCalled();
      expect(mockParseYaml).not.toHaveBeenCalled();
    });

    it('should not save when user provides empty string', async () => {
      global.prompt.mockReturnValue('');

      await pasteConfig();

      expect(mockStorageLocalSet).not.toHaveBeenCalled();
      expect(mockParseYaml).not.toHaveBeenCalled();
    });

    it('should call loadProfiles with null activeProfile', async () => {
      mockStorageLocalSet.mockResolvedValue();
      mockParseYaml.mockReturnValue({
        profiles: [{ name: 'Test', model: 'gpt-4' }]
      });

      global.prompt.mockReturnValue('valid-yaml');

      await pasteConfig();

      // loadProfiles is called with (content, null)
      expect(mockParseYaml).toHaveBeenCalled();
    });
  });

  describe('init', () => {
    it('should call loadSettings', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});

      await init();

      expect(mockStorageSyncGet).toHaveBeenCalled();
    });

    it('should set up pasteConfigBtn click handler', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});

      await init();

      expect(mockElements.pasteConfigBtn.addEventListener).toHaveBeenCalledWith('click', pasteConfig);
    });

    it('should set up reloadConfigBtn click handler', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});
      mockRuntimeSendMessage.mockResolvedValue();

      await init();

      expect(mockElements.reloadConfigBtn.addEventListener).toHaveBeenCalledWith('click', expect.any(Function));
    });

    it('should set up saveBtn click handler', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});

      await init();

      expect(mockElements.saveBtn.addEventListener).toHaveBeenCalledWith('click', saveSettings);
    });

    it('should set up configureShortcuts click handler', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});

      await init();

      expect(mockElements.configureShortcuts.addEventListener).toHaveBeenCalledWith('click', expect.any(Function));
    });
  });

  describe('reloadConfig button handler', () => {
    it('should send reloadConfig message and reload page', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});
      mockRuntimeSendMessage.mockResolvedValue();

      await init();

      // Get the reloadConfigBtn handler
      const handler = mockElements.reloadConfigBtn.eventListeners['click'];
      await handler();

      expect(mockRuntimeSendMessage).toHaveBeenCalledWith({ type: 'reloadConfig' });
      expect(global.location.reload).toHaveBeenCalled();
    });
  });

  describe('configureShortcuts handler', () => {
    it('should open chrome://extensions/shortcuts URL', async () => {
      mockStorageSyncGet.mockResolvedValue({});
      mockStorageLocalGet.mockResolvedValue({});

      await init();

      const handler = mockElements.configureShortcuts.eventListeners['click'];
      const mockEvent = { preventDefault: jest.fn() };

      handler(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockTabsCreate).toHaveBeenCalledWith({ url: 'chrome://extensions/shortcuts' });
    });
  });

  describe('DOMContentLoaded', () => {
    it('should register DOMContentLoaded listener on document', async () => {
      // Clear the mock to reset call count
      global.document.addEventListener.mockClear();

      // Re-import module to trigger DOMContentLoaded registration
      jest.resetModules();
      await import('../options/options.js');

      expect(global.document.addEventListener).toHaveBeenCalledWith('DOMContentLoaded', expect.any(Function));
    });
  });

  describe('loadProfiles edge cases', () => {
    it('should handle empty profiles array', () => {
      mockParseYaml.mockReturnValue({
        profiles: []
      });

      loadProfiles('test-yaml', null);

      expect(mockElements.activeProfile.disabled).toBe(false);
      expect(mockElements.profileList.children.length).toBe(0);
    });

    it('should handle profile without model', () => {
      mockParseYaml.mockReturnValue({
        profiles: [{ name: 'NoModelProfile' }]
      });

      loadProfiles('test-yaml', null);

      expect(mockElements.profileList.children[0].textContent).toBe('NoModelProfile (undefined)');
    });

    it('should set default select option before profiles', () => {
      mockParseYaml.mockReturnValue({
        profiles: [{ name: 'Test', model: 'gpt-4' }]
      });

      loadProfiles('test-yaml', null);

      expect(mockElements.activeProfile.innerHTML).toContain('-- Select a profile --');
    });
  });

  describe('saveSettings with error handling', () => {
    it('should propagate storage sync set failure', async () => {
      mockStorageSyncSet.mockRejectedValue(new Error('Storage sync error'));

      await expect(saveSettings()).rejects.toThrow('Storage sync error');
    });

    it('should propagate storage local set failure', async () => {
      mockStorageSyncSet.mockResolvedValue();
      mockStorageLocalSet.mockRejectedValue(new Error('Storage local error'));

      await expect(saveSettings()).rejects.toThrow('Storage local error');
    });

    it('should propagate runtime message failure', async () => {
      mockStorageSyncSet.mockResolvedValue();
      mockStorageLocalSet.mockResolvedValue();
      mockRuntimeSendMessage.mockRejectedValue(new Error('Runtime error'));

      await expect(saveSettings()).rejects.toThrow('Runtime error');
    });
  });

  describe('pasteConfig error handling', () => {
    it('should propagate storage local set failure', async () => {
      mockStorageLocalSet.mockRejectedValue(new Error('Storage error'));
      global.prompt.mockReturnValue('content');

      await expect(pasteConfig()).rejects.toThrow('Storage error');
    });
  });
});
