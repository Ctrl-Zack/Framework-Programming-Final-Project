import sanitizeHtml from 'sanitize-html';

// Strips every HTML tag from free text before it is stored.
export const cleanText = (v: string): string =>
  sanitizeHtml(v, { allowedTags: [], allowedAttributes: {} }).trim();
