import Workbench from "@/components/workbench";

export default function Home() {
  return (
    <Workbench
      intro={
        <div>
          <h1>
            See <span aria-hidden="true" className="struck">everything</span> <span className="inserted">what changed</span> in your Markdown
          </h1>
          <p>
            Put two versions of a README, a note or a prompt side by side. Edit either one and watch the differences update. Your text never leaves this browser.{" "}
            <a href="https://zg0ul.com/projects/markdiff" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-[var(--ink)]">How MarkDiff saves drafts</a>
          </p>
        </div>
      }
    />
  );
}
