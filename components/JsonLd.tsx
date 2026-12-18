/** schema.org ma'lumotlari (Google/Yandex uchun). `<` belgisi qochiriladi: skript ichidan chiqib ketmasin. */
export default function JsonLd({ data }: { data: object | object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
