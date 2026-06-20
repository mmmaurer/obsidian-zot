import { defineConfig } from "zotero-plugin-scaffold";

export default defineConfig({
  source: ["src", "addon"],
  dist: "build",
  name: "Obsidian Zot",
  id: "mmmaurer+obsidianzot@protonmail.com",
  namespace: "ObsidianZot",
  build: {
    // Copy everything in addon/ as static assets.
    assets: "addon/**/*.*",
    prefs: {
      // Explicit prefix avoids the scaffold reading package.json#config.prefsPrefix.
      prefix: "extensions.obsidian-zot",
      prefixPrefKeys: false,
      dts: "typings/prefs.d.ts",
    },
    // We ship our own manifest.json in addon/ — disable auto-generation.
    makeManifest: {
      enable: false,
    },
    esbuildOptions: [
      {
        entryPoints: ["src/index.ts"],
        bundle: true,
        target: "firefox128",
        outfile: "build/addon/content/index.js",
        format: "iife",
      },
    ],
  },
});
