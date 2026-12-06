import { useEffect } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Info } from 'lucide-react';
import guideMd from '../content/PANDUAN.md?raw';
import { Card, PageHeader } from '../components/ui';
import { useAuth } from '../lib/contexts';

const inline = (text) =>
  text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, index) =>
      part.startsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part,
    );

const slug = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const [, intro, ...groups] = guideMd.trim().split(/^# .*$|^## /m);
const chapters = groups.map((group) => {
  const [title, ...topics] = group.trim().split(/^### /m);
  const chapterTitle = title.trim();
  const id = slug(chapterTitle);

  return {
    title: chapterTitle,
    id,
    topics: topics.map((topic) => {
      const [heading, ...lines] = topic.trim().split(/\r?\n/);
      return { title: heading, id: `${id}-${slug(heading)}`, lines };
    }),
  };
});

function TopicBody({ lines }) {
  const blocks = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const item = line.match(/^(\d+\.|[-*])\s+(.+)/);
    if (!item) {
      blocks.push({ type: 'paragraph', text: line });
      continue;
    }

    const type = item[1].endsWith('.') ? 'ol' : 'ul';
    const previous = blocks.at(-1);
    if (previous?.type === type) previous.items.push(item[2]);
    else blocks.push({ type, items: [item[2]] });
  }

  return (
    <div className="space-y-3 text-base leading-7">
      {blocks.map(({ type, text, items }, index) => {
        if (type === 'paragraph') return <p key={index}>{inline(text)}</p>;

        const List = type;
        const marker = type === 'ol' ? 'list-decimal' : 'list-disc';
        return (
          <List
            key={index}
            className={`${marker} space-y-2.5 pl-6 marker:font-semibold marker:text-mute`}
          >
            {items.map((item) => (
              <li key={item} className="pl-1">
                {inline(item)}
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}

const linkFocus =
  'rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink';

export default function Guide() {
  const { user } = useAuth();
  // Karyawan hanya melihat bab untuknya; owner melihat semua bab.
  const visible =
    user?.role === 'owner'
      ? chapters
      : chapters.filter((chapter) => chapter.id === 'untuk-karyawan');
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    target?.scrollIntoView();
  }, []);

  return (
    <div className="[container:guide/inline-size]">
      <PageHeader title="Panduan" subtitle="Cara memakai aplikasi presensi Kedai Hitam Putih." />

      <div className="grid w-full items-start gap-4 [@container_guide_(min-width:52rem)]:grid-cols-[minmax(0,1fr)_16rem]">
        <Card className="scroll-mt-24 !p-4 [@container_guide_(min-width:52rem)]:sticky [@container_guide_(min-width:52rem)]:top-20 [@container_guide_(min-width:52rem)]:col-start-2 [@container_guide_(min-width:52rem)]:row-start-1">
          <nav aria-labelledby="daftar-isi-panduan">
            <h2
              id="daftar-isi-panduan"
              tabIndex={-1}
              className="flex scroll-mt-24 items-center gap-2 font-semibold"
            >
              <BookOpen aria-hidden="true" className="h-5 w-5 text-mute" />
              Daftar isi
            </h2>
            <div className="mt-3 grid gap-4 [@container_guide_(min-width:21rem)]:grid-cols-2 [@container_guide_(min-width:52rem)]:max-h-[calc(100dvh-14rem)] [@container_guide_(min-width:52rem)]:grid-cols-1 [@container_guide_(min-width:52rem)]:overflow-y-auto [@container_guide_(min-width:52rem)]:p-1">
              {visible.map(({ id, title, topics }) => (
                <div key={id}>
                  <a
                    href={`#${id}`}
                    className={`${linkFocus} flex items-center justify-between gap-2 bg-wash px-3 py-2 text-sm font-semibold hover:underline`}
                  >
                    {title}
                    <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0 text-mute" />
                  </a>
                  <ul className="mt-1">
                    {topics.map((topic) => (
                      <li key={topic.id}>
                        <a
                          href={`#${topic.id}`}
                          className={`${linkFocus} block px-3 py-2 text-sm leading-5 hover:bg-wash hover:underline`}
                        >
                          {topic.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </nav>
        </Card>

        <article
          aria-label="Panduan Presensi Kedai Hitam Putih"
          className="min-w-0 space-y-5 [@container_guide_(min-width:52rem)]:col-start-1 [@container_guide_(min-width:52rem)]:row-start-1"
        >
          <div className="flex items-start gap-3 rounded-2xl border border-line bg-paper px-4 py-3 text-sm leading-6">
            <Info aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-mute" />
            <p>{inline(intro.trim())}</p>
          </div>

          {visible.map(({ id, title, topics }) => (
            <section key={id} aria-labelledby={id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line pb-2">
                <h2
                  id={id}
                  tabIndex={-1}
                  className="scroll-mt-24 text-2xl font-semibold tracking-tight"
                >
                  {title}
                </h2>
                <a
                  href="#daftar-isi-panduan"
                  className={`${linkFocus} inline-flex items-center gap-1 px-1 py-2 text-sm text-mute hover:text-ink hover:underline`}
                >
                  <ArrowUp aria-hidden="true" className="h-4 w-4" />
                  Daftar isi
                </a>
              </div>
              {topics.map((topic) => (
                <Card key={topic.id} className="!p-4 sm:!px-5">
                  <h3
                    id={topic.id}
                    tabIndex={-1}
                    className="mb-3 scroll-mt-24 text-lg font-semibold leading-snug target:underline target:decoration-line target:underline-offset-4"
                  >
                    {topic.title}
                  </h3>
                  <TopicBody lines={topic.lines} />
                </Card>
              ))}
            </section>
          ))}
        </article>
      </div>
    </div>
  );
}
