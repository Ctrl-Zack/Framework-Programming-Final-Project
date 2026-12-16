import sanitizeHtml from 'sanitize-html';

// sanitize-html HTML-encodes the text it keeps (& < > "), so these are decoded again:
// the database stores plain text, and output is escaped where it is rendered (React, esc() in emails).
// `&amp;` goes last so "&amp;lt;" becomes "&lt;" and not "<" (ADR-045).
const ENTITIES: [RegExp, string][] = [
  [/&lt;/g, '<'],
  [/&gt;/g, '>'],
  [/&quot;/g, '"'],
  [/&#39;/g, "'"],
  [/&amp;/g, '&'],
];

// Strips every HTML tag from free text before it is stored.
export const cleanText = (v: string): string => {
  const stripped = sanitizeHtml(v, { allowedTags: [], allowedAttributes: {} });
  return ENTITIES.reduce(
    (text, [pattern, char]) => text.replace(pattern, char),
    stripped,
  ).trim();
};
