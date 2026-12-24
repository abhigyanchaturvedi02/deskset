import { useEffect, useState, type ReactNode } from "react";
import { parseTable, type Row } from "./logic/table";

/** State that stays in this browser. Tools that handle private text use ordinary state instead. */
export function useSaved<T>(key: string, start: T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const text = localStorage.getItem(`deskset-${key}`);
      return text ? (JSON.parse(text) as T) : start;
    } catch {
      return start;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(`deskset-${key}`, JSON.stringify(value));
    } catch {
      // Storage is blocked or full. The tool still works until the tab closes.
    }
  }, [key, value]);
  return [value, setValue];
}
export const newId = () => crypto.randomUUID();

export function Copy({ text, children = "Copy", main }: { text: string; children?: ReactNode; main?: boolean }) {
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(""), 2500);
    return () => clearTimeout(timer);
  }, [said]);
  return (
    <button
      type="button"
      className={main ? "main" : undefined}
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setSaid("Copied");
        } catch {
          setSaid("Copying is blocked here");
        }
      }}
    >
      <span aria-live="polite">{said || children}</span>
    </button>
  );
}

export function save(name: string, data: string | Uint8Array<ArrayBuffer>, type = "text/csv") {
  const body = typeof data === "string" && type === "text/csv" ? `\uFEFF${data}` : data;
  const url = URL.createObjectURL(new Blob([body], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function Area({ label, value, set, rows = 10, hint, note }: { label: string; value: string; set?: (value: string) => void; rows?: number; hint?: string; note?: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea rows={rows} value={value} placeholder={hint} spellCheck={false} readOnly={!set} onChange={(e) => set?.(e.target.value)} />
      {note && <small>{note}</small>}
    </label>
  );
}

export function Field({ label, note, children }: { label: string; note?: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {note && <small>{note}</small>}
    </label>
  );
}

/** A number box that can be emptied while you type. */
export function Num({ value, set, min = 0, max = 1e12, step = "any", label }: { value: number; set: (value: number) => void; min?: number; max?: number; step?: number | "any"; label?: string }) {
  const [text, setText] = useState(String(value));
  if (text !== "" && Number(text) !== value && document.activeElement?.getAttribute("data-num") !== "typing") setText(String(value));
  return (
    <input
      type="number"
      inputMode="decimal"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={text}
      onFocus={(e) => e.target.setAttribute("data-num", "typing")}
      onBlur={(e) => {
        e.target.removeAttribute("data-num");
        setText(String(value));
      }}
      onChange={(e) => {
        setText(e.target.value);
        const next = Number(e.target.value);
        set(Number.isFinite(next) ? Math.min(max, Math.max(min, next)) : min);
      }}
    />
  );
}

/** A table that can be pasted from a spreadsheet or opened as a CSV file. */
export function Sheet({ label, text, set }: { label: string; text: string; set: (text: string) => void }) {
  const [problem, setProblem] = useState("");
  return (
    <div className="sheet">
      <Area label={label} value={text} set={set} rows={7} hint="Copy the cells from your spreadsheet, headings included, and paste them here" />
      <span className="file">
        <label>
          Open a CSV file
          <input
            type="file"
            accept=".csv,.tsv,.txt,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              if (/\.xlsx?$/i.test(file.name)) return setProblem("That's an Excel file. Save it as CSV first, or paste the cells.");
              setProblem("");
              set(await file.text());
            }}
          />
        </label>
      </span>
      {problem && <p className="flag" role="alert">{problem}</p>}
    </div>
  );
}
export const useTable = (text: string): Row[] => parseTable(text);

/** Swaps between your own work and the example. */
export function Start({ empty, clear, example }: { empty: boolean; clear: () => void; example: () => void }) {
  return (
    <button type="button" className="quiet" onClick={empty ? example : clear}>
      {empty ? "Show the example" : "Clear and start my own"}
    </button>
  );
}
