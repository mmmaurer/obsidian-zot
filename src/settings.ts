const PREF = "extensions.obsidian-zot";

// All calls pass `true` (global) so Zotero reads/writes the full key directly
// rather than prepending the "extensions.zotero." branch prefix.

export const Settings = {
  get vaultPath(): string {
    return (Zotero.Prefs.get(`${PREF}.vaultPath`, true) as string) ?? "";
  },
  set vaultPath(v: string) {
    Zotero.Prefs.set(`${PREF}.vaultPath`, v, true);
  },

  get noteFolder(): string {
    return (Zotero.Prefs.get(`${PREF}.noteFolder`, true) as string) ?? "Zotero";
  },
  set noteFolder(v: string) {
    Zotero.Prefs.set(`${PREF}.noteFolder`, v, true);
  },

  get titleFormat(): string {
    return (Zotero.Prefs.get(`${PREF}.titleFormat`, true) as string) ?? "{{title}}";
  },
  set titleFormat(v: string) {
    Zotero.Prefs.set(`${PREF}.titleFormat`, v, true);
  },

  get includeMetadata(): boolean {
    const val = Zotero.Prefs.get(`${PREF}.includeMetadata`, true);
    return val === undefined ? true : (val as boolean);
  },
  set includeMetadata(v: boolean) {
    Zotero.Prefs.set(`${PREF}.includeMetadata`, v, true);
  },

  get noteTemplate(): string {
    return (Zotero.Prefs.get(`${PREF}.noteTemplate`, true) as string) ?? "";
  },
  set noteTemplate(v: string) {
    Zotero.Prefs.set(`${PREF}.noteTemplate`, v, true);
  },

  noteFolderPath(): string {
    const vault = this.vaultPath.trim();
    if (!vault) return "";
    const sub = this.noteFolder.trim();
    return sub ? `${vault}/${sub}` : vault;
  },
};
