import { Settings } from "./settings";
import { sanitizeFilename, htmlToMarkdown, extractYear, yamlEscape } from "./utils";

export const DEFAULT_NOTE_TEMPLATE = `---
title: "{{title}}"
aliases: {{aliases}}
authors: {{authorsArray}}
year: {{year}}
type: {{type}}
journal: "{{journal}}"
publisher: "{{publisher}}"
doi: "{{doi}}"
url: "{{url}}"
zoteroKey: {{key}}
zoteroLink: "{{zoteroLink}}"
obsidianZotStatus: active
tags:
  - zotero
---

# Abstract

{{abstract}}

# Zotero Notes

{{zoteroNotes}}

# Highlights

{{highlights}}
`;

export interface ItemData {
  key: string;
  title: string;
  authors: string[];
  aliases: string[];
  year: string;
  itemType: string;
  journal: string;
  publisher: string;
  doi: string;
  url: string;
  abstract: string;
  zoteroLink: string;
  notes: string;
  highlights: string;
}

/** Return the last name from a Zotero creator stored as "Last, First". */
function getLastName(author: string): string {
  return author.split(",")[0]?.trim() ?? "";
}

function getFirstAuthorLastName(authors: string[]): string {
  return authors.length > 0 ? getLastName(authors[0]) : "";
}

/**
 * Build the two Obsidian aliases used for in-text and parenthetical citations.
 *
 * 1 author:   "Smith (2024)"          / "(Smith, 2024)"
 * 2 authors:  "Smith and Doe (2024)"  / "(Smith and Doe, 2024)"
 * 3+ authors: "Smith et al. (2024)"   / "(Smith et al., 2024)"
 */
export function buildAliases(authors: string[], year: string): string[] {
  if (!authors.length || !year) return [];

  const first = getLastName(authors[0]);
  if (!first) return [];

  let authorPart: string;
  if (authors.length === 1) {
    authorPart = first;
  } else if (authors.length === 2) {
    const second = getLastName(authors[1]);
    authorPart = second ? `${first} and ${second}` : first;
  } else {
    authorPart = `${first} et al.`;
  }

  return [`${authorPart} (${year})`, `(${authorPart}, ${year})`];
}

// ---------------------------------------------------------------------------
// Data extraction
// ---------------------------------------------------------------------------

export async function extractItemData(item: Zotero.Item): Promise<ItemData> {
  const creators = item.getCreators();
  const authors = creators
    .filter((c) => Zotero.CreatorTypes.getName(c.creatorTypeID) === "author")
    .map((c) => {
      if (c.lastName && c.firstName) return `${c.lastName}, ${c.firstName}`;
      return c.lastName || (c as { name?: string }).name || "";
    })
    .filter(Boolean);

  // Child Zotero note items — use getAsync so uncached notes are loaded from DB
  const noteIDs: number[] = item.getNotes ? item.getNotes() : [];
  const noteTexts: string[] = [];
  for (const id of noteIDs) {
    try {
      const noteItem = await Zotero.Items.getAsync(id);
      const raw = noteItem.getNote ? noteItem.getNote() : "";
      const md = htmlToMarkdown(raw as string);
      if (md) noteTexts.push(md);
    } catch {
      // Skip notes that can't be loaded
    }
  }

  // PDF annotation highlights and comments — same async approach
  const highlightLines: string[] = [];
  const attachIDs: number[] = item.getAttachments ? item.getAttachments() : [];
  for (const attachID of attachIDs) {
    let attach: Zotero.Item;
    try {
      attach = await Zotero.Items.getAsync(attachID);
    } catch {
      continue;
    }
    const annotations: Zotero.Item[] = attach.getAnnotations
      ? attach.getAnnotations()
      : [];
    for (const ann of annotations) {
      const annType = ann.annotationType as string | undefined;
      const annText = ann.annotationText as string | undefined;
      const annComment = ann.annotationComment as string | undefined;
      const annColor = ann.annotationColor as string | undefined;
      const annPage = ann.annotationPageLabel as string | undefined;

      if (annType === "highlight" || annType === "underline") {
        const emoji = annotationColorEmoji(annColor);
        const page = annPage ? ` p. ${annPage}` : "";
        let line = `> ${emoji}${page} — ${annText ?? ""}`;
        if (annComment) line += `\n>\n> *${annComment}*`;
        highlightLines.push(line);
      } else if (annType === "note" && annComment) {
        const annPage2 = ann.annotationPageLabel as string | undefined;
        const page = annPage2 ? ` (p. ${annPage2})` : "";
        highlightLines.push(`📝${page} ${annComment}`);
      }
    }
  }

  const year = extractYear(item.getField("date") as string | undefined);

  return {
    key: item.key,
    title: (item.getField("title") as string) || "Untitled",
    authors,
    aliases: buildAliases(authors, year),
    year,
    itemType: item.itemType ?? "unknown",
    journal: (item.getField("publicationTitle") as string) || "",
    publisher: (item.getField("publisher") as string) || "",
    doi: (item.getField("DOI") as string) || "",
    url: (item.getField("url") as string) || "",
    abstract: (item.getField("abstractNote") as string) || "",
    zoteroLink: `zotero://select/library/items/${item.key}`,
    notes: noteTexts.join("\n\n"),
    highlights: highlightLines.join("\n\n"),
  };
}

