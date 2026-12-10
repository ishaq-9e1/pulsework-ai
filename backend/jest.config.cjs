module.exports = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/jest/**/*.test.js"],
  setupFilesAfterEnv: ["<rootDir>/tests/jest/setup.cjs"],
  transform: {},
  resetModules: false,
  restoreMocks: true,
  clearMocks: true,
  testTimeout: 30000,
  maxWorkers: 1,
  collectCoverageFrom: ["controllers/authController.js", "controllers/userController.js", "controllers/profileImageController.js", "middleware/auth.js", "model/user.js"],
  coverageDirectory: "coverage",
};
