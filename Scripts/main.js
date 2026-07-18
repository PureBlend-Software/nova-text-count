//
// Text Count for Nova
// A live sidebar (and a command) showing character / word / line counts for the
// current document and the current selection.
//
// To keep the sidebar from animating on every keystroke, the tree structure is
// fixed (Document + Selection groups are always present) and we reload only the
// individual rows whose value actually changed, rather than the whole tree.
//

const { computeStats, formatNumber } = require("./counts.js");

const SECTION_ID = "com.pureblendsoftware.textcount.counts";
const DEBOUNCE_MS = 150;
const ZERO = { chars: 0, words: 0, lines: 0 };

// ---- fixed element model ---------------------------------------------------

function pluralize(noun, n) {
    return noun + (n === 1 ? "" : "s");
}

function makeRow(id, noun) {
    return { kind: "row", id: id, noun: noun, value: 0 };
}
const rows = {
    docChars: makeRow("row:doc:chars", "Character"),
    docWords: makeRow("row:doc:words", "Word"),
    docLines: makeRow("row:doc:lines", "Line"),
    selChars: makeRow("row:sel:chars", "Character"),
    selWords: makeRow("row:sel:words", "Word"),
    selLines: makeRow("row:sel:lines", "Line")
};
const groupDoc = {
    kind: "group", id: "group:doc", label: "Document",
    children: [rows.docChars, rows.docWords, rows.docLines]
};
const groupSel = {
    kind: "group", id: "group:sel", label: "Selection",
    children: [rows.selChars, rows.selWords, rows.selLines]
};

let hasDocument = false; // whether a document is currently open/active

// document-scan cache (a selection change shouldn't re-scan the whole document)
let cachedDocKey = null;
let cachedDocEditor = null;

let treeView = null;
let refreshTimer = null;
const trackedEditors = new WeakSet();

// ---- data provider ---------------------------------------------------------

const dataProvider = {
    getChildren(element) {
        if (!element) return hasDocument ? [groupDoc, groupSel] : [];
        if (element.children) return element.children;
        return [];
    },
    getTreeItem(element) {
        if (element.children) {
            const item = new TreeItem(element.label, TreeItemCollapsibleState.Expanded);
            item.identifier = element.id;
            return item;
        }
        // Nova's tree has no bold/weight control. To emphasize the number, we
        // make IT the primary (darker) label and the caption the dimmed,
        // secondary descriptive text.
        const item = new TreeItem(formatNumber(element.value), TreeItemCollapsibleState.None);
        item.descriptiveText = pluralize(element.noun, element.value);
        item.identifier = element.id;
        return item;
    }
};

// ---- computing -------------------------------------------------------------

function fullText(editor) {
    return editor.getTextInRange(new Range(0, editor.document.length));
}

// Set a row's value; if it changed, record it as dirty for a targeted reload.
function setRow(row, value, dirty) {
    if (row.value !== value) {
        row.value = value;
        dirty.push(row);
    }
}

function recompute() {
    const editor = nova.workspace.activeTextEditor;

    if (!editor) {
        if (hasDocument) {
            hasDocument = false;
            cachedDocKey = null;
            cachedDocEditor = null;
            if (treeView) treeView.reload(); // structure change -> placeholder
        }
        return;
    }

    const dirty = [];

    // Document stats — reuse the cache unless the editor or its length changed.
    // (A same-length edit invalidates the cache explicitly via onDidStopChanging.)
    const key = editor.document.uri + "|" + editor.document.length;
    if (editor !== cachedDocEditor || key !== cachedDocKey) {
        const d = computeStats(fullText(editor));
        setRow(rows.docChars, d.chars, dirty);
        setRow(rows.docWords, d.words, dirty);
        setRow(rows.docLines, d.lines, dirty);
        cachedDocKey = key;
        cachedDocEditor = editor;
    }

    // Selection stats — zeros when nothing is selected (the group stays visible).
    const range = editor.selectedRange;
    const s =
        range && range.end > range.start
            ? computeStats(editor.getTextInRange(range))
            : ZERO;
    setRow(rows.selChars, s.chars, dirty);
    setRow(rows.selWords, s.words, dirty);
    setRow(rows.selLines, s.lines, dirty);

    if (!treeView) return;

    if (!hasDocument) {
        hasDocument = true;
        treeView.reload(); // the groups appear for the first time — one full reload
        return;
    }

    // Structure is unchanged; reload only the rows whose number changed.
    for (const row of dirty) {
        treeView.reload(row);
    }
}

function scheduleRecompute() {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
        refreshTimer = null;
        recompute();
    }, DEBOUNCE_MS);
}

function invalidateDocCache() {
    cachedDocKey = null; // force a document re-scan on the next recompute
}

// ---- editor tracking -------------------------------------------------------

function track(editor) {
    if (trackedEditors.has(editor)) return;
    trackedEditors.add(editor);

    editor.onDidChangeSelection(() => scheduleRecompute());
    editor.onDidStopChanging(() => {
        invalidateDocCache();
        scheduleRecompute();
    });
    editor.onDidDestroy(() => {
        trackedEditors.delete(editor);
        scheduleRecompute();
    });
}

// ---- activation ------------------------------------------------------------

exports.activate = function () {
    treeView = new TreeView(SECTION_ID, { dataProvider });

    for (const editor of nova.workspace.textEditors) track(editor);
    nova.workspace.onDidAddTextEditor((editor) => {
        track(editor);
        scheduleRecompute();
    });

    if (typeof nova.workspace.onDidChangeActiveTextEditor === "function") {
        nova.workspace.onDidChangeActiveTextEditor(() => scheduleRecompute());
    }

    recompute();
};

exports.deactivate = function () {
    if (refreshTimer) {
        clearTimeout(refreshTimer);
        refreshTimer = null;
    }
    if (treeView) {
        treeView.dispose();
        treeView = null;
    }
};

// ---- command: a quick BBEdit-style "Get Info" popup ------------------------

// "1 character", "2 characters", "0 words" — correct singular/plural.
function countLabel(n, noun) {
    return formatNumber(n) + " " + pluralize(noun, n);
}
function statsLine(s) {
    return countLabel(s.chars, "character") + " · " +
        countLabel(s.words, "word") + " · " +
        countLabel(s.lines, "line");
}

nova.commands.register("com.pureblendsoftware.textcount.stats", (target) => {
    const editor =
        target && target.document ? target : nova.workspace.activeTextEditor;
    if (!editor) {
        nova.workspace.showInformativeMessage("Text Count: no active document.");
        return;
    }
    const doc = computeStats(fullText(editor));
    const range = editor.selectedRange;
    const sel =
        range && range.end > range.start
            ? computeStats(editor.getTextInRange(range))
            : null;

    let message = "Document: " + statsLine(doc);
    if (sel) {
        message += "\n\nSelection: " + statsLine(sel);
    }
    nova.workspace.showInformativeMessage(message);
});