// ---------------------------------------------------------------------------
// File name
// ---------------------------------------------------------------------------

export function buildFileName(data: ItemData): string {
  const format = Settings.titleFormat || "{{title}}";
  const firstAuthorLastName = getFirstAuthorLastName(data.authors);
  const name = format
    .replace("{{title}}", data.title)
    .replace("{{year}}", data.year)
    .replace("{{authors}}", firstAuthorLastName)
    .replace("{{key}}", data.key);
  return sanitizeFilename(name) + ".md";
}

// ---------------------------------------------------------------------------
// Note generation
// ---------------------------------------------------------------------------

export function buildNoteContent(data: ItemData, existingContent?: string): string {
  const userNotes = existingContent ? extractUserNotes(existingContent) : "";
  const template = Settings.noteTemplate.trim() || DEFAULT_NOTE_TEMPLATE;
  const freshContent = applyTemplate(template, data, userNotes);

  if (!existingContent) return freshContent;

  return mergeWithExisting(freshContent, existingContent);
}

/** Substitute all {{variable}} tokens in a user-supplied template. */
function applyTemplate(template: string, data: ItemData, userNotes: string): string {
  const firstAuthorLastName = getFirstAuthorLastName(data.authors);
  // {{authorsArray}} produces a YAML-safe inline array: ["Last, First", ...]
  const authorsArray =
    data.authors.length > 0
      ? `[${data.authors.map((a) => `"${yamlEscape(a)}"`).join(", ")}]`
      : "[]";
  const aliases =
    data.aliases.length > 0
      ? `[${data.aliases.map((a) => `"${yamlEscape(a)}"`).join(", ")}]`
      : "[]";
  return template
    .replace(/\{\{title\}\}/g, data.title)
    .replace(/\{\{aliases\}\}/g, aliases)
    .replace(/\{\{authors\}\}/g, data.authors.join("; "))
    .replace(/\{\{authorsArray\}\}/g, authorsArray)
    .replace(/\{\{firstAuthor\}\}/g, firstAuthorLastName)
    .replace(/\{\{year\}\}/g, data.year)
    .replace(/\{\{type\}\}/g, data.itemType)
    .replace(/\{\{journal\}\}/g, data.journal)
    .replace(/\{\{publisher\}\}/g, data.publisher)
    .replace(/\{\{doi\}\}/g, data.doi)
    .replace(/\{\{url\}\}/g, data.url)
    .replace(/\{\{key\}\}/g, data.key)
    .replace(/\{\{zoteroLink\}\}/g, data.zoteroLink)
    .replace(/\{\{abstract\}\}/g, data.abstract)
    .replace(/\{\{highlights\}\}/g, data.highlights)
    .replace(/\{\{zoteroNotes\}\}/g, data.notes)
    .replace(/\{\{notes\}\}/g, userNotes);
}

