import { defineConfig } from "vitest/config";

// Pruebas de Security Rules: requieren Firebase Emulator Suite (npm run test:rules).
export default defineConfig({
  test: {
    include: ["tests/rules/**/*.test.ts"],
    environment: "node",
    testTimeout: 20000,
    fileParallelism: false,
  },
});
