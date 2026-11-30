/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // The first test in a component file pays for loading React Native, which
  // under coverage on a CI runner can pass jest's 5 s default by itself.
  testTimeout: 15000,
  // Parallel agents work in git worktrees under .claude/; their copies of the
  // tests are not this checkout's tests.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/app/**', '!src/**/*.test.{ts,tsx}'],
  coverageThreshold: {
    global: { statements: 90, branches: 80, functions: 90, lines: 90 },
  },
};
