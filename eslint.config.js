const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'coverage/*', '.expo/*', '.claude/*', 'site/*'] },
  {
    files: ['jest.setup.js', '**/*.test.{ts,tsx}'],
    languageOptions: { globals: { jest: 'readonly' } },
  },
]);
