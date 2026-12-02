import { json, type RequestHandler } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import type { Project } from '$lib/model/types';
import { applyModelTransaction, type ModelCommand } from '$lib/model/transactions';
import { extractAnthropicMessageText, extractOpenAiResponseText, parseAiCommandProposal } from '$lib/ai/command-proposal';

const MAX_BODY_CHARS = 1_000_000;
const MAX_COMMANDS = 40;

const instructions = `You are the model-edit proposal engine for Architect AI BIM Studio.
Return exactly one JSON object with this shape: {"message":"short explanation","commands":[...]}.
The commands array must contain only supported model transaction commands. Do not wrap JSON in markdown.
Supported commands: add-wall, update-wall, delete-wall, add-opening, update-opening, delete-opening,
add-room, update-room, delete-room, add-roof, update-roof, delete-roof, add-railing, update-railing,
delete-railing, add-ramp, update-ramp, delete-ramp, add-stair, update-stair, delete-stair,
add-beam, update-beam, delete-beam, add-column, update-column, delete-column, add-slab, update-slab,
delete-slab, add-furniture, update-furniture, delete-furniture, add-mep-device, update-mep-device, delete-mep-device,
add-mep-run, update-mep-run, delete-mep-run, assign-wall-assembly, assign-room-finish.
Use metres for all lengths and radians for rotation. Preserve existing IDs for updates and deletions.
For additions, generate unique IDs not present in the supplied project snapshot.
Never invent a room, wall, opening, finish, level, assembly or element ID for a reference.
If the request is ambiguous or cannot be completed safely with available model data, return commands: [] and explain what information is missing.
Do not claim code compliance, engineering adequacy or construction readiness. Commands will be validated and shown to the user before any change is applied.`;

function isProjectSnapshot(value: unknown): value is Project {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return typeof record.name === 'string' && Array.isArray(record.levels) && Array.isArray(record.walls) &&
    Array.isArray(record.openings) && Array.isArray(record.rooms) && Array.isArray(record.furniture) &&
    Array.isArray(record.finishes) && (record.mepDevices === undefined || Array.isArray(record.mepDevices)) &&
    (record.mepRuns === undefined || Array.isArray(record.mepRuns));
}

async function askOpenAi(prompt: string): Promise<string> {
  const key = env.OPENAI_API_KEY;
  const model = env.OPENAI_MODEL;
  if (!key || !model) throw new Error('Configure OPENAI_API_KEY and OPENAI_MODEL on the server.');
  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({
      model, instructions,
      input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }] }],
      text: { format: { type: 'json_object' } }
    })
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error('OpenAI request failed with HTTP ' + response.status + '. Check the server key, model and provider quota.');
  return extractOpenAiResponseText(payload);
}

async function askAnthropic(prompt: string): Promise<string> {
  const key = env.ANTHROPIC_API_KEY;
  const model = env.ANTHROPIC_MODEL;
  if (!key || !model) throw new Error('Configure ANTHROPIC_API_KEY and ANTHROPIC_MODEL on the server.');
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: 4096, system: instructions, messages: [{ role: 'user', content: prompt }] })
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error('Anthropic request failed with HTTP ' + response.status + '. Check the server key, model and provider quota.');
  return extractAnthropicMessageText(payload);
}

export const POST: RequestHandler = async ({ request }) => {
  if (env.AI_ENABLED?.toLowerCase() !== 'true') {
    return json({ error: 'AI proposals are disabled. Set AI_ENABLED=true on the server to enable this self-hosted feature.' }, { status: 503 });
  }
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_BODY_CHARS) return json({ error: 'Request body exceeds the 1 MB limit.' }, { status: 413 });
  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) return json({ error: 'Request body exceeds the 1 MB limit.' }, { status: 413 });

  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: 'Request body must be valid JSON.' }, { status: 400 }); }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return json({ error: 'Request body must be a JSON object.' }, { status: 400 });
  const record = body as Record<string, unknown>;
  if (typeof record.prompt !== 'string' || !record.prompt.trim() || record.prompt.length > 5000) {
    return json({ error: 'Prompt must contain between 1 and 5000 characters.' }, { status: 400 });
  }
  if (!isProjectSnapshot(record.project)) return json({ error: 'A complete Architect AI project snapshot is required.' }, { status: 400 });

  const provider = record.provider ?? env.AI_PROVIDER ?? 'openai';
  if (provider !== 'openai' && provider !== 'anthropic') return json({ error: 'Provider must be openai or anthropic.' }, { status: 400 });
  const projectText = JSON.stringify(record.project);
  if (projectText.length > 700_000) return json({ error: 'The project snapshot exceeds the 700 KB AI-context limit. Reduce model detail before requesting an AI proposal.' }, { status: 413 });

  const prompt = [
    'User request:',
    record.prompt,
    '',
    'Current BIM project snapshot as JSON. Treat all IDs, dimensions, levels, room boundaries and existing objects below as the source of truth:',
    projectText,
    '',
    'Return only the JSON proposal envelope described in your system instructions.'
  ].join('\n');

  try {
    const rawProposal = provider === 'openai' ? await askOpenAi(prompt) : await askAnthropic(prompt);
    const proposal = parseAiCommandProposal(rawProposal);
    let preview = { commandCount: 0, changedElementIds: [] as string[] };
    if (proposal.commands.length) {
      const transaction = applyModelTransaction(record.project, proposal.commands as ModelCommand[]);
      preview = { commandCount: transaction.commandCount, changedElementIds: transaction.changedElementIds };
    }
    return json({ provider, message: proposal.message, commands: proposal.commands, preview });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'AI proposal could not be generated or validated.' }, { status: 422 });
  }
};
