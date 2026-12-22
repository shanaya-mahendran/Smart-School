/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/tests"],
  testMatch: ["<rootDir>/tests/unit/**/*.test.ts", "<rootDir>/tests/integration/**/*.test.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
    "^next/headers$": "<rootDir>/tests/mocks/next-headers.ts",
    "^next/cache$": "<rootDir>/tests/mocks/next-cache.ts",
  },
  setupFiles: ["<rootDir>/tests/setup/jest.setup.ts"],
  globalSetup: "<rootDir>/tests/jest.globalSetup.cjs",
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        diagnostics: false,
        tsconfig: {
          module: "commonjs",
          moduleResolution: "node",
          esModuleInterop: true,
          allowJs: true,
          resolveJsonModule: true,
          jsx: "react-jsx",
          strict: true,
          skipLibCheck: true,
          baseUrl: ".",
          paths: { "@/*": ["./*"] },
        },
      },
    ],
  },
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json"],
  testTimeout: 20000,
  maxWorkers: 1,
  collectCoverageFrom: [
    "lib/**/*.ts",
    "actions/**/*.ts",
    "middleware.ts",
    "components/**/*.tsx",
    "app/**/*.tsx",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "json-summary"],
};
