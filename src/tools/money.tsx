import { useMemo, useState } from "react";
import { canWait, forecast, type Every, type Flow } from "../logic/cash";
import { byCategory, categories, queries, type Category, type Expense, type Limits } from "../logic/claims";
import { maxCtc, takeHome, type Salary } from "../logic/pay";
import { guessColumns, readEntries, reconcile, type Columns, type Entry } from "../logic/reconcile";
import { addDays, rupees, sayDate, sayDay, today, writeTable, type Row } from "../logic/table";
import { weekOf } from "../logic/worklog";
import { Copy, Field, newId, Num, save, Sheet, Start, useSaved, useTable } from "../ui";

const bank = `Date,Narration,Amount
01/12/2026,UPI KAVERI TRADERS,24000
03/12/2026,NEFT BLUE DOOR CAFE,11200
05/12/2026,NEEM TREE DENTAL INV 14 AND 15,31300
09/12/2026,BANK CHARGES,-118
12/12/2026,UPI NORTHLINE,15000`;
const ledger = `Date,Customer,Total
30/11/2026,Kaveri Traders,"24,000"
02/12/2026,Blue Door Café,"11,200"
02/12/2026,Neem Tree Dental,"19,800"
04/12/2026,Neem Tree Dental,"11,500"
10/12/2026,Northline Studio,"15,500"`;

export function Reconcile() {
  const [left, setLeft] = useState(bank);
  const [right, setRight] = useState(ledger);
  const [days, setDays] = useState(5);
  const [sign, setSign] = useState(false);
  const a = useTable(left);
  const b = useTable(right);
  const [pickA, setPickA] = useState<Columns | null>(null);
  const [pickB, setPickB] = useState<Columns | null>(null);
  const colA = pickA ?? guessColumns(a);
  const colB = pickB ?? guessColumns(b);
  const readA = readEntries(a, colA);
  const readB = readEntries(b, colB);
  const ready = colA.amount >= 0 && colB.amount >= 0 && readA.entries.length > 0 && readB.entries.length > 0;
  const result = ready ? reconcile(readA.entries, readB.entries, days, sign) : null;
  const left_ = result ? result.onlyA.length + result.onlyB.length : 0;
  const sum = (entries: Entry[]) => entries.reduce((total, entry) => total + entry.amount, 0);
  const sheet = result && writeTable([
    ["Status", "First list", "Second list", "Amount"],
    ...result.matched.map((m) => ["Matched", m.a.map(describe).join(" + "), m.b.map(describe).join(" + "), (sum(m.a) / 100).toFixed(2)]),
    ...result.onlyA.map((e) => ["Only in first", describe(e), "", (e.amount / 100).toFixed(2)]),
    ...result.onlyB.map((e) => ["Only in second", "", describe(e), (e.amount / 100).toFixed(2)]),
  ]);
  return (
    <>
      <div className="two even">
        <div><Sheet label="First list, such as a bank statement" text={left} set={(t) => { setLeft(t); setPickA(null); }} /><Pick rows={a} columns={colA} set={setPickA} /></div>
        <div><Sheet label="Second list, such as your ledger" text={right} set={(t) => { setRight(t); setPickB(null); }} /><Pick rows={b} columns={colB} set={setPickB} /></div>
      </div>
      <div className="line">
        <Field label="Days apart allowed"><Num value={days} set={(n) => setDays(Math.round(n))} max={60} step={1} /></Field>
        <label className="tick"><input type="checkbox" checked={sign} onChange={(e) => setSign(e.target.checked)} />One list shows payments as minus and the other doesn't</label>
        <Start empty={!left && !right} clear={() => { setLeft(""); setRight(""); setPickA(null); setPickB(null); }} example={() => { setLeft(bank); setRight(ledger); }} />
      </div>
      {!result && (left || right) && <p className="flag">Each list needs a heading row and a column of amounts. Pick the right columns above if they were guessed wrong.</p>}
      {result && (
        <>
          <h2 className="answer">{left_ ? `${left_} ${left_ === 1 ? "entry doesn't" : "entries don't"} match.` : "Everything matches."}</h2>
          <div className="two even">
            <Leftovers title="Only in the first list" entries={result.onlyA} total={sum(result.onlyA)} />
            <Leftovers title="Only in the second list" entries={result.onlyB} total={sum(result.onlyB)} />
          </div>
          {readA.skipped + readB.skipped > 0 && <p>{readA.skipped + readB.skipped} rows had no amount and were left out.</p>}
          <h2>{result.matched.length} matched</h2>
          <div className="scroll"><table>
            <thead><tr><th>First list</th><th>Second list</th><th className="n">Amount</th></tr></thead>
            <tbody>{result.matched.map((m, i) => <tr key={i}><td>{m.a.map((e) => <div key={e.row}>{describe(e)}</div>)}</td><td>{m.b.map((e) => <div key={e.row}>{describe(e)}</div>)}</td><td className="n">{rupees(sum(m.a))}</td></tr>)}</tbody>
          </table></div>
          <button type="button" className="main" onClick={() => save("matched.csv", sheet!)}>Download the result</button>
        </>
      )}
    </>
  );
}
const describe = (entry: Entry) => `${entry.text || `Row ${entry.row}`}${entry.date ? `, ${sayDay(entry.date)}` : ""}`;
function Pick({ rows, columns, set }: { rows: Row[]; columns: Columns; set: (columns: Columns) => void }) {
  if (rows.length < 2) return null;
  const choose = (key: keyof Columns, label: string) => (
    <Field label={label}><select value={columns[key]} onChange={(e) => set({ ...columns, [key]: Number(e.target.value) })}><option value={-1}>None</option>{rows[0]!.map((name, i) => <option key={i} value={i}>{name || `Column ${i + 1}`}</option>)}</select></Field>
  );
  return <div className="line">{choose("date", "Date column")}{choose("amount", "Amount column")}{choose("text", "Details column")}</div>;
}
function Leftovers({ title, entries, total }: { title: string; entries: Entry[]; total: number }) {
  return (
    <div>
      <h3>{title}</h3>
      {entries.length ? <ul className="ledger">{entries.map((e) => <li key={e.row} className="odd"><span>{describe(e)}</span><b>{rupees(e.amount)}</b></li>)}<li><span>Total</span><b>{rupees(total)}</b></li></ul> : <p>Nothing.</p>}
    </div>
  );
}

