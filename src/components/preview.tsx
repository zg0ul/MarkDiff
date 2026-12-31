import { useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function Preview({ text, label }: { text: string; label: string }) {
  // The visit counter reports the address of a clicked link. Links here are part of the user's own text,
  // so the click must not reach it. It listens on the document, and the window comes first.
  useEffect(() => {
    const keepPrivate = (event: MouseEvent) => {
      if ((event.target as Element).closest?.(".prose a")) event.stopPropagation();
    };
    window.addEventListener("click", keepPrivate, true);
    return () => window.removeEventListener("click", keepPrivate, true);
  }, []);

  return (
    <article className="prose" dir="auto" aria-label={label}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
    </article>
  );
}
