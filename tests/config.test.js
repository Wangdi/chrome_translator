import { ConfigManager } from '../lib/config.js';

describe('ConfigManager', () => {
  describe('parseYaml', () => {
    it('should parse valid YAML config', () => {
      const yaml = `
profiles:
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-test"
    model: "gpt-4o-mini"
active_profile: "OpenAI"
`;
      const manager = new ConfigManager();
      const config = manager.parseYaml(yaml);

      expect(config.profiles).toHaveLength(1);
      expect(config.profiles[0].name).toBe('OpenAI');
      expect(config.profiles[0].endpoint).toBe('https://api.openai.com/v1');
      expect(config.active_profile).toBe('OpenAI');
    });

    it('should throw on invalid YAML', () => {
      const manager = new ConfigManager();
      expect(() => manager.parseYaml('invalid: [')).toThrow();
    });

    it('should throw on missing profiles', () => {
      const manager = new ConfigManager();
      expect(() => manager.parseYaml('active_profile: "test"')).toThrow('No profiles defined');
    });
  });

  describe('getActiveProfile', () => {
    it('should return the active profile', () => {
      const manager = new ConfigManager();
      manager.parseYaml(`
profiles:
  - name: "Profile1"
    endpoint: "https://api.example.com"
    model: "model1"
  - name: "Profile2"
    endpoint: "https://api2.example.com"
    model: "model2"
active_profile: "Profile2"
`);
      const profile = manager.getActiveProfile();
      expect(profile.name).toBe('Profile2');
    });

    it('should return first profile if active_profile not set', () => {
      const manager = new ConfigManager();
      manager.parseYaml(`
profiles:
  - name: "Profile1"
    endpoint: "https://api.example.com"
    model: "model1"
`);
      const profile = manager.getActiveProfile();
      expect(profile.name).toBe('Profile1');
    });

    it('should return null if no profiles', () => {
      const manager = new ConfigManager();
      manager.parseYaml('profiles: []');
      expect(manager.getActiveProfile()).toBeNull();
    });
  });

  describe('validateProfile', () => {
    it('should validate required fields', () => {
      const manager = new ConfigManager();
      const validProfile = {
        name: 'Test',
        endpoint: 'https://api.example.com',
        model: 'gpt-4'
      };
      expect(manager.validateProfile(validProfile)).toBe(true);
    });

    it('should throw on missing endpoint', () => {
      const manager = new ConfigManager();
      const invalidProfile = {
        name: 'Test',
        model: 'gpt-4'
      };
      expect(() => manager.validateProfile(invalidProfile)).toThrow('endpoint is required');
    });

    it('should throw on missing model', () => {
      const manager = new ConfigManager();
      const invalidProfile = {
        name: 'Test',
        endpoint: 'https://api.example.com'
      };
      expect(() => manager.validateProfile(invalidProfile)).toThrow('model is required');
    });
  });

  describe('getConfig', () => {
    it('should return the parsed config', () => {
      const manager = new ConfigManager();
      const yaml = `
profiles:
  - name: "OpenAI"
    endpoint: "https://api.openai.com/v1"
    api_key: "sk-test"
    model: "gpt-4o-mini"
active_profile: "OpenAI"
`;
      manager.parseYaml(yaml);
      const config = manager.getConfig();

      expect(config).toBeDefined();
      expect(config.profiles).toHaveLength(1);
      expect(config.active_profile).toBe('OpenAI');
    });

    it('should return null if no config parsed', () => {
      const manager = new ConfigManager();
      expect(manager.getConfig()).toBeNull();
    });

    it('should return the same config object reference', () => {
      const manager = new ConfigManager();
      manager.parseYaml(`
profiles:
  - name: "Test"
    endpoint: "https://api.example.com"
    model: "model"
`);
      const config1 = manager.getConfig();
      const config2 = manager.getConfig();

      expect(config1).toBe(config2);
    });
  });
});
