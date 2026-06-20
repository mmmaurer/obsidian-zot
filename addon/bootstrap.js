/* global Services, Zotero */

async function startup({ id, version, rootURI }) {
  // Load the compiled plugin bundle into the Zotero global scope.
  // The bundle sets Zotero.ObsidianZot and exports the plugin object.
  Services.scriptloader.loadSubScript(rootURI + "content/index.js");
  await Zotero.ObsidianZot.startup({ id, version, rootURI });
}

function shutdown() {
  Zotero.ObsidianZot?.shutdown();
}

function install() {}
function uninstall() {}
