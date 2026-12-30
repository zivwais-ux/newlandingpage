// קישורים בתוך טקסט של מאמר: [הטקסט](/articles/slug) או [הטקסט](https://...).
const LINK = /\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)/g;

export type TextPart = { text: string; href?: string };

/** splits a text into plain parts and links, in order */
export function textParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let at = 0;
  for (const m of text.matchAll(LINK)) {
    if (m.index > at) parts.push({ text: text.slice(at, m.index) });
    parts.push({ text: m[1], href: m[2] });
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}

export const stripLinks = (text: string) => text.replace(LINK, "$1");
