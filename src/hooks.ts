import { Settings } from "./settings";
import {
  extractItemData,
  buildFileName,
  buildNoteContent,
  markAsDeleted,
} from "./noteGenerator";

declare const IOUtils: {
  makeDirectory(path: string, opts?: { createAncestors?: boolean }): Promise<void>;
  readUTF8(path: string): Promise<string>;
  writeUTF8(path: string, data: string): Promise<void>;
  getChildren(path: string): Promise<string[]>;
};

export class Hooks {
  private notifierID: string | null = null;
  private keyToPath = new Map<string, string>();

  async onStartup() {
    await Zotero.Schema.schemaUpdatePromise;
    this.registerNotifier();
  }

  onShutdown() {
    if (this.notifierID !== null) {
      Zotero.Notifier.unregisterObserver(this.notifierID);
      this.notifierID = null;
    }
  }

  private registerNotifier() {
    this.notifierID = Zotero.Notifier.registerObserver(
      {
        notify: (
          event: string,
          type: string,
          ids: string[] | number[],
          extraData: Record<string | number, { key?: string }>
        ) => {
          if (type !== "item") return;
          void this.handleItemEvent(event, ids as number[], extraData);
        },
      },
      ["item"],
      "ObsidianZotNotifier"
    );
  }

  private async handleItemEvent(
    event: string,
    ids: number[],
    extraData: Record<number, { key?: string }>
  ) {
    const folderPath = Settings.noteFolderPath();
    if (!folderPath) {
      if (event === "add") {
        Zotero.alert(
          null as unknown as Window,
          "Obsidian Zot",
          "Vault path not configured.\n\nOpen Zotero → Tools → Obsidian Zot to set the path to your Obsidian vault."
        );
      }
      return;
    }

    // Deduplicate: multiple child events (note + attachment) on the same
    // parent should produce only one file write.
    const toUpsert = new Set<number>();

    for (const id of ids) {
      if (event === "delete") {
        const key = extraData[id]?.key;
        if (key) {
          try { await this.handleDelete(key, folderPath); } catch (e) { Zotero.logError(e as Error); }
        }
        continue;
      }

      if (event !== "add" && event !== "modify") continue;

      let item: Zotero.Item;
      try {
        item = await Zotero.Items.getAsync(id);
      } catch {
        continue;
      }

      if (item.isRegularItem()) {
        toUpsert.add(id);
      } else if (item.isNote() || item.isAttachment()) {
        const pid = item.parentItemID;
        if (pid) toUpsert.add(pid);
      }
    }

    for (const itemID of toUpsert) {
      try {
        await this.handleUpsert(itemID, folderPath);
      } catch (e) {
        Zotero.logError(e as Error);
      }
    }
  }

  private async handleUpsert(itemID: number, folderPath: string) {
    let item: Zotero.Item;
    try {
      item = await Zotero.Items.getAsync(itemID);
    } catch {
      return;
    }
    if (!item.isRegularItem()) return;

    const data = await extractItemData(item);
    const fileName = buildFileName(data);
    const filePath = `${folderPath}/${fileName}`;

    this.keyToPath.set(data.key, filePath);

    await this.ensureDirectory(folderPath);

    let existing: string | undefined;
    try {
      existing = await IOUtils.readUTF8(filePath);
    } catch {
      // File doesn't exist yet — fine.
    }

    const content = buildNoteContent(data, existing);
    await IOUtils.writeUTF8(filePath, content);
  }

  private async handleDelete(key: string, folderPath: string) {
    const filePath =
      this.keyToPath.get(key) ?? (await this.findFileByKey(key, folderPath));
    if (!filePath) return;
    try {
      const existing = await IOUtils.readUTF8(filePath);
      await IOUtils.writeUTF8(filePath, markAsDeleted(existing));
    } catch {
      // File already gone — nothing to do.
    }
  }

  private async findFileByKey(key: string, folderPath: string): Promise<string | undefined> {
    let children: string[];
    try {
      children = await IOUtils.getChildren(folderPath);
    } catch {
      return undefined;
    }
    for (const child of children) {
      if (!child.endsWith(".md")) continue;
      try {
        const header = (await IOUtils.readUTF8(child)).split("\n").slice(0, 40).join("\n");
        if (header.includes(`zoteroKey: ${key}`)) return child;
      } catch {
        continue;
      }
    }
    return undefined;
  }

  private async ensureDirectory(path: string) {
    try {
      await IOUtils.makeDirectory(path, { createAncestors: true });
    } catch {
      // Already exists.
    }
  }
}
