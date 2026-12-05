const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "blockquote",
  "h3",
  "h4",
]);

export function sanitizeSynopsisHtml(raw) {
  if (!raw || typeof raw !== "string") return "";

  // Remove dangerous block elements and their contents completely
  let cleaned = raw
    .replace(/<\s*(script|style|iframe|object|embed|svg|math|noscript)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|svg|math|noscript)[^>]*\/?>/gi, "");

  // Allow only pure allowlisted formatting tags with zero attributes
  cleaned = cleaned.replace(/<\s*(\/?)\s*([a-zA-Z0-9]+)(?:\s+[^>]*)?\s*(\/?)>/g, (_, slash, tagName, selfClose) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (tag === "br") return "<br />";
    if (slash) return `</${tag}>`;
    return selfClose ? `<${tag} />` : `<${tag}>`;
  });

  return cleaned.trim();
}

export function stripHtmlTags(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}
