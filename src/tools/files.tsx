import { useMemo, useState } from "react";
import { readPages } from "../logic/pages";
import { writeTable } from "../logic/table";
import { everything, tidy, type Options } from "../logic/tidy";
import { Copy, Field, newId, save, Sheet, Start, useTable } from "../ui";

interface Item {
  id: string;
  name: string;
  bytes: ArrayBuffer;
  count: number;
  pages: string;
  turn: number;
}

export function Pdf() {
  const [items, setItems] = useState<Item[]>([]);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const reads = items.map((item) => readPages(item.pages, item.count));
  const total = reads.reduce<number>((sum, read) => sum + (typeof read === "string" ? 0 : read.length), 0);
  const wrong = reads.some((read) => typeof read === "string");
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setProblem("");
    const { PDFDocument } = await import("pdf-lib");
    const fresh: Item[] = [];
    const failed: string[] = [];
    for (const file of files) {
      try {
        const bytes = await file.arrayBuffer();
        const doc = await PDFDocument.load(bytes);
        fresh.push({ id: newId(), name: file.name, bytes, count: doc.getPageCount(), pages: "", turn: 0 });
      } catch (error) {
        failed.push(`${file.name} ${/encrypt/i.test(String(error)) ? "is locked with a password" : "isn't a PDF that can be read"}`);
      }
    }
    setItems((now) => [...now, ...fresh]);
    setProblem(failed.length ? `${failed.join(". ")}.` : "");
    setBusy(false);
  };
  const make = async () => {
    setBusy(true);
    try {
      const { PDFDocument, degrees } = await import("pdf-lib");
      const out = await PDFDocument.create();
      for (const [i, item] of items.entries()) {
        const wanted = reads[i]!;
        if (typeof wanted === "string") return;
        const source = await PDFDocument.load(item.bytes);
        for (const page of await out.copyPages(source, wanted)) {
          if (item.turn) page.setRotation(degrees((page.getRotation().angle + item.turn) % 360));
          out.addPage(page);
        }
      }
      save(items.length === 1 ? items[0]!.name.replace(/\.pdf$/i, "-pages.pdf") : "merged.pdf", new Uint8Array(await out.save()), "application/pdf");
    } catch {
      setProblem("Those pages couldn't be put together. One of the files may be damaged.");
    } finally {
      setBusy(false);
    }
  };
  const set = (id: string, part: Partial<Item>) => setItems(items.map((item) => (item.id === id ? { ...item, ...part } : item)));
  const move = (i: number, by: number) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by]!, next[i]!];
    setItems(next);
  };
  return (
    <>
      <h2 className="answer">{items.length ? `${total} ${total === 1 ? "page" : "pages"} in your new PDF` : "Add the PDFs you want to join, split or turn."}</h2>
      <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files); }}>
        <span className="file"><label>Choose PDFs<input type="file" accept="application/pdf,.pdf" multiple onChange={(e) => { void add(e.target.files); }} /></label></span>
        <p>or drop them here. They're opened on your device and never uploaded.</p>
      </div>
      {problem && <p className="flag" role="alert">{problem}</p>}
      <ul className="rows">
        {items.map((item, i) => (
          <li key={item.id}>
            <h3>{item.name}</h3>
            <div className="line">
              <Field label={`Pages, out of ${item.count}`}><input value={item.pages} placeholder="All, or 1-3, 5" aria-invalid={typeof reads[i] === "string" || undefined} onChange={(e) => set(item.id, { pages: e.target.value })} /></Field>
              <Field label="Turn"><select value={item.turn} onChange={(e) => set(item.id, { turn: Number(e.target.value) })}><option value={0}>As it is</option><option value={90}>Right</option><option value={270}>Left</option><option value={180}>Upside down</option></select></Field>
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)}>Move up<span className="hidden"> {item.name}</span></button>
              <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)}>Move down<span className="hidden"> {item.name}</span></button>
              <button type="button" className="quiet" onClick={() => setItems(items.filter((other) => other.id !== item.id))}>Remove<span className="hidden"> {item.name}</span></button>
            </div>
            {typeof reads[i] === "string" && <p className="flag">{reads[i]}</p>}
          </li>
        ))}
      </ul>
      {items.length > 0 && <button type="button" className="main" disabled={busy || wrong || !total} onClick={make}>{busy ? "Working…" : "Download the new PDF"}</button>}
    </>
  );
}

