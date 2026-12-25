import { lazy, Suspense, useState, type ComponentType } from "react";
import { ThemeToggle } from "./ThemeToggle";
import { groups, tools, type Tool } from "./tools";

const base = import.meta.env.BASE_URL;
const from = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) => lazy(async () => ({ default: (await load())[name] }));
const money = () => import("./tools/money");
const writing = () => import("./tools/writing");
const planning = () => import("./tools/planning");
const files = () => import("./tools/files");
const views: Record<string, ComponentType> = {
  reconcile: from(money, "Reconcile"), claims: from(money, "Claims"), cash: from(money, "Cash"), pay: from(money, "Pay"),
  minutes: from(writing, "Minutes"), redline: from(writing, "Redline"), plain: from(writing, "Plain"), mask: from(writing, "Mask"), worklog: from(writing, "Worklog"),
  overlap: from(planning, "Overlap"), leave: from(planning, "Leave"), decide: from(planning, "Decide"), plan: from(planning, "Plan"),
  pdf: from(files, "Pdf"), tidy: from(files, "Tidy"),
};

export function App() {
  const slug = location.pathname.slice(base.length).replace(/\/.*$/, "");
  const tool = tools.find((t) => t.slug === slug);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar no-print">
        <a className="logo" href={base}>Deskset</a>
        {tool && <a href={base}>All tools</a>}
        <ThemeToggle />
      </header>
      <main id="main">{tool ? <Page tool={tool} /> : <Home missing={slug !== ""} />}</main>
      <footer className="no-print"><p>Everything runs in your browser. Nothing you type or open is uploaded.</p><p><a href="/deskset/privacy/">Privacy</a> · Made by <a href="https://abhigyanchaturvedi.vercel.app">Abhigyan Chaturvedi</a></p></footer>
    </>
  );
}

function Page({ tool }: { tool: Tool }) {
  const View = views[tool.slug]!;
  return (
    <article className="folder">
      <div className="tab no-print">{tool.group}</div>
      <header className="no-print"><h1>{tool.title}</h1><p>{tool.line}</p></header>
      <div className="sheet-area"><Suspense fallback={<p>Opening…</p>}><View /></Suspense></div>
    </article>
  );
}

function Home({ missing }: { missing: boolean }) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = tools.filter((tool) => words.every((word) => `${tool.title} ${tool.line} ${tool.group} ${tool.slug}`.toLowerCase().includes(word)));
  return (
    <div className="home">
      <h1>{missing ? "There's no tool at that address." : "What do you need to get done?"}</h1>
      <p className="lead">Fifteen small tools for office work. No accounts, and your files stay on your computer.</p>
      <label className="field search"><span>Find a tool</span><input type="search" value={query} placeholder="Try invoice, leave or PDF" onChange={(e) => setQuery(e.target.value)} /></label>
      {groups.map((group) => {
        const items = shown.filter((tool) => tool.group === group);
        return items.length > 0 && (
          <section className="folder" key={group}>
            <h2 className="tab">{group}</h2>
            <ul>{items.map((tool) => <li key={tool.slug}><a href={`${base}${tool.slug}/`}><strong>{tool.title}</strong><span>{tool.line}</span></a></li>)}</ul>
          </section>
        );
      })}
      {!shown.length && <p>Nothing matches “{query}”. {/invoice|bill/i.test(query) ? <>For invoices, use <a href="https://abhigyanchaturvedi02.github.io/billhook/">Billhook</a>.</> : "Try a simpler word."}</p>}
    </div>
  );
}
