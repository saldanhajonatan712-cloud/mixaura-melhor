import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Bot, Loader2, Mic, MicOff, Send, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@project/components/ui/alert-dialog';
import { cn } from '@project/components/lib/utils';
import { askAura } from '../lib/ai.functions';
import { needsConfirm, runAction, type Action } from '../ai/actions';
import { parseLocal, resolveRelative } from '../ai/local';
import { useSpeech, type MicState } from '../hooks/useSpeech';
import type { Plugin } from '../hooks/usePlugin';
import type { Visual } from '../hooks/useVisual';

type Msg = { role: 'user' | 'assistant'; content: string; log?: string[] };
const HIST_KEY = 'mixaura.chat';
const WELCOME: Msg = { role: 'assistant', content: 'Oi! Sou a AURA. Fale pelo microfone ou digite como quer a voz, o dragão ou a interface, e eu ajusto os controles.' };
const EXAMPLES = ['Voz encorpada com brilho e presença, estilo trap moderno', 'Deixe o dragão azul-gelo com detalhes roxos e olhos vermelhos', 'Carregue o preset Pagode Romântico e ative a MÁGICA em 40%'];
const STATUS: Record<MicState | 'thinking' | 'speaking', string> = {
  idle: '', listening: '🎙 Ouvindo…', unsupported: 'Reconhecimento de voz indisponível neste navegador (use Chrome, Edge ou Safari).',
  denied: 'Microfone sem permissão. Libere no cadeado da barra de endereço — ou continue digitando abaixo.', error: 'Microfone indisponível no momento.',
  thinking: 'Processando…', speaking: '🔊 Respondendo…',
};

