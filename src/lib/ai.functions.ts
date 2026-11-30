import { z } from 'zod';
import OpenAI from 'openai';
import { publicFn, ZiteError } from 'zitejs/start';
import { integrations } from 'zitejs/integrations';
import { getRequestHeader } from '@tanstack/react-start/server';
import { SYSTEM_PROMPT } from './ai.server';

const msg = z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(2000) });

export const askAura = publicFn({ method: 'POST', description: 'Interprets a chat request and returns a reply plus Mix Aura control actions' })
  .validator(z.object({ messages: z.array(msg).min(1).max(16), state: z.string().max(6000) }))
  .handler(async ({ data }) => {
    // Only the app's own pages may call the AI (blocks other sites from spending the key). The key never leaves the server.
    const origin = getRequestHeader('origin');
    const appOrigin = new URL(process.env.ZITE_APP_URL).origin;
    const host = getRequestHeader('host');
    if (origin && origin !== appOrigin && new URL(origin).host !== host) throw new ZiteError('FORBIDDEN', 'Origem não autorizada.');
    const { accessToken } = await integrations.get('openai');
    const client = new OpenAI({ apiKey: accessToken });
    try {
      const completion = await client.chat.completions.create({
        model: 'gpt-6.2-sol',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'system', content: `Estado atual do Mix Aura (JSON): ${data.state}` },
          ...data.messages,
        ],
      });
      const raw = completion.choices[0]?.message?.content ?? '{}';
      const parsed = JSON.parse(raw) as { reply?: unknown; actions?: unknown };
      return {
        reply: typeof parsed.reply === 'string' ? parsed.reply : 'Pronto.',
        actionsJson: JSON.stringify(Array.isArray(parsed.actions) ? parsed.actions.slice(0, 20) : []),
      };
    } catch (err) {
      console.error('askAura failed', err);
      throw new ZiteError('BAD_REQUEST', 'A IA não respondeu agora. Os controles manuais continuam funcionando.');
    }
  });

/** Neural voice for AURA (OpenAI TTS). Returns base64 MP3; the key stays on the server. */
export const speakAura = publicFn({ method: 'POST', description: 'Turns an AURA reply into natural Brazilian Portuguese speech' })
  .validator(z.object({ text: z.string().min(1).max(800) }))
  .handler(async ({ data }) => {
    const origin = getRequestHeader('origin');
    const host = getRequestHeader('host');
    if (origin && origin !== new URL(process.env.ZITE_APP_URL).origin && new URL(origin).host !== host) throw new ZiteError('FORBIDDEN', 'Origem não autorizada.');
    const { accessToken } = await integrations.get('openai');
    const client = new OpenAI({ apiKey: accessToken });
    try {
      const res = await client.audio.speech.create({
        model: 'gpt-4o-mini-tts',
        voice: 'shimmer',
        input: data.text,
        instructions: 'Fale em português do Brasil com sotaque natural. Voz feminina suave, calma, próxima e discreta, como uma conversa tranquila. Ritmo natural com pausas espontâneas, sem exagerar na emoção e sem soar como leitura.',
        response_format: 'mp3',
      });
      const buf = new Uint8Array(await res.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { audio: btoa(bin) };
    } catch (err) {
      console.error('speakAura failed', err);
      throw new ZiteError('BAD_REQUEST', 'Voz neural indisponível.');
    }
  });