const spent: Expense[] = [
  { id: "e1", date: addDays(weekOf(today()), -6), category: "Travel", details: "Cab to client meeting", amount: 64_000, receipt: true },
  { id: "e2", date: addDays(weekOf(today()), -6), category: "Meals", details: "Lunch with client, 3 people", amount: 185_000, receipt: true },
  { id: "e3", date: addDays(weekOf(today()), -5), category: "Hotel", details: "One night, Pune", amount: 420_000, receipt: false },
];

export function Claims() {
  const [state, setState] = useSaved<{ name: string; items: Expense[]; limits: Limits; receiptOver: number }>("claims", { name: "", items: spent, limits: { Meals: 150_000 }, receiptOver: 50_000 });
  const { items } = state;
  const [form, setForm] = useState({ date: today(), category: "Travel" as Category, details: "", amount: "", receipt: true });
  const found = queries(items, state.limits, state.receiptOver);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  return (
    <div className="two">
      <div className="print">
        <h2 className="answer">{rupees(total)} to claim{state.name && ` for ${state.name}`}</h2>
        {found.size > 0 && <p className="flag no-print">{found.size} {found.size === 1 ? "item is" : "items are"} likely to be sent back.</p>}
        <div className="scroll"><table>
          <thead><tr><th>Date</th><th>For</th><th>Receipt</th><th className="n">Amount</th><th className="no-print"><span className="hidden">Remove</span></th></tr></thead>
          <tbody>{[...items].sort((a, b) => a.date.localeCompare(b.date)).map((item) => (
            <tr key={item.id}><td>{sayDate(item.date)}</td><td>{item.details || "No details"}<small>{item.category}</small>{found.get(item.id)?.map((note) => <small key={note} className="flag no-print">{note}</small>)}</td><td>{item.receipt ? "Yes" : "No"}</td><td className="n">{rupees(item.amount)}</td><td className="no-print"><button type="button" className="quiet" onClick={() => setState({ ...state, items: items.filter((other) => other.id !== item.id) })}>Remove</button></td></tr>
          ))}</tbody>
        </table></div>
        <ul className="ledger">{byCategory(items).map((row) => <li key={row.category}><span>{row.category}</span><b>{rupees(row.amount)}</b></li>)}</ul>
        <p className="line no-print">
          <button type="button" className="main" onClick={() => print()}>Print or save as PDF</button>
          <button type="button" onClick={() => save("expenses.csv", writeTable([["Date", "Category", "Details", "Receipt", "Amount"], ...items.map((i) => [i.date, i.category, i.details, i.receipt ? "Yes" : "No", (i.amount / 100).toFixed(2)])]))}>Download as a spreadsheet</button>
          <Start empty={!items.length} clear={() => setState({ ...state, items: [] })} example={() => setState({ ...state, items: spent })} />
        </p>
      </div>
      <div className="no-print">
        <form onSubmit={(e) => {
          e.preventDefault();
          const amount = Math.round(Number(form.amount) * 100);
          if (!(amount > 0)) return;
          setState({ ...state, items: [...items, { ...form, id: newId(), amount }] });
          setForm({ ...form, details: "", amount: "" });
        }}>
          <h2>Add an expense</h2>
          <div className="line"><Field label="Date"><input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field><Field label="Amount (₹)"><input type="number" required min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field></div>
          <Field label="Category"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>{categories.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="What was it for?"><input value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} /></Field>
          <label className="tick"><input type="checkbox" checked={form.receipt} onChange={(e) => setForm({ ...form, receipt: e.target.checked })} />I have the receipt</label>
          <button type="submit" className="main">Add expense</button>
        </form>
        <h2>Your company's rules</h2>
        <Field label="Your name"><input value={state.name} onChange={(e) => setState({ ...state, name: e.target.value })} /></Field>
        <Field label="Receipt needed above (₹)"><Num value={state.receiptOver / 100} set={(n) => setState({ ...state, receiptOver: Math.round(n * 100) })} /></Field>
        <div className="line">{(["Meals", "Hotel", "Travel"] as const).map((c) => <Field key={c} label={`${c}, daily limit`} note={state.limits[c] ? undefined : "No limit"}><Num value={(state.limits[c] ?? 0) / 100} set={(n) => setState({ ...state, limits: { ...state.limits, [c]: Math.round(n * 100) } })} /></Field>)}</div>
      </div>
    </div>
  );
}

