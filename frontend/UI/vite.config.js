import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { searchForWorkspaceRoot } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],

  // Allow only the existing workspace and the root local audio directory.
  server: {
    fs: {
      allow: [
        searchForWorkspaceRoot(fileURLToPath(new URL(".", import.meta.url))),
        fileURLToPath(new URL("../../local-songs", import.meta.url)),
      ],
    },
  },

  test: {
    environment: "jsdom",
  },
});