import { Hooks } from "./hooks";
import { DEFAULT_NOTE_TEMPLATE } from "./noteGenerator";

interface StartupArgs {
  id: string;
  version: string;
  rootURI: string;
}

const plugin = {
  id: "",
  version: "",
  rootURI: "",
  hooks: null as Hooks | null,
  defaultTemplate: DEFAULT_NOTE_TEMPLATE,

  async startup({ id, version, rootURI }: StartupArgs) {
    this.id = id;
    this.version = version;
    this.rootURI = rootURI;

    Zotero.PreferencePanes.register({
      id: "obsidian-zot-prefs",
      pluginID: id,
      src: rootURI + "chrome/content/preferences.xhtml",
      scripts: [rootURI + "chrome/content/preferences.js"],
      label: "Obsidian Zot",
    });

    this.hooks = new Hooks();
    await this.hooks.onStartup();
  },

  shutdown() {
    this.hooks?.onShutdown();
    this.hooks = null;
  },
};

// Attach to the Zotero global so bootstrap.js can reach it after loadSubScript.
(Zotero as unknown as Record<string, unknown>).ObsidianZot = plugin;
