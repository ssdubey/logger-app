const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'node_modules/*', '.expo/*', 'ios/*', 'android/*', 'coverage/*'],
  },
  {
    // Application use cases must stay independent of Expo and SQLite adapters.
    files: ['src/services/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'react',
            'react-native',
            'expo',
            'expo-*',
            '**/data/sqlite/**',
            '@/data/sqlite/**',
          ],
        },
      ],
    },
  },
  {
    // Enforce architectural boundary: domain layer must remain platform-independent
    files: ['src/domain/**/*.ts', 'src/domain/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            'react',
            'react-native',
            'expo',
            'expo-*',
            '@/platform/ios/*',
            '@/platform/android/*',
            '@/app/*',
            '@/components/*',
          ],
        },
      ],
    },
  },
]);
