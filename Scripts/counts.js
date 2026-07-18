//
// Counting functions for Text Count.
//
// Calibrated to match BBEdit / the macOS text engine on a reference document
// (2,821 characters / 395 words / 61 lines):
//   - Characters: Unicode code points, INCLUDING line breaks.
//   - Lines:      number of lines = newline count + 1 (a trailing newline
//                 counts as a final line, matching the editor's line numbers).
//   - Words:      Unicode word segmentation via Intl.Segmenter, which mirrors
//                 Cocoa's `enumerateSubstrings(.byWords)` that BBEdit uses.
//                 A regex fallback is used only if Intl.Segmenter is missing.
//

function countChars(text) {
    // Spread iterates by code point, so astral characters (emoji) count as one.
    return [...text].length;
}

function countLines(text) {
    if (text.length === 0) return 0;
    return text.split("\n").length;
}

function countWords(text) {
    if (text.length === 0) return 0;
    if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
        const seg = new Intl.Segmenter(undefined, { granularity: "word" });
        let n = 0;
        for (const part of seg.segment(text)) {
            if (part.isWordLike) n++;
        }
        return n;
    }
    // Fallback: word-like runs of letters/numbers, allowing internal ' - .
    const m = text.match(/[\p{L}\p{N}]+(?:['’.\-][\p{L}\p{N}]+)*/gu);
    return m ? m.length : 0;
}

function computeStats(text) {
    return {
        chars: countChars(text),
        words: countWords(text),
        lines: countLines(text)
    };
}

// 2821 -> "2,821"
function formatNumber(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

exports.countChars = countChars;
exports.countLines = countLines;
exports.countWords = countWords;
exports.computeStats = computeStats;
exports.formatNumber = formatNumber;