export function AuraChat({ pl, visual }: { pl: Plugin; visual: Visual }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [pending, setPending] = useState<{ action: Action; question: string } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const speech = useSpeech(text => send(text));
  useEffect(() => { try { const h = JSON.parse(localStorage.getItem(HIST_KEY) ?? '[]') as Msg[]; if (h.length) setMsgs(h); } catch { /* ignore */ } }, []);
  useEffect(() => { localStorage.setItem(HIST_KEY, JSON.stringify(msgs.slice(-60))); endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, open]);

  const execute = (actions: Action[]) => {
    const log: string[] = [];
    for (const raw of actions) {
      const a = resolveRelative(raw, pl.params);
      const q = needsConfirm(a, pl);
      if (q) { setPending({ action: a, question: q }); log.push('⏳ aguardando sua confirmação'); continue; }
      log.push(runAction(a, pl, visual));
    }
    return log;
  };
  const reply = (content: string, actions: Action[]) => {
    setMsgs(m => [...m, { role: 'assistant', content, log: execute(actions) }]);
    void speech.speak(content);
  };

  const ask = useMutation({
    mutationFn: (history: Msg[]) => askAura({
      data: {
        messages: history.slice(-12).map(m => ({ role: m.role, content: m.content.slice(0, 2000) })),
        state: JSON.stringify({ preset: pl.presetName, params: pl.params, magic: pl.magic, magicOn: pl.magicOn, clean: pl.clean, power: pl.power, magicAnalysis: pl.engine?.magicInfo.notes, dragon: visual.custom ?? visual.color, fire: visual.fire, knobSize: visual.knobSize }),
      },
    }),
    onSuccess: ({ reply: text, actionsJson }) => reply(text, JSON.parse(actionsJson) as Action[]),
    onError: (e, history) => {
      const local = parseLocal(history[history.length - 1].content, pl.allPresets.map(p => p.name));
      reply(local.actions.length ? local.reply : `⚠ ${e.message} ${local.reply}`, local.actions);
    },
  });

  function send(text: string) {
    const t = text.trim();
    if (!t || ask.isPending) return;
    setOpen(true);
    const next = [...msgs, { role: 'user' as const, content: t }];
    setMsgs(next);
    setInput('');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const local = parseLocal(t, pl.allPresets.map(p => p.name));
      reply(local.reply, local.actions);
      return;
    }
    ask.mutate(next);
  }

  const status = ask.isPending ? STATUS.thinking : speech.speaking ? STATUS.speaking : STATUS[speech.state];
  return (
    <>
      <button onClick={() => setOpen(o => !o)} className={cn('magica-btn fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full px-5 py-3 font-display font-black shadow-2xl', speech.state === 'listening' && 'animate-pulse')}>
        {open ? <X className="h-5 w-5" /> : <Bot className="h-5 w-5" />}IA AURA
        {speech.state === 'listening' && <span className="h-2 w-2 rounded-full bg-red-500 shadow-[0_0_8px_red]" />}
      </button>
      {open && (
        <div className="gold-frame fixed bottom-20 right-5 z-40 flex h-[min(560px,75vh)] w-[min(400px,calc(100vw-2.5rem))] flex-col bg-black/95 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between border-b border-primary/30 px-4 py-2">
            <span className="font-display font-black tracking-widest text-primary">AURA • ASSISTENTE{speech.engine && <span className="ml-2 align-middle text-[9px] font-semibold tracking-normal text-muted-foreground">{speech.engine === 'neural' ? 'voz neural' : 'voz do navegador'}</span>}</span>
            <div className="flex gap-1">
              <button onClick={() => speech.setVoiceOn(!speech.voiceOn)} className="rounded p-1 text-primary hover:bg-primary/10" aria-label="Resposta por voz" title={speech.voiceOn ? 'Resposta falada ligada' : 'Resposta falada desligada'}>{speech.voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
              <button onClick={() => setMsgs([WELCOME])} className="rounded p-1 text-primary hover:bg-primary/10" aria-label="Limpar histórico" title="Limpar histórico"><Trash2 className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-3 text-sm">
            {msgs.map((m, i) => (
              <div key={i} className={cn('max-w-[88%] rounded-lg px-3 py-2', m.role === 'user' ? 'ml-auto bg-primary text-primary-foreground' : 'bg-[#1a120a] text-foreground')}>
                {m.content}
                {m.log && m.log.length > 0 && <ul className="mt-1.5 space-y-0.5 border-t border-primary/20 pt-1.5 text-xs text-primary/90">{m.log.map((l, j) => <li key={j}>{l}</li>)}</ul>}
              </div>
            ))}
            {speech.interim && <div className="ml-auto max-w-[88%] rounded-lg border border-dashed border-primary/50 px-3 py-2 italic text-muted-foreground">{speech.interim}</div>}
            {msgs.length === 1 && <div className="space-y-1.5">{EXAMPLES.map(e => <button key={e} onClick={() => send(e)} className="block w-full rounded border border-primary/30 px-2 py-1.5 text-left text-xs hover:bg-primary/10">{e}</button>)}</div>}
            <div ref={endRef} />
          </div>
          {status && <div className={cn('flex items-center gap-2 border-t border-primary/20 px-3 py-1 text-xs', ['denied', 'unsupported', 'error'].includes(speech.state) && !ask.isPending ? 'text-red-400' : 'text-primary')}>{ask.isPending && <Loader2 className="h-3 w-3 animate-spin" />}{status}</div>}
          <form onSubmit={e => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-primary/30 p-2">
            <button type="button" onClick={speech.toggle} aria-label="Falar com a AURA" className={cn('metal-btn grid h-10 w-10 shrink-0 place-items-center', speech.state === 'listening' && 'text-red-500 ring-2 ring-red-500')}>
              {speech.state === 'listening' ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input value={input} onChange={e => setInput(e.target.value)} maxLength={2000} placeholder="Digite ou fale um comando…" className="metal-field h-10 min-w-0 flex-1 px-3 text-sm outline-none" />
            <button disabled={ask.isPending || !input.trim()} className="metal-btn grid h-10 w-10 shrink-0 place-items-center disabled:opacity-40" aria-label="Enviar"><Send className="h-4 w-4" /></button>
          </form>
        </div>
      )}
      <AlertDialog open={!!pending} onOpenChange={o => !o && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar ação da IA</AlertDialogTitle>
            <AlertDialogDescription>{pending?.question}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (pending) toast(runAction(pending.action, pl, visual)); setPending(null); }}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