function annotationColorEmoji(color: string | undefined): string {
  switch (color?.toLowerCase()) {
    case "#ffd400": return "🟡";
    case "#ff6666": return "🔴";
    case "#5fb236": return "🟢";
    case "#2ea8e5": return "🔵";
    case "#a28ae5": return "🟣";
    case "#e56eee": return "🩷";
    case "#f19837": return "🟠";
    case "#aaaaaa": return "⬜";
    default:        return "📌";
  }
}

// ---------------------------------------------------------------------------
// Section-aware merge — preserves user-added headings across updates
// ---------------------------------------------------------------------------

interface DocSection {
  heading: string | null; // full heading line, e.g. "# Notes", or null for frontmatter
  text: string;           // raw text of this section including the heading line
}

function parseSections(content: string): DocSection[] {
  const sections: DocSection[] = [];
  let rest = content;

  // Pull out YAML frontmatter as its own section
  if (rest.startsWith("---\n")) {
    const closeIdx = rest.indexOf("\n---\n", 4);
    if (closeIdx !== -1) {
      sections.push({ heading: null, text: rest.slice(0, closeIdx + 5) });
      rest = rest.slice(closeIdx + 5);
    }
  }

  // Split on Markdown headings using a zero-width lookahead so each part
  // starts with its own heading line (the newlines before it stay with the
  // previous section, giving natural spacing when we re-join).
  for (const part of rest.split(/(?=^#{1,6} )/m)) {
    if (!part.trim()) continue;
    const headingLine = part.match(/^#{1,6} .+/m)?.[0]?.trim() ?? null;
    sections.push({ heading: headingLine, text: part });
  }

  return sections;
}

function mergeWithExisting(freshContent: string, existingContent: string): string {
  const fresh = parseSections(freshContent);
  const existing = parseSections(existingContent);

  const freshByHeading = new Map(
    fresh.filter((s) => s.heading).map((s) => [s.heading!, s])
  );
  const freshHeadings = new Set(freshByHeading.keys());
  const existingHeadings = new Set(
    existing.filter((s) => s.heading).map((s) => s.heading!)
  );

  const merged: string[] = [];

  // Frontmatter always comes from the fresh (Zotero-driven) content
  const freshFm = fresh.find((s) => !s.heading && s.text.startsWith("---\n"));
  if (freshFm) merged.push(freshFm.text.trimEnd());

  // Walk the existing file in its original order:
  //   template sections  → replaced with fresh Zotero data
  //   user-added sections → kept exactly as the user left them
  for (const section of existing) {
    if (!section.heading) continue; // skip existing frontmatter
    if (freshHeadings.has(section.heading)) {
      merged.push(freshByHeading.get(section.heading)!.text.trimEnd());
    } else {
      merged.push(section.text.trimEnd());
    }
  }

  // Append template sections that don't yet exist in the file
  // (e.g. a new section added to the template after the file was first created)
  for (const section of fresh) {
    if (!section.heading) continue;
    if (!existingHeadings.has(section.heading)) {
      merged.push(section.text.trimEnd());
    }
  }

  return merged.join("\n\n") + "\n";
}

/** Return everything the user has written after the `## Notes` heading. */
function extractUserNotes(content: string): string {
  // Match "## Notes" only when it starts a line, so a substring like
  // "## Notes from the meeting" inside the user's text doesn't act as
  // the boundary.
  const match = /^## Notes$/m.exec(content);
  if (!match) return "";
  return content.slice(match.index + match[0].length).trim();
}

// ---------------------------------------------------------------------------
// Soft-delete: flip obsidianZotStatus in the frontmatter
// ---------------------------------------------------------------------------

export function markAsDeleted(content: string): string {
  return content.replace(/^(obsidianZotStatus:\s*)active\s*$/m, "$1deleted");
}
