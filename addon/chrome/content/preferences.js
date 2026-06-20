"use strict";

const PREF_KEY = "extensions.obsidian-zot.noteTemplate";

function ObsidianZotPrefsInit() {
  const textarea = document.getElementById("note-template");
  if (!textarea) return;

  // Remove the automatic preference binding — we handle save/restore manually
  // so we can show the default template when the pref is empty.
  textarea.removeAttribute("preference");

  const stored = Zotero.Prefs.get(PREF_KEY, true);
  const defaultTemplate = Zotero.ObsidianZot?.defaultTemplate ?? "";

  textarea.value = (typeof stored === "string" && stored) ? stored : defaultTemplate;

  textarea.addEventListener("input", () => {
    Zotero.Prefs.set(PREF_KEY, textarea.value, true);
  });
}
