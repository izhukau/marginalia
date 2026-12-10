import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/test/**/*.test.ts", "apps/server/test/**/*.test.ts"],
    coverage: {
      include: ["packages/core/src/**", "apps/server/src/**"],
      exclude: ["apps/server/src/index.ts", "apps/server/src/serve.ts"],
    },
  },
});
