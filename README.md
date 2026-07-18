# Text Count

A live count of the **characters, words, and lines** in the current Nova
document, and of the current selection.

## Sidebar

Add **Text Count** to the sidebar dock (drag it in from the dock chooser). It
updates as you type and as you move the selection:

```
▾ Document
    2,821 Characters
    391 Words
    61 Lines
▾ Selection
    14 Characters
    2 Words
    1 Line
```

Each row shows the **count** (emphasized) followed by its label — Characters,
Words, or Lines — in dimmed text.

The **Selection** group is always shown; its counts read zero when nothing is
selected and fill in when you select text. Only the individual values that change
are refreshed, so the panel stays still as you type.

## Command

**Document Statistics** shows the same figures in a quick popup. Its default
shortcut is **⌃⇧3** (Control-Shift-3 — i.e. Control-#). You can change it under
**Nova ▸ Settings ▸ Key Bindings**.

## How things are counted

- **Characters** — Unicode characters, including line breaks. Emoji and other
  characters outside the Basic Multilingual Plane count as one.
- **Lines** — the number of lines, matching the editor's line numbering (a
  trailing newline counts as a final line).
- **Words** — the runtime's Unicode word segmentation.

A note on word counts: different apps segment words slightly differently, so the
word total can vary by a small amount between Text Count, BBEdit, and other
editors on the same text. Character and line counts are exact.