const start = today();
const flowsExample: Flow[] = [
  { id: "f1", name: "Kaveri Traders pays", amount: 180_000_00, out: false, every: "once", start: addDays(start, 18) },
  { id: "f2", name: "Shop sales", amount: 42_000_00, out: false, every: "week", start: addDays(start, 5) },
  { id: "f3", name: "Salaries", amount: 165_000_00, out: true, every: "month", start: addDays(start, 7) },
  { id: "f4", name: "Rent", amount: 48_000_00, out: true, every: "month", start: addDays(start, 11) },
];
const often: Record<Every, string> = { once: "Once", week: "Every week", fortnight: "Every 2 weeks", month: "Every month" };

export function Cash() {
  const [state, setState] = useSaved<{ opening: number; from: string; flows: Flow[] }>("cash", { opening: 150_000_00, from: start, flows: flowsExample });
  const [late, setLate] = useState(0);
  const { opening, flows, from } = state;
  const weeks = useMemo(() => forecast(opening, flows, from, 13, late), [opening, flows, from, late]);
  const low = weeks.reduce((a, b) => (b.end < a.end ? b : a));
  const short = weeks.find((week) => week.end < 0);
  const wait = canWait(opening, flows, from);
  const set = (id: string, part: Partial<Flow>) => setState({ ...state, flows: flows.map((flow) => (flow.id === id ? { ...flow, ...part } : flow)) });
  const top = Math.max(opening, ...weeks.map((w) => w.end), 1);
  const bottom = Math.min(0, ...weeks.map((w) => w.end));
  const y = (value: number) => 10 + ((top - value) / (top - bottom)) * 170;
  return (
    <>
      <h2 className="answer">{short ? `You run short in the week of ${sayDay(short.start)}.` : `You stay above zero. The lowest point is ${rupees(low.end)}.`}</h2>
      <p>{short ? `The gap reaches ${rupees(-low.end)}.` : ""} {wait === null ? "This happens even if everyone pays on time." : wait >= 13 ? "Late payments wouldn't change that." : wait === 0 ? "You need every payment on time." : `Payments can run ${wait} ${wait === 1 ? "week" : "weeks"} late before you run short.`}</p>
      <svg className="chart" viewBox="0 0 660 215" role="img" aria-label="Bank balance at the end of each of the next 13 weeks">
        {weeks.map((week, i) => <g key={week.start}><title>{`${sayDate(week.start)}: ${rupees(week.end)}`}</title><rect className={week.end < 0 ? "bad" : "good"} x={6 + i * 50} width="44" y={Math.min(y(0), y(week.end))} height={Math.max(1.5, Math.abs(y(week.end) - y(0)))} rx="2" /><text x={28 + i * 50} y="208" textAnchor="middle">{sayDay(week.start)}</text></g>)}
        <line x1="0" x2="660" y1={y(0)} y2={y(0)} />
      </svg>
      <Field label={`If people pay you ${late} ${late === 1 ? "week" : "weeks"} late`}><input type="range" min={0} max={8} value={late} onChange={(e) => setLate(Number(e.target.value))} /></Field>
      <div className="line">
        <Field label="In the bank now (₹)"><Num value={opening / 100} min={-1e12} set={(n) => setState({ ...state, opening: Math.round(n * 100) })} /></Field>
        <Field label="Starting"><input type="date" value={from} onChange={(e) => e.target.value && setState({ ...state, from: e.target.value })} /></Field>
      </div>
      {[false, true].map((out) => (
        <section key={String(out)}>
          <h2>{out ? "Going out" : "Coming in"}</h2>
          <ul className="rows">
            {flows.filter((flow) => flow.out === out).map((flow) => (
              <li key={flow.id} className="line">
                <Field label="What"><input value={flow.name} onChange={(e) => set(flow.id, { name: e.target.value })} /></Field>
                <Field label="Amount (₹)"><Num value={flow.amount / 100} set={(n) => set(flow.id, { amount: Math.round(n * 100) })} /></Field>
                <Field label="How often"><select value={flow.every} onChange={(e) => set(flow.id, { every: e.target.value as Every })}>{Object.entries(often).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></Field>
                <Field label="First on"><input type="date" value={flow.start} onChange={(e) => e.target.value && set(flow.id, { start: e.target.value })} /></Field>
                <button type="button" className="quiet" onClick={() => setState({ ...state, flows: flows.filter((other) => other.id !== flow.id) })}>Remove<span className="hidden"> {flow.name}</span></button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setState({ ...state, flows: [...flows, { id: newId(), name: "", amount: 0, out, every: "month", start: from }] })}>Add money {out ? "going out" : "coming in"}</button>
        </section>
      ))}
      <Start empty={!flows.length} clear={() => setState({ opening: 0, from: today(), flows: [] })} example={() => setState({ opening: 150_000_00, from: start, flows: flowsExample })} />
    </>
  );
}

const say = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export function Pay() {
  const [s, setS] = useSaved<Salary>("pay", { ctc: 1_200_000, basicShare: 50, variable: 0, fullPf: false, gratuityInCtc: true, professionalTax: 0, exemptions: 0, savings: 0 });
  const t = takeHome(s);
  const better = t.old.tax < t.now.tax ? "old" : "new";
  const pick = better === "old" ? t.old : t.now;
  const set = (part: Partial<Salary>) => setS({ ...s, ...part });
  const line = (name: string, value: number, minus = true) => value > 0 && <li><span>{name}</span><b>{minus ? "−" : ""}{say(value)}</b></li>;
  const column = (title: string, regime: typeof t.now) => (
    <div>
      <h3>{title}</h3>
      <ul className="ledger">
        <li><span>Taxable income</span><b>{say(regime.taxable)}</b></li>
        <li><span>Tax for the year</span><b>{say(regime.tax)}</b></li>
        <li><span>In hand each month</span><b>{say(regime.monthly)}</b></li>
      </ul>
    </div>
  );
  return (
    <div className="two">
      <div>
        <h2 className="answer">{say(pick.monthly)} a month in hand</h2>
        <p>{t.old.tax === t.now.tax ? "Both tax regimes cost you the same." : `The ${better} regime saves you ${say(Math.abs(t.old.tax - t.now.tax))} a year.`}</p>
        <div className="two even">{column("New regime", t.now)}{column("Old regime", t.old)}</div>
        <h2>Where the rest goes</h2>
        <ul className="ledger">
          <li><span>What the offer says</span><b>{say(s.ctc)}</b></li>
          {line("Employer's PF, paid into your PF account", t.employerPf)}
          {line("Gratuity, usually paid only when you leave after long service", t.gratuity)}
          {line("Variable pay, if targets are met", s.variable)}
          {line("Your own PF", t.ownPf)}
          {line("Professional tax", s.professionalTax)}
          {pick.tax > 0 && line("Income tax on your monthly pay", t.gross - t.ownPf - s.professionalTax - pick.monthly * 12)}
          <li><span>In hand over the year</span><b>{say(pick.monthly * 12)}</b></li>
        </ul>
        <p><small>For salaried people under 60, April 2026 to March 2027. Taxable income above ₹50 lakh also carries a surcharge, which isn't included. An estimate, not tax advice.</small></p>
      </div>
      <div>
        <Field label="Yearly CTC (₹)" note={`Up to ${say(maxCtc)}`}><Num value={s.ctc} max={maxCtc} set={(ctc) => set({ ctc, variable: Math.min(s.variable, ctc) })} /></Field>
        <Field label="Variable pay in that (₹)"><Num value={s.variable} max={s.ctc} set={(variable) => set({ variable })} /></Field>
        <Field label="Basic pay, as % of fixed pay" note="The labour codes expect at least 50%."><Num value={s.basicShare} min={10} max={100} set={(basicShare) => set({ basicShare })} /></Field>
        <label className="tick"><input type="checkbox" checked={s.fullPf} onChange={(e) => set({ fullPf: e.target.checked })} />PF is taken on full basic pay, not just the first ₹15,000 a month</label>
        <label className="tick"><input type="checkbox" checked={s.gratuityInCtc} onChange={(e) => set({ gratuityInCtc: e.target.checked })} />Gratuity is counted in the CTC</label>
        <Field label="Professional tax for the year (₹)" note="Some states charge it. Many don't."><Num value={s.professionalTax} max={2500} set={(professionalTax) => set({ professionalTax })} /></Field>
        <h2>Only for the old regime</h2>
        <Field label="PPF, life insurance and similar (₹)" note="Your PF is already counted, up to ₹1.5 lakh together."><Num value={s.savings} max={150_000} set={(savings) => set({ savings })} /></Field>
        <Field label="HRA, home loan interest, health insurance (₹)"><Num value={s.exemptions} max={2_000_000} set={(exemptions) => set({ exemptions })} /></Field>
        <Copy text={`CTC ${say(s.ctc)}: about ${say(pick.monthly)} a month in hand under the ${better} regime (tax ${say(pick.tax)} a year).`}>Copy a summary</Copy>
      </div>
    </div>
  );
}
