export interface AiCommandProposal {
  message: string;
  commands: unknown[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function extractOpenAiResponseText(payload: unknown): string {
  if (!isRecord(payload)) throw new Error('The AI provider returned an unexpected response envelope.');
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) return payload.output_text;
  const output = Array.isArray(payload.output) ? payload.output : [];
  const text = output.flatMap((item) => {
    if (!isRecord(item) || !Array.isArray(item.content)) return [];
    return item.content.flatMap((block) => isRecord(block) && block.type === 'output_text' && typeof block.text === 'string' ? [block.text] : []);
  }).join('\n').trim();
  if (!text) throw new Error('The AI provider returned no text output.');
  return text;
}

export function extractAnthropicMessageText(payload: unknown): string {
  if (!isRecord(payload) || !Array.isArray(payload.content)) throw new Error('The AI provider returned an unexpected response envelope.');
  const text = payload.content.flatMap((block) => isRecord(block) && block.type === 'text' && typeof block.text === 'string' ? [block.text] : []).join('\n').trim();
  if (!text) throw new Error('The AI provider returned no text output.');
  return text;
}

/** Parse the provider's JSON-only proposal envelope; execution is a separate, user-approved step. */
export function parseAiCommandProposal(rawText: string): AiCommandProposal {
  let jsonText = rawText.trim();
  const fenced = jsonText.match(/^\`\`\`(?:json)?\s*([\s\S]*?)\s*\`\`\`$/i);
  if (fenced) jsonText = fenced[1].trim();
  const start = jsonText.indexOf('{'), end = jsonText.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The AI response did not contain a JSON object.');
  let parsed: unknown;
  try { parsed = JSON.parse(jsonText.slice(start, end + 1)); }
  catch { throw new Error('The AI response contained malformed JSON.'); }
  if (!isRecord(parsed) || !Array.isArray(parsed.commands) ||
      (parsed.message !== undefined && typeof parsed.message !== 'string')) {
    throw new Error('The AI response must contain a message string and a commands array.');
  }
  if (parsed.commands.length > 40) throw new Error('The AI response exceeded the 40-command safety limit.');
  return { message: typeof parsed.message === 'string' ? parsed.message : '', commands: parsed.commands };
}