const messy = `Name,Email,Joined,Paid,Mobile
  asha   rao,Asha@Firm.in,3/4/26,"₹1,20,000",09810012345
ASHA RAO,asha@firm.in,2026-04-03,120000,09810012345
Rohan Mehta,rohan@firm.in ,5 Jan 2026,Rs. 500,09810054321
,,,,
meera iyer,MEERA@firm.in,Jan 14 2026,(250),09810099887
Vikram Shah,vikram@firm.in,sometime in May,1800,09810077665
Tara Bose,tara@firm.in,21/02/2026,900,09810066554
Kabir Anand,kabir@firm.in,02-03-2026,"2,400",09810044332`;
const jobsList: [keyof Options, string][] = [["spaces", "Trim extra spaces"], ["blanks", "Drop empty rows"], ["repeats", "Drop repeated rows"], ["dates", "Write dates as 2026-04-03"], ["amounts", "Turn amounts into plain numbers"], ["emails", "Lower-case emails"], ["names", "Capitalise names"]];

export function Tidy() {
  const [text, setText] = useState(messy);
  const [options, setOptions] = useState<Options>({ ...everything, names: true });
  const rows = useTable(text);
  const result = useMemo(() => tidy(rows, options), [rows, options]);
  const { cells, blanks, repeats } = result.counts;
  // Empty rows are already dropped while reading, so count them from the text itself.
  const empty = blanks + (options.blanks ? text.trim().split(/\r?\n/).filter((line) => /^[\s,;\t]*$/.test(line)).length : 0);
  const odd = new Set(result.odd.map((o) => `${o.row}|${o.col}`));
  const out = writeTable(result.rows);
  const done = [cells && `fixed ${cells} ${cells === 1 ? "cell" : "cells"}`, repeats && `dropped ${repeats} repeated ${repeats === 1 ? "row" : "rows"}`, empty && `dropped ${empty} empty ${empty === 1 ? "row" : "rows"}`].filter(Boolean).join(", ");
  return (
    <>
      <div className="two">
        <Sheet label="Your messy table" text={text} set={setText} />
        <fieldset><legend>What to do</legend>{jobsList.map(([key, label]) => <label key={key} className="tick"><input type="checkbox" checked={options[key]} onChange={(e) => setOptions({ ...options, [key]: e.target.checked })} />{label}</label>)}</fieldset>
      </div>
      <Start empty={!text} clear={() => setText("")} example={() => setText(messy)} />
      {rows.length > 1 && (
        <>
          <h2 className="answer">{done ? `${done[0]!.toUpperCase()}${done.slice(1)}.` : "Nothing needed fixing."}</h2>
          {result.odd.length > 0 && <p className="flag">{result.odd.length} {result.odd.length === 1 ? "cell doesn't fit its column and needs" : "cells don't fit their column and need"} a person: {result.odd.slice(0, 3).map((o) => `“${o.text}”`).join(", ")}.</p>}
          <p className="line"><button type="button" className="main" onClick={() => save("tidy.csv", out)}>Download the clean file</button><Copy text={result.rows.map((row) => row.join("\t")).join("\n")}>Copy for a spreadsheet</Copy></p>
          <div className="scroll"><table>
            <thead><tr>{result.rows[0]!.map((cell, i) => <th key={i}>{cell}</th>)}</tr></thead>
            <tbody>{result.rows.slice(1, 101).map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c} className={odd.has(`${r + 1}|${c}`) ? "wrong" : result.changed[r + 1]![c] ? "fixed" : undefined}>{cell}</td>)}</tr>)}</tbody>
          </table></div>
          {result.rows.length > 101 && <p>Showing the first 100 of {result.rows.length - 1} rows. The download has them all.</p>}
          <p><small>Shaded cells were changed. Underlined ones need checking.</small></p>
        </>
      )}
    </>
  );
}
