import { useMemo, useState } from "react";
import { find, mask, unmask } from "../logic/mask";
import { readMinutes, type Action } from "../logic/minutes";
import { applyAll, applySwap, measure, review } from "../logic/plain";
import { compare, flags } from "../logic/redline";
import { addDays, sayDate, today } from "../logic/table";
import { between, hoursBy, readEntry, report, weekOf, type Entry } from "../logic/worklog";
import { Area, Copy, Field, newId, Start, useSaved } from "../ui";

const notesExample = `Launch meeting, Copper Kettle website
Budget is on track.
- Asha to send the final photos by Monday
- @Rohan renew the domain before 3 Feb
Decided to launch in the second week of January
Action: update the winter menu (Meera)
Vikram will confirm the opening hours by tomorrow
Who answers booking emails at the weekend?`;

export function Minutes() {
  const [text, setText] = useState(notesExample);
  const [date, setDate] = useState(today);
  const [edits, setEdits] = useState<Record<string, Partial<Action>>>({});
  const read = useMemo(() => readMinutes(text, date), [text, date]);
  const actions = read.actions.map((action) => ({ ...action, ...edits[action.task] }));
  const edit = (task: string, part: Partial<Action>) => setEdits({ ...edits, [task]: { ...edits[task], ...part } });
  const list = (title: string, items: string[]) => (items.length ? `${title}\n${items.map((item) => `- ${item}`).join("\n")}\n\n` : "");
  const message = (list("Decisions", read.decisions) + list("Actions", actions.map((a) => `${a.owner || "Nobody yet"}: ${a.task}${a.due ? `, by ${sayDate(a.due)}` : ""}`)) + list("Still open", read.questions)).trim();
  const loose = actions.filter((action) => !action.owner || !action.due).length;
  return (
    <div className="two">
      <div>
        <Field label="Meeting date"><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
        <Area label="Your notes" rows={16} value={text} set={setText} hint={"Asha to send the photos by Friday\nDecided to launch in January"} note="Works best with one point on each line." />
        <Start empty={!text} clear={() => setText("")} example={() => setText(notesExample)} />
      </div>
      <div>
        <h2>{actions.length} {actions.length === 1 ? "action" : "actions"}{loose > 0 && <span className="flag">, {loose} without an owner or a date</span>}</h2>
        <ul className="cards">
          {read.actions.map((original, i) => {
            const action = actions[i]!;
            return (
              <li key={original.task}>
                <p>{action.task}</p>
                <div className="line">
                  <Field label="Owner"><input value={action.owner} onChange={(e) => edit(original.task, { owner: e.target.value })} /></Field>
                  <Field label="Due"><input type="date" value={action.due ?? ""} onChange={(e) => edit(original.task, { due: e.target.value || null })} /></Field>
                </div>
              </li>
            );
          })}
        </ul>
        {read.decisions.length > 0 && <><h2>Decided</h2><ul className="dots">{read.decisions.map((d) => <li key={d}>{d}</li>)}</ul></>}
        {read.questions.length > 0 && <><h2>Still open</h2><ul className="dots">{read.questions.map((q) => <li key={q}>{q}</li>)}</ul></>}
        <p className="line"><Copy main text={message}>Copy the follow-up message</Copy></p>
      </div>
    </div>
  );
}

const oldText = `The Client shall pay each invoice within 30 days of receiving it.
Late payments carry interest at 1.5% a month.
Deposits are refundable if the Supplier cancels.
Either party may end this agreement with 60 days' written notice.`;
const newText = `The Client shall pay each invoice within 15 days of receiving it.
Late payments carry interest at 2.5% a month.
Deposits are not refundable if the Supplier cancels.
Either party may end this agreement with 60 days' written notice, and the Supplier may end it at once if an invoice is late.`;

