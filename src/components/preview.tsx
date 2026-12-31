import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function Preview({ text, label }: { text: string; label: string }) {
  return (
    <article className="prose" dir="auto" aria-label={label}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </article>
  );
}
