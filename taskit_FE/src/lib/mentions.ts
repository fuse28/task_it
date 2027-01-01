const MENTION_RE = /@\[([^\]]+)\]\((\d+)\)/g;

export interface MentionToken {
  name: string;
  userId: number;
}

export function parseMentions(content: string): MentionToken[] {
  const seen = new Map<number, MentionToken>();
  for (const match of content.matchAll(MENTION_RE)) {
    const userId = Number(match[2]);
    if (!seen.has(userId)) {
      seen.set(userId, { name: match[1], userId });
    }
  }
  return Array.from(seen.values());
}

export function mentionToken(name: string, userId: number) {
  return `@[${name}](${userId})`;
}

interface MentionSegment {
  type: "text" | "mention";
  value: string;
}

/**
 * Splits comment text into plain text and mention chips. With `mentioned` (the people the
 * server recorded as mentioned), a token for anyone else is shown as plain "@text", and a
 * chip always shows the person's real name, not whatever label was typed into the token.
 */
export function splitMentionSegments(
  content: string,
  mentioned?: { id: number; name?: string | null; email: string }[]
): MentionSegment[] {
  const segments: MentionSegment[] = [];
  let lastIndex = 0;

  for (const match of content.matchAll(MENTION_RE)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ type: "text", value: content.slice(lastIndex, index) });
    }
    const person = mentioned?.find((m) => m.id === Number(match[2]));
    if (mentioned && !person) segments.push({ type: "text", value: `@${match[1]}` });
    else segments.push({ type: "mention", value: person ? person.name || person.email : match[1] });
    lastIndex = index + match[0].length;
  }

  if (lastIndex < content.length) {
    segments.push({ type: "text", value: content.slice(lastIndex) });
  }

  return segments;
}

/** Comment text with mentions shown as "@Name", for one-line previews. */
export function mentionsAsText(content: string): string {
  return content.replace(MENTION_RE, "@$1");
}
