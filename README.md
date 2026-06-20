# Obsidian Zot

A [Zotero 9](https://www.zotero.org/) plugin that automatically creates and updates [Obsidian](https://obsidian.md/) markdown notes whenever you add, modify, or annotate items in your Zotero library.

Note that this is a completely vibe-coded project built for personal use. It works, but expect some quirks and rough edges. If you want to contribute or have suggestions, open an issue or submit a PR!

## Features

- **Auto-sync** — notes are created or updated the moment you add an item, edit its metadata, attach a PDF, or write annotations
- **Child notes** — Zotero notes (right-click → Add Note) appear in a dedicated section of the markdown file
- **PDF highlights** — annotations are exported with their highlight color (as an emoji), page number, and any attached comment
- **User content preserved** — sections you add in Obsidian (e.g. `# My Thoughts`) survive every sync; only Zotero-driven sections are refreshed
- **Soft delete** — when an item is deleted in Zotero the corresponding note is marked `obsidianZotStatus: deleted` rather than removed from disk
- **Fully customisable template** — replace the default layout with your own Markdown/YAML template using `{{variables}}`

## Requirements

- Zotero 7 or 9
- An Obsidian vault accessible on the same machine

## Installation

1. Download `obsidian-zot.xpi` from the [latest release](https://github.com/mmmaurer/obsidian-zot/releases/latest)
2. In Zotero: **Tools → Add-ons → ⚙ → Install Add-on From File…**
3. Select the downloaded `.xpi` file and restart Zotero

## Configuration

Open **Zotero → Settings → Obsidian Zot**.

| Setting | Description | Default |
|---|---|---|
| **Vault Path** | Absolute path to your Obsidian vault folder | *(required)* |
| **Note Folder** | Subfolder inside the vault where notes are written | `Zotero` |
| **Title Format** | File name pattern — supports `{{title}}`, `{{year}}`, `{{authors}}`, `{{key}}` | `{{title}}` |
| **Note Template** | Full Markdown template (see below). Leave empty to use the built-in default | *(default template)* |

## Default Note Structure

Each note is created from a Markdown template. The built-in default produces:

```markdown
---
title: "The Paper Title"
authors: ["Smith, John", "Doe, Jane"]
year: 2024
type: journalArticle
journal: "Nature"
doi: "10.1234/example"
url: "https://example.com"
zoteroKey: ABC123XY
zoteroLink: "zotero://select/library/items/ABC123XY"
obsidianZotStatus: active
tags:
  - zotero
---

# Abstract

The abstract text…

# Zotero Notes

Content of child notes added via right-click → Add Note in Zotero.

# Highlights

> 🟡 p. 5 — A highlighted sentence from the PDF
>
> *An optional comment on the highlight*

> 🔵 p. 12 — Another highlight in blue
```

## Template Variables

Use any of the following in a custom template:

| Variable | Content |
|---|---|
| `{{title}}` | Item title |
| `{{authors}}` | Authors as a semicolon-separated string |
| `{{authorsArray}}` | Authors as a YAML inline array `["Last, First", …]` |
| `{{firstAuthor}}` | Last name of the first author |
| `{{year}}` | Publication year |
| `{{type}}` | Zotero item type (e.g. `journalArticle`) |
| `{{journal}}` | Journal / publication title |
| `{{publisher}}` | Publisher |
| `{{doi}}` | DOI |
| `{{url}}` | URL |
| `{{key}}` | Zotero item key |
| `{{zoteroLink}}` | Deep link that opens the item in Zotero (`zotero://…`) |
| `{{abstract}}` | Abstract text |
| `{{zoteroNotes}}` | Content of all child notes (Zotero → Add Note) |
| `{{highlights}}` | PDF annotation highlights with color, page, and comments |
| `{{notes}}` | Content you previously wrote below a `## Notes` heading — preserved across updates |

### Highlight colors

Annotations are prefixed with a color emoji matching Zotero's built-in palette:

| Color | Emoji |
|---|---|
| Yellow | 🟡 |
| Red | 🔴 |
| Green | 🟢 |
| Blue | 🔵 |
| Purple | 🟣 |
| Pink | 🩷 |
| Orange | 🟠 |
| Gray | ⬜ |

## How Syncing Works

- **Add / modify item** — the corresponding markdown file is created or updated
- **Add / edit child note** — the parent item's file is updated with the new note content
- **Delete item** — the file's `obsidianZotStatus` is flipped to `deleted`; the file itself is kept so you don't lose your own notes

### User content preservation

When a file already exists, the plugin only rewrites sections whose heading appears in the template. Any section you added yourself — for example:

```markdown
# My Thoughts

This paper challenges the assumptions in …
```

…is kept in place at its original position, regardless of how many times Zotero syncs.

## Building from Source

```bash
git clone https://github.com/mmmaurer/obsidian-zot.git
cd obsidian-zot
npm install
npm run build        # outputs build/obsidian-zot.xpi
```

Requires Node.js 18+.

## License

MIT
