import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { errorMessage, get, send } from '../lib/api';
import { Spinner, cx } from './ui';

const QUICK = [
  'Cara presensi masuk?',
  'Bagaimana mengajukan kasbon?',
  'Kenapa izin saya ditolak?',
  'Cara melihat slip gaji?',
];
const WELCOME = {
  role: 'assistant',
  content:
    'Halo! Aku asisten panduan aplikasi. Tanyakan cara presensi, pengajuan izin/sakit/kasbon, atau slip gaji.',
};

/** **tebal** menjadi <strong>; aman karena tidak memakai HTML mentah. */
const inline = (line) =>
  line
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) =>
      part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : (
        part
      ),
    );

/** Jawaban chatbot (Markdown sederhana dari Gemini): baris "- " menjadi butir, **teks** menjadi tebal. */
function RichText({ text }) {
  const blocks = [];
  for (const raw of String(text || '').split('\n')) {
    const bullet = raw.match(/^\s*[-*•]\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      if (last?.type === 'ul') last.items.push(bullet[1]);
      else blocks.push({ type: 'ul', items: [bullet[1]] });
    } else if (raw.trim()) blocks.push({ type: 'p', text: raw });
  }
  return (
    <div className="space-y-1.5 whitespace-normal">
      {blocks.map((b, i) =>
        b.type === 'ul' ? (
          <ul key={i} className="list-disc space-y-0.5 pl-4">
            {b.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{inline(b.text)}</p>
        ),
      )}
    </div>
  );
}

export default function ChatWidget({ className }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState([WELCOME]);
  const [sessionId, setSessionId] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const end = useRef(null);

  useEffect(() => {
    if (!open || loaded) return;
    setLoaded(true);
    get('/chatbot/history')
      .then((r) => {
        if (r.data.messages.length) {
          setSessionId(r.data.sessionId);
          setMsgs([WELCOME, ...r.data.messages.filter((m) => m.status !== 'error')]);
        }
      })
      .catch(() => {});
  }, [open, loaded]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [msgs, open]);

  async function ask(message) {
    const m = message.trim();
    if (!m || busy) return;
    setText('');
    setBusy(true);
    setMsgs((l) => [...l, { role: 'user', content: m }]);
    try {
      const { data } = await send('post', '/chatbot/ask', {
        sessionId: sessionId || undefined,
        message: m,
      });
      setSessionId(data.sessionId);
      setMsgs((l) => [
        ...l,
        {
          role: 'assistant',
          content: data.answer,
          notice: data.notice,
          refused: data.status === 'refused',
        },
      ]);
    } catch (e) {
      setMsgs((l) => [...l, { role: 'assistant', content: errorMessage(e), error: true }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Buka bantuan chatbot"
        className={cx(
          'no-print fixed right-4 z-40 grid h-14 w-14 place-items-center rounded-full border-2 border-paper bg-ink text-paper shadow-pop transition hover:scale-105',
          className,
          open && 'hidden',
        )}
      >
        <MessageCircle className="h-6 w-6" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Chatbot panduan"
          className="no-print fixed inset-x-0 bottom-0 z-50 flex h-[78vh] flex-col rounded-t-2xl border border-line bg-paper shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[34rem] sm:w-96 sm:rounded-2xl"
        >
          <div className="flex items-center justify-between rounded-t-2xl bg-chrome px-4 py-3 text-white">
            <div>
              <p className="font-display text-lg">Tanya cara pakai</p>
              <p className="text-xs text-white/70">Seputar presensi, pengajuan, dan slip gaji</p>
            </div>
            <button
              onClick={() => setOpen(false)}
              aria-label="Tutup chatbot"
              className="grid h-11 w-11 place-items-center rounded-lg hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
            {msgs.map((m, i) => (
              <div
                key={i}
                className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}
              >
                <div
                  className={cx(
                    'max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm',
                    m.role === 'user'
                      ? 'bg-ink text-paper'
                      : m.error
                        ? 'bg-danger-soft text-danger'
                        : 'bg-wash',
                  )}
                >
                  {m.role === 'user' ? m.content : <RichText text={m.content} />}
                  {m.notice && <p className="mt-1 text-xs font-medium text-warn">{m.notice}</p>}
                </div>
              </div>
            ))}
            {busy && <Spinner label="Mengetik…" />}
            <div ref={end} />
          </div>
          <div className="border-t border-line p-3">
            {msgs.length <= 1 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {QUICK.map((q) => (
                  <button
                    key={q}
                    onClick={() => ask(q)}
                    className="min-h-[44px] rounded-full border border-line px-3 text-xs font-medium transition hover:border-ink"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(text);
              }}
              className="flex gap-2"
            >
              <input
                className="input"
                value={text}
                maxLength={500}
                onChange={(e) => setText(e.target.value)}
                placeholder="Tulis pertanyaan…"
                aria-label="Pertanyaan"
              />
              <button
                type="submit"
                disabled={busy || !text.trim()}
                aria-label="Kirim"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-ink text-paper disabled:opacity-40"
              >
                <Send className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
