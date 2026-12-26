function toPossessive(name: string): string {
  const clean = name.trim();
  if (!clean) return "their";
  return /s$/i.test(clean) ? `${clean}'` : `${clean}'s`;
}

/**
 * Rewrites first-person phrasing in a quiz question or option into third-person
 * using the creator's name (e.g., "When is my birthday?" -> "When is Aloka's birthday?").
 * Direct quotes wrapped in "..." are preserved verbatim.
 */
export function personalizeQuestion(
  text: string,
  creatorName: string,
): string {
  const name = creatorName.trim();
  if (!name || !text) return text;

  const possessive = toPossessive(name);

  // Use tokens so replacing earlier patterns can never double-replace inside a name
  // that happens to contain "I", "me", "my", etc., and preserve quoted speech.
  const NAME_TOKEN = "\u0000NAME\u0000";
  const POSS_TOKEN = "\u0000POSS\u0000";
  const quotedSegments: string[] = [];

  const withProtectedQuotes = text.replace(/"[^"]*"/g, (quoted) => {
    const idx = quotedSegments.push(quoted) - 1;
    return `\u0000QUOTE_${idx}\u0000`;
  });

  const matchCase = (matched: string, replacement: string) =>
    matched[0] === matched[0]?.toUpperCase()
      ? replacement[0].toUpperCase() + replacement.slice(1)
      : replacement;

  const transformed = withProtectedQuotes
    // Contractions & verb agreement phrases first (longest / most specific)
    .replace(/\bI['’]m\b/gi, `${NAME_TOKEN} is`)
    .replace(/\bI['’]ve\b/gi, `${NAME_TOKEN} has`)
    .replace(/\bI['’]d\b/gi, `${NAME_TOKEN} would`)
    .replace(/\bI['’]ll\b/gi, `${NAME_TOKEN} will`)
    .replace(/\bam I\b/gi, (m) => matchCase(m, `is ${NAME_TOKEN}`))
    .replace(/\bdo I\b/gi, (m) => matchCase(m, `does ${NAME_TOKEN}`))
    .replace(/\bhave I\b/gi, (m) => matchCase(m, `has ${NAME_TOKEN}`))
    .replace(/\bdon['’]t I\b/gi, (m) => matchCase(m, `doesn't ${NAME_TOKEN}`))
    .replace(/\bI am\b/gi, `${NAME_TOKEN} is`)
    .replace(/\bI have\b/gi, `${NAME_TOKEN} has`)
    .replace(/\bI don['’]t\b/gi, `${NAME_TOKEN} doesn't`)
    .replace(/\bI do\b/gi, `${NAME_TOKEN} does`)
    .replace(/\bmyself\b/gi, NAME_TOKEN)
    // Possessives & pronouns
    .replace(/\bmy\b/gi, POSS_TOKEN)
    .replace(/\bmine\b/gi, POSS_TOKEN)
    .replace(/\bme\b/gi, NAME_TOKEN)
    .replace(/\bI\b/g, NAME_TOKEN);

  return transformed
    .replaceAll(POSS_TOKEN, possessive)
    .replaceAll(NAME_TOKEN, name)
    .replace(/\u0000QUOTE_(\d+)\u0000/g, (_, idx) => quotedSegments[Number(idx)] ?? "");
}
