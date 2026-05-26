import yaml from 'js-yaml';

export class ConfigManager {
  constructor() {
    this.config = null;
  }

  parseYaml(content) {
    try {
      this.config = yaml.load(content);
    } catch (e) {
      throw new Error(`Failed to parse YAML: ${e.message}`);
    }

    if (!this.config.profiles || !Array.isArray(this.config.profiles)) {
      throw new Error('No profiles defined in config');
    }

    return this.config;
  }

  getActiveProfile() {
    if (!this.config || !this.config.profiles || this.config.profiles.length === 0) {
      return null;
    }

    const activeName = this.config.active_profile;
    if (activeName) {
      const profile = this.config.profiles.find(p => p.name === activeName);
      if (profile) return profile;
    }

    return this.config.profiles[0];
  }

  validateProfile(profile) {
    if (!profile.endpoint) {
      throw new Error('Profile endpoint is required');
    }
    if (!profile.model) {
      throw new Error('Profile model is required');
    }
    return true;
  }

  getConfig() {
    return this.config;
  }
}
