import guideMd from '../../../docs/PANDUAN.md?raw';
import { Card, PageHeader } from '../components/ui';

const inline = (t) =>
  t
    .split(/(\*\*[^*]+\*\*)/g)
    .map((p, i) => (p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : p));

/** Penampil Markdown sederhana (judul, daftar, paragraf, tebal) agar tanpa dependensi tambahan. */
function Markdown({ source }) {
  const out = [];
  let list = null;
  const flush = () => {
    if (list) {
      out.push(
        list.ordered ? (
          <ol key={out.length} className="my-2 list-decimal space-y-1 pl-6">
            {list.items}
          </ol>
        ) : (
          <ul key={out.length} className="my-2 list-disc space-y-1 pl-6">
            {list.items}
          </ul>
        ),
      );
      list = null;
    }
  };
  source.split('\n').forEach((raw, i) => {
    const l = raw.trimEnd();
    const li = l.match(/^\s*(?:(\d+)\.|[-*])\s+(.*)/);
    if (li) {
      const ordered = !!li[1];
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push(<li key={i}>{inline(li[2])}</li>);
      return;
    }
    flush();
    if (/^###\s/.test(l))
      out.push(
        <h3 key={i} className="mt-4 text-base font-bold">
          {inline(l.slice(4))}
        </h3>,
      );
    else if (/^##\s/.test(l))
      out.push(
        <h2 key={i} className="mt-6 text-xl font-bold">
          {inline(l.slice(3))}
        </h2>,
      );
    else if (/^#\s/.test(l))
      out.push(
        <h2 key={i} className="mt-2 text-2xl font-extrabold">
          {inline(l.slice(2))}
        </h2>,
      );
    else if (l.trim())
      out.push(
        <p key={i} className="my-2 leading-relaxed">
          {inline(l)}
        </p>,
      );
  });
  flush();
  return <>{out}</>;
}

export default function Guide() {
  return (
    <>
      <PageHeader title="Panduan Penggunaan" subtitle="Langkah singkat untuk karyawan dan owner." />
      <Card className="max-w-3xl">
        <Markdown source={guideMd} />
      </Card>
    </>
  );
}
