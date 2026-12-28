/**
 * LEARNING NOTE - chunking.
 * An embedding turns a piece of text into ONE vector, so a long text becomes a blurry average
 * of everything in it. Splitting into smaller chunks keeps each vector about one idea, which
 * makes retrieval sharper. The trade-off: too small loses context, too big gets blurry.
 *
 * Strategy here: split on paragraphs first (they are natural units of meaning), pack
 * paragraphs into chunks of up to `size` characters, and cut over-long paragraphs by sentence.
 * `overlap` repeats the tail of the previous chunk so a sentence that straddles a boundary
 * still appears whole in at least one chunk.
 */
export function chunkText(text: string, size = 600, overlap = 80): string[] {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  if (clean.length <= size) return [clean];

  // 1) break into units no longer than `size`
  const units: string[] = [];
  for (const paragraph of clean.split(/\n{2,}/)) {
    const p = paragraph.trim();
    if (!p) continue;
    if (p.length <= size) {
      units.push(p);
      continue;
    }
    // long paragraph: split by sentence, hard-cut anything still too long
    let current = '';
    for (const sentence of p.split(/(?<=[.!?])\s+/)) {
      if (sentence.length > size) {
        if (current) units.push(current);
        current = '';
        for (let i = 0; i < sentence.length; i += size)
          units.push(sentence.slice(i, i + size));
      } else if ((current + ' ' + sentence).trim().length > size) {
        units.push(current);
        current = sentence;
      } else {
        current = (current + ' ' + sentence).trim();
      }
    }
    if (current) units.push(current);
  }

  // 2) pack units into chunks, carrying a short overlap from the previous chunk
  const chunks: string[] = [];
  let buffer = '';
  for (const unit of units) {
    if (buffer && (buffer + '\n\n' + unit).length > size) {
      chunks.push(buffer);
      const tail =
        overlap > 0 ? buffer.slice(-overlap).replace(/^\S*\s/, '') : '';
      buffer = tail ? `${tail}\n\n${unit}` : unit;
    } else {
      buffer = buffer ? `${buffer}\n\n${unit}` : unit;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}
