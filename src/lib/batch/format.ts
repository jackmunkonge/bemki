import { z } from 'zod';

/**
 * The batch result format: what the AI tool must return for a screenshot
 * batch. It is versioned. A change here updates PROMPT.md (below), the JSON
 * schema (generated from this) and the importer together, and bumps VERSION.
 * The importer rejects versions it doesn't know.
 */
export const BATCH_FORMAT = 'bemki-batch-result';
export const BATCH_FORMAT_VERSION = 1;
export const MAX_BATCH_SIZE = 20;

export const batchCardSchema = z.object({
  bemba: z.string().trim().min(1).describe('The Chibemba word, phrase or sentence, exactly as on the slide'),
  english: z.string().trim().min(1).describe('The English meaning'),
  notes: z.string().trim().default('').describe('Optional: grammar, noun class, usage, or anything else worth remembering'),
  type: z.enum(['vocab', 'phrase', 'grammar']).default('vocab'),
});

export const batchResultSchema = z.object({
  format: z.literal(BATCH_FORMAT),
  version: z.literal(BATCH_FORMAT_VERSION),
  batchId: z.string().min(1),
  screenshots: z.array(
    z.object({
      id: z.string().min(1).describe('The screenshot ID: its file name without the extension'),
      text: z.string().describe('All the text on the slide, line by line'),
      cards: z.array(batchCardSchema),
    }),
  ),
});
export type BatchResult = z.infer<typeof batchResultSchema>;

export function batchJsonSchema() {
  return z.toJSONSchema(batchResultSchema, { io: 'input' });
}

export type ParseOutcome =
  | { ok: true; result: BatchResult }
  | { ok: false; error: 'not_json' | 'wrong_format' | 'unknown_version' | 'invalid'; detail?: string; version?: unknown };

export function parseBatchResult(raw: string): ParseOutcome {
  let data: unknown;
  try {
    // Tolerate a fenced code block around the JSON.
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    data = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: 'not_json' };
  }
  if (!data || typeof data !== 'object' || (data as { format?: unknown }).format !== BATCH_FORMAT) {
    return { ok: false, error: 'wrong_format' };
  }
  const version = (data as { version?: unknown }).version;
  if (version !== BATCH_FORMAT_VERSION) return { ok: false, error: 'unknown_version', version };
  const parsed = batchResultSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: 'invalid', detail: `${issue.path.join('.')}: ${issue.message}` };
  }
  return { ok: true, result: parsed.data };
}

export function batchPrompt(batchId: string, screenshotIds: string[]) {
  return `# Read these Chibemba lesson slides

This folder holds ${screenshotIds.length} screenshot${screenshotIds.length === 1 ? '' : 's'} of slides from a Chibemba (Bemba) language lesson. The learner speaks English.

For each screenshot:

1. Write out all the text on the slide, line by line, in \`text\`.
2. Suggest flashcards for the Chibemba worth learning: words, phrases and short example sentences. One card per item, with the Chibemba in \`bemba\` and the English meaning in \`english\`. Put anything useful to remember (noun class, plural, usage, a literal translation) in \`notes\`.
3. Copy the Chibemba exactly as written on the slide. Do not correct the spelling or add tone marks. If you are unsure of a meaning, say so in \`notes\` rather than guessing.
4. Set \`type\` to \`vocab\` for single words, \`phrase\` for phrases and sentences, and \`grammar\` for a rule or pattern.
5. A slide with no Chibemba to learn (a title slide, say) still gets an entry, with an empty \`cards\` list.

## Answer format

Reply with one JSON file and nothing else. It must match \`schema.json\` in this folder:

\`\`\`json
{
  "format": "${BATCH_FORMAT}",
  "version": ${BATCH_FORMAT_VERSION},
  "batchId": "${batchId}",
  "screenshots": [
    {
      "id": "${screenshotIds[0] ?? 'screenshot-id'}",
      "text": "Mwashibukeni\\nGood morning (to several people)",
      "cards": [
        { "bemba": "Mwashibukeni", "english": "Good morning (to several people, or politely)", "notes": "Reply: Eya mukwai", "type": "phrase" }
      ]
    }
  ]
}
\`\`\`

The \`id\` of each screenshot is its file name without the extension. These are the screenshots in this batch:

${screenshotIds.map((id) => `- ${id}`).join('\n')}
`;
}
