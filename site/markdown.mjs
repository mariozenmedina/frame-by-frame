export function headingSlug(text) {
  // Removing a tag can expose another tag in malformed, nested markup.
  let plain = text.toLowerCase();
  let previous;
  do {
    previous = plain;
    plain = plain.replace(/<[^<>]*>/gu, '');
  } while (plain !== previous);

  return plain
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/gu, '-');
}