export function Redline() {
  const [before, setBefore] = useState(oldText);
  const [after, setAfter] = useState(newText);
  const parts = useMemo(() => compare(before, after), [before, after]);
  const found = useMemo(() => flags(parts), [parts]);
  const same = before === after;
  return (
    <>
      <div className="two even">
        <Area label="Before" rows={9} value={before} set={setBefore} hint="Paste the first version" />
        <Area label="After" rows={9} value={after} set={setAfter} hint="Paste the new version" />
      </div>
      <Start empty={!before && !after} clear={() => { setBefore(""); setAfter(""); }} example={() => { setBefore(oldText); setAfter(newText); }} />
      {before && after && (same ? <h2>These two are identical.</h2> : (
        <div className="two">
          <div>
            <h2>What changed</h2>
            <p className="document">{parts.map((part, i) => part.kind === "gone" ? <del key={i}>{part.text}</del> : part.kind === "new" ? <ins key={i}>{part.text}</ins> : <span key={i}>{part.text}</span>)}</p>
          </div>
          <div>
            <h2>{found.length ? "Check these first" : "No figures or duties changed"}</h2>
            <p>{found.length ? "Small edits that change what it means." : "The edits don't touch numbers, negatives, or words like shall and must."}</p>
            <ul className="cards">{found.map((flag, i) => <li key={i}><strong>{flag.kind}</strong><p>{flag.before && <del>{flag.before}</del>} {flag.after && <ins>{flag.after}</ins>}</p></li>)}</ul>
          </div>
        </div>
      ))}
    </>
  );
}

const draft = `I hope this email finds you well. Please note that the venue was booked by the office prior to the budget being confirmed, due to the fact that only a small number of dates were left and we needed to make a decision before the end of the week.

Kindly revert back with approximately how many people will attend, in order to help us utilise the space properly.`;

