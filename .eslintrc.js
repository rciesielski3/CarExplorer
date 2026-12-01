// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: 'expo',
  ignorePatterns: ['/dist/*'],
  overrides: [
    {
      // require() inside jest.mock factories is the standard Jest idiom
      files: ['**/__tests__/**', '**/*.test.{ts,tsx}'],
      rules: { '@typescript-eslint/no-require-imports': 'off' },
    },
  ],
};
