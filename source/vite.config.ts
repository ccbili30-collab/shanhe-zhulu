import { relief } from "./tools/relief";
import { defineConfig } from "vite";

// Keep the renderer and the two terrain datasets cacheable when the client
// changes. These are boot-time dependencies, including in a local offline run.
export default defineConfig(({ mode }) => ({
  plugins: [relief],
  server: {
    watch: {
      ignored: ["**/qa/**", "**/dist/**", "**/.local/**", "**/山河逐鹿.html"],
    },
  },
  build: {
    ...(mode === "solo"
      ? {
          modulePreload: false,
          cssCodeSplit: false,
          rollupOptions: { output: { inlineDynamicImports: true } },
        }
      : {
          rollupOptions: {
            output: {
              manualChunks(id) {
                if (id.includes("/node_modules/three/")) return "three";
                if (id.includes("/node_modules/lucide/")) return "symbols";
                if (id.includes("/game/atlas.json")) return "plain";
                if (id.includes("/game/regions.json")) return "regions";
                if (id.includes("/src/game/")) return "simulation";
                if (id.includes("/src/view/")) return "scenery";
              },
            },
          },
        }),
  },
}));
