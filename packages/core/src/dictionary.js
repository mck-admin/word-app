const MAX_DEFINITION_LENGTH = 110;

// Picks a kid-friendlier definition out of everything the dictionary
// returned, rather than just taking the first one: dictionaryapi.dev
// (sourced from Wiktionary) often lists several senses across parts of
// speech, and the shortest one tends to be the plainest-worded rather
// than the most technically precise — a reasonable, zero-setup stand-in
// for genuine kid-leveled content. Best-effort, not guaranteed simple.
function pickKidFriendlyDefinition(meanings) {
  if (!Array.isArray(meanings)) return null;

  const candidates = [];
  for (const meaning of meanings) {
    const definitions = Array.isArray(meaning.definitions) ? meaning.definitions : [];
    for (const entry of definitions) {
      const text = entry && typeof entry.definition === "string" ? entry.definition.trim() : "";
      if (text.length >= 10) {
        candidates.push(text);
      }
    }
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.length - b.length);
  let definition = candidates[0];

  if (definition.length > MAX_DEFINITION_LENGTH) {
    definition = definition.slice(0, MAX_DEFINITION_LENGTH).replace(/\s+\S*$/, "") + "...";
  }

  definition = definition.charAt(0).toUpperCase() + definition.slice(1);
  if (!/[.!?]$/.test(definition)) {
    definition += ".";
  }

  return definition;
}

export async function lookupWord(word) {
  const cleaned = word.trim().split(/\s+/)[0]; // dictionary lookups are single-word
  try {
    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleaned)}`
    );
    // A 404 means the dictionary genuinely doesn't have this word. Any
    // other non-OK status (rate limiting, server errors, etc.) is a
    // lookup problem, not a real "not found" — treat it like being
    // offline so a throttled request doesn't get reported as a
    // dictionary miss.
    if (response.status === 404) {
      return { found: false, word: cleaned };
    }
    if (!response.ok) {
      return { found: false, word: cleaned, offline: true };
    }
    const data = await response.json();
    const entry = Array.isArray(data) ? data[0] : null;
    if (entry && entry.word) {
      return { found: true, word: entry.word, definition: pickKidFriendlyDefinition(entry.meanings) };
    }
    return { found: false, word: cleaned };
  } catch (err) {
    return { found: false, word: cleaned, offline: true };
  }
}