export function Plain() {
  const [text, setText] = useState(draft);
  const issues = useMemo(() => review(text), [text]);
  const stats = measure(text);
  const swaps = issues.filter((issue) => issue.swap !== undefined);
  const say = (time: number) => (time < 60 ? `${time} seconds` : `${Math.round(time / 60)} ${Math.round(time / 60) === 1 ? "minute" : "minutes"}`);
  return (
    <div className="two">
      <div>
        <Area label="Your writing" rows={14} value={text} set={setText} hint="Paste an email, a report or a page of your site" note={`${stats.words} words, about ${stats.average} to a sentence. Takes ${say(stats.seconds)} to read.`} />
        <p className="line">
          <button type="button" className="main" disabled={!swaps.length} onClick={() => setText(applyAll(text))}>Make {swaps.length === 1 ? "the swap" : `all ${swaps.length} swaps`}</button>
          <Copy text={text} />
          <Start empty={!text} clear={() => setText("")} example={() => setText(draft)} />
        </p>
      </div>
      <div>
        <h2>{issues.length ? `${issues.length} things to look at` : text ? "Nothing to flag. Nice and clear." : "Paste something to begin."}</h2>
        <ul className="cards">
          {issues.map((issue) => (
            <li key={`${issue.start}-${issue.kind}`}>
              <strong>{issue.kind}</strong>
              <p className="clip">“{text.slice(issue.start, issue.end)}”</p>
              <p>{issue.advice}</p>
              {issue.swap !== undefined && <button type="button" onClick={() => setText(applySwap(text, issue))}>Swap it</button>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const secret = `Please update the record for Asha Rao. Her new number is 98100 12345 and her PAN is ABCPE1234F.
Refund ₹4,200 to account no. 001234567890, IFSC HDFC0001234, or to asharao@okbank by UPI.
Asha Rao prefers email.`;

export function Mask() {
  const [text, setText] = useState(secret);
  const [names, setNames] = useState("Asha Rao");
  const [reply, setReply] = useState("");
  const found = useMemo(() => find(text, names.split(",")), [text, names]);
  const masked = useMemo(() => mask(text, found), [text, found]);
  return (
    <>
      <div className="two even">
        <div>
          <Area label="Original" rows={9} value={text} set={setText} hint="Paste the text you want to share" />
          <Field label="Names to hide" note="Separate them with commas. Names can't be spotted automatically."><input value={names} onChange={(e) => setNames(e.target.value)} /></Field>
          <Start empty={!text} clear={() => { setText(""); setNames(""); setReply(""); }} example={() => { setText(secret); setNames("Asha Rao"); }} />
        </div>
        <div>
          <Area label="Safe to share" rows={9} value={masked.text} />
          <p className="line"><Copy main text={masked.text}>Copy the safe version</Copy></p>
          <p>{found.length ? `Hid ${found.length} details. Read it through before you send it, because no tool catches everything.` : "Nothing was hidden."}</p>
        </div>
      </div>
      <h2>Put the details back</h2>
      <p>Paste the answer you got, and the labels turn back into the real details. Keep this tab open until you're done.</p>
      <div className="two even">
        <Area label="The answer" rows={5} value={reply} set={setReply} hint={`Dear ${masked.key[0]?.[0] ?? "[NAME 1]"}, …`} />
        <div>
          <Area label="With details" rows={5} value={unmask(reply, masked.key)} />
          <Copy text={unmask(reply, masked.key)} />
        </div>
      </div>
    </>
  );
}

const week = weekOf(today());
const logExample: Entry[] = ([[0, "Website: launched the booking form 3h #win"], [0, "Website: fixed the phone menu 1.5h"], [1, "Hiring: read 14 applications 2h"], [2, "Waiting for the bank to approve the new account #blocked"]] as const).map(([day, line], i) => ({ id: `example-${i}`, date: addDays(week, day), ...readEntry(line)! }));

export function Worklog() {
  const [log, setLog] = useSaved<Entry[]>("worklog", logExample);
  const [line, setLine] = useState("");
  const [date, setDate] = useState(today);
  const [from, setFrom] = useState(week);
  const [to, setTo] = useState(addDays(week, 6));
  const text = report(log, from, to);
  const shown = between(log, from, to).reverse();
  const range = (start: string, end: string) => { setFrom(start); setTo(end); };
  const year = Number(today().slice(0, 4)) - (today().slice(5, 7) < "04" ? 1 : 0);
  return (
    <div className="two">
      <div>
        <form className="line grow" onSubmit={(e) => {
          e.preventDefault();
          const entry = readEntry(line);
          if (!entry) return;
          setLog([...log, { id: newId(), date, ...entry }]);
          setLine("");
          if (date < from || date > to) range(weekOf(date), addDays(weekOf(date), 6));
        }}>
          <Field label="What did you do?" note="Add 2h for time, #win for something to remember, or #blocked."><input value={line} placeholder="Website: launched the booking form 3h #win" onChange={(e) => setLine(e.target.value)} /></Field>
          <Field label="Day"><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
          <button type="submit" className="main">Add</button>
        </form>
        <ul className="cards">
          {shown.map((entry) => (
            <li key={entry.id}>
              <p>{entry.text}</p>
              <p className="line spread"><small>{[sayDate(entry.date), entry.project !== "General" && entry.project, entry.hours > 0 && `${entry.hours}h`, entry.win && "Win", entry.blocked && "Blocked"].filter(Boolean).join(", ")}</small><button type="button" className="quiet" onClick={() => setLog(log.filter((other) => other.id !== entry.id))}>Remove</button></p>
            </li>
          ))}
        </ul>
        <Start empty={!log.length} clear={() => setLog([])} example={() => setLog(logExample)} />
      </div>
      <div>
        <h2>Your report</h2>
        <p className="line">
          <button type="button" onClick={() => range(week, addDays(week, 6))}>This week</button>
          <button type="button" onClick={() => range(addDays(week, -7), addDays(week, -1))}>Last week</button>
          <button type="button" onClick={() => range(`${year}-04-01`, `${year + 1}-03-31`)}>This financial year</button>
        </p>
        <div className="line"><Field label="From"><input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field><Field label="To"><input type="date" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field></div>
        <p className="document">{text || "Nothing logged for these dates yet."}</p>
        <Copy main text={text}>Copy the report</Copy>
        {hoursBy(shown).length === 0 && text && <p><small>Add times like 2h to see where your week went.</small></p>}
      </div>
    </div>
  );
}
