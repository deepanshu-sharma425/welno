const URL = 'https://api.groq.com/openai/v1';

const LONGEST_WAIT = 10;

/** Sent with either key, chosen by chance so they share the load. When Groq turns one down or it has run out, the other is tried. */
async function post(path: string, body: BodyInit, signal: AbortSignal, type?: string): Promise<Response> {
  const keys = [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_2].filter(Boolean);
  if (keys.length > 1 && Math.random() < 0.5) keys.reverse();
  let response = Response.error();
  for (const key of keys) {
    response = await fetch(URL + path, { method: 'POST', signal, body, headers: { Authorization: `Bearer ${key}`, ...(type && { 'Content-Type': type }) } });
    if (![401, 403, 429].includes(response.status)) break;
  }
  return response;
}

type Message = { role: 'system' | 'user' | 'assistant'; content: string | unknown[] };
type Ask = {
  /** Tried in order. Each has its own limit at Groq, so the next steps in when the first has run out. */
  models: string[];
  messages: Message[]; temperature: number; tokens: number; seconds: number;
  effort?: 'medium' | 'low' | 'none';
  /** The shape of the answer. Without one it's plain text. */
  schema?: { name: string; schema: object };
};

/** One answer from a language model, or null when none of them could give it. */
export async function ask({ models, messages, temperature, tokens, seconds, effort = 'low', schema }: Ask): Promise<string | null> {
  const signal = AbortSignal.timeout(seconds * 1000);
  let waited = false;
  try {
    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      const response = await post('/chat/completions', JSON.stringify({
        model, messages, temperature, reasoning_effort: effort, max_completion_tokens: tokens,
        ...(schema && { response_format: { type: 'json_schema', json_schema: { ...schema, strict: true } } }),
      }), signal, 'application/json');
      if (response.ok) {
        const result = (await response.json()) as { choices: { message: { content: string | null } }[] };
        return result.choices[0]?.message.content || null;
      }
      console.error('Groq returned', response.status, 'for', model);
      // The free plan also has a limit for each minute. When it frees up in a moment, that beats asking the person to try again.
      const wait = Number(response.headers.get('retry-after'));
      if (i === models.length - 1 && !waited && response.status === 429 && wait > 0 && wait <= LONGEST_WAIT) {
        waited = true;
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
        i--;
      }
    }
  } catch (error) {
    console.error('Groq request failed:', error instanceof Error ? error.name : 'unknown');
  }
  return null;
}

/** What was said in a recording, or null. `hint` shows how to spell the words to expect. */
export async function transcribe(audio: Blob, name: string, hint: string): Promise<string | null> {
  const signal = AbortSignal.timeout(20_000);
  try {
    for (const model of ['whisper-large-v3-turbo', 'whisper-large-v3']) {
      const form = new FormData();
      form.append('file', audio, name);
      form.append('model', model);
      // Food is searched by its name in English letters, whichever language it was said in.
      form.append('language', 'en');
      form.append('prompt', hint);
      const response = await post('/audio/transcriptions', form, signal);
      if (response.ok) return ((await response.json()) as { text: string }).text.trim();
      console.error('Groq returned', response.status, 'for', model);
    }
  } catch (error) {
    console.error('Groq request failed:', error instanceof Error ? error.name : 'unknown');
  }
  return null;
}
