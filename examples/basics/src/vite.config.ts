// The Tinker preset for this folder, which is the app root of the example's i18n settings: its
// tinker.json and its i18n/ catalogs. The `tinker` CLI reads its config from here. The example's
// own dev server and build use ../vite.config.ts, which serves this folder as its root.
import { defineConfig, type Plugin } from "vite";
import { tinkerConfig } from "@tinker/compiler";

const config = tinkerConfig();

export default defineConfig({
  resolve: { alias: [...config.aliases] },
  plugins: [...config.plugins] as Plugin[],
});
