/**
 * Тонкий клиент OpenAI на встроенном fetch (Node 22). Ключ используется только на сервере.
 * Провайдер изолирован в этом файле: чтобы заменить его, достаточно реализовать тот же интерфейс AiProvider.
 */
export interface AiProvider {
  transcribe(audio: Buffer, mime: string): Promise<string>;
  /** Возвращает JSON-объект, соответствующий переданной JSON-схеме. */
  structured(system: string, user: string, schemaName: string, schema: object): Promise<unknown>;
}

export class AiError extends Error {
  constructor(readonly code: 'provider_error' | 'bad_response', message: string) { super(message); }
}

const MIME_EXT: Record<string, string> = {
  'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a',
  'audio/wav': 'wav', 'audio/webm': 'webm', 'audio/x-wav': 'wav',
};
export const isSupportedAudioMime = (mime: string) => mime in MIME_EXT;

export class OpenAiProvider implements AiProvider {
  constructor(private readonly apiKey: string, private readonly chatModel: string, private readonly transcribeModel: string, private readonly fetchFn: typeof fetch = fetch) {}

  async transcribe(audio: Buffer, mime: string): Promise<string> {
    const ext = MIME_EXT[mime] ?? 'ogg';
    const form = new FormData();
    form.append('model', this.transcribeModel);
    form.append('file', new Blob([new Uint8Array(audio)], { type: mime }), `voice.${ext}`);
    const res = await this.fetchFn('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${this.apiKey}` }, body: form });
    if (!res.ok) throw new AiError('provider_error', `transcribe_${res.status}`); // тело ответа не логируем
    const data = (await res.json()) as { text?: unknown };
    if (typeof data.text !== 'string') throw new AiError('bad_response', 'transcribe_no_text');
    return data.text.trim();
  }

  async structured(system: string, user: string, schemaName: string, schema: object): Promise<unknown> {
    const res = await this.fetchFn('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.chatModel,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        response_format: { type: 'json_schema', json_schema: { name: schemaName, strict: true, schema } },
      }),
    });
    if (!res.ok) throw new AiError('provider_error', `chat_${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new AiError('bad_response', 'chat_no_content');
    try { return JSON.parse(content); } catch { throw new AiError('bad_response', 'chat_not_json'); }
  }
}
