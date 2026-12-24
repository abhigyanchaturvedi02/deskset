import { useMemo, useState } from "react";
import { flips, mark, rank, type Choice } from "../logic/decide";
import { planLeave } from "../logic/leave";
import { best, clock, slots, type Person } from "../logic/overlap";
import { loops, schedule, workday, type Task } from "../logic/plan";
import { addDays, parseDate, sayDate, today } from "../logic/table";
import { Area, Copy, Field, newId, Num, Start, useSaved } from "../ui";

const here = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
const zones = Intl.supportedValuesOf("timeZone");
const zoneName = (zone: string) => zone.split("/").at(-1)!.replaceAll("_", " ").replace("Calcutta", "Kolkata");
const team: Person[] = [
  { id: "p1", name: "Me", zone: here, start: 540, end: 1080 },
  { id: "p2", name: "Tom", zone: "Europe/London", start: 540, end: 1050 },
  { id: "p3", name: "Priya", zone: "America/New_York", start: 510, end: 1020 },
];
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const fromTime = (text: string) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));

export function Overlap() {
  const [people, setPeople] = useSaved<Person[]>("overlap", team);
  const [date, setDate] = useState(() => { const d = workday(today(), 1); return d; });
  const [length, setLength] = useState(30);
  const [picked, setPicked] = useState<number | null>(null);
  const all = useMemo(() => slots(people, date, length), [people, date, length]);
  const top = useMemo(() => best(all), [all]);
  const chosen = all.find((slot) => slot.at === picked) ?? top[0];
  const set = (id: string, part: Partial<Person>) => setPeople(people.map((p) => (p.id === id ? { ...p, ...part } : p)));
  const say = (slot: NonNullable<typeof chosen>, i: number) => { const l = slot.locals[i]!; return `${clock(l.minute)}${l.day > 0 ? " next day" : l.day < 0 ? " the day before" : ""}`; };
  const works = (p: Person, minute: number) => minute >= p.start && minute + length <= p.end;
  return (
    <>
      {chosen && (
        <>
          <h2 className="answer">{chosen.strain === 0 ? `${say(chosen, 0)} suits everyone.` : `No time suits everyone. ${say(chosen, 0)} is ${chosen === top[0] ? "the kindest" : "your pick"}.`}</h2>
          <ul className="ledger">{people.map((p, i) => <li key={p.id} className={works(p, chosen.locals[i]!.minute) ? undefined : "odd"}><span>{p.name || zoneName(p.zone)}, {zoneName(p.zone)}</span><b>{say(chosen, i)}</b></li>)}</ul>
          <p className="line">
            <Copy main text={`${sayDate(date, "long")}\n${people.map((p, i) => `${p.name || zoneName(p.zone)}: ${say(chosen, i)} (${zoneName(p.zone)})`).join("\n")}`}>Copy these times</Copy>
            {top.filter((slot) => slot !== chosen).map((slot) => <button type="button" key={slot.at} onClick={() => setPicked(slot.at)}>Try {say(slot, 0)}</button>)}
          </p>
          <div className="scroll"><div className="hours" role="group" aria-label={`Start times on ${sayDate(date, "long")}, in ${zoneName(people[0]!.zone)} time`}>
            {all.map((slot) => {
              const free = people.filter((p, i) => works(p, slot.locals[i]!.minute)).length;
              return <button type="button" key={slot.at} aria-pressed={slot === chosen} aria-label={`${say(slot, 0)}, ${free} of ${people.length} at work`} onClick={() => setPicked(slot.at)}><span style={{ height: `${(free / people.length) * 100}%` }} />{slot.locals[0]!.minute % 180 === 0 && <small>{clock(slot.locals[0]!.minute)}</small>}</button>;
            })}
          </div></div>
        </>
      )}
      <div className="line"><Field label="Day"><input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field><Field label="Length"><select value={length} onChange={(e) => setLength(Number(e.target.value))}>{[15, 30, 45, 60, 90, 120].map((n) => <option key={n} value={n}>{n} minutes</option>)}</select></Field></div>
      <h2>Who's coming</h2>
      <datalist id="zones">{zones.map((zone) => <option key={zone} value={zone} />)}</datalist>
      <ul className="rows">
        {people.map((p) => (
          <li key={p.id} className="line">
            <Field label="Name"><input value={p.name} onChange={(e) => set(p.id, { name: e.target.value })} /></Field>
            <Field label="Time zone"><Zone value={p.zone} set={(zone) => set(p.id, { zone })} /></Field>
            <Field label="Starts work"><input type="time" value={toTime(p.start)} onChange={(e) => e.target.value && set(p.id, { start: fromTime(e.target.value) })} /></Field>
            <Field label="Finishes"><input type="time" value={toTime(p.end)} onChange={(e) => e.target.value && set(p.id, { end: fromTime(e.target.value) })} /></Field>
            {people.length > 1 && <button type="button" className="quiet" onClick={() => setPeople(people.filter((o) => o.id !== p.id))}>Remove<span className="hidden"> {p.name}</span></button>}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setPeople([...people, { id: newId(), name: "", zone: here, start: 540, end: 1080 }])}>Add a person</button>
    </>
  );
}
function Zone({ value, set }: { value: string; set: (zone: string) => void }) {
  const [text, setText] = useState(value);
  const ok = (zone: string) => { try { new Intl.DateTimeFormat("en", { timeZone: zone }); return zone.includes("/") || zone === "UTC"; } catch { return false; } };
  return <input list="zones" value={text} aria-invalid={!ok(text) || undefined} placeholder="Type a city" onChange={(e) => { setText(e.target.value); const match = ok(e.target.value) ? e.target.value : zones.find((z) => zoneName(z).toLowerCase() === e.target.value.toLowerCase()); if (match) set(match); }} onBlur={() => setText(value)} />;
}

const nextYear = Number(today().slice(0, 4)) + (today().slice(5, 7) >= "10" ? 1 : 0);
const national = (year: number) => `26 Jan ${year} Republic Day\n15 Aug ${year} Independence Day\n2 Oct ${year} Gandhi Jayanti\n25 Dec ${year} Christmas`;

export function Leave() {
  const [s, setS] = useSaved("leave", { year: nextYear, budget: 10, weekend: "both", list: national(nextYear), longest: 10 });
  const lines = s.list.split("\n").map((line) => line.trim()).filter(Boolean);
  const read = lines.map((line) => {
    const found = /^(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?[\s-]+[a-z]+,?(?:[\s-]+\d{4})?)\s*(.*)$/i.exec(line);
    const date = found && (parseDate(found[1]!) ?? parseDate(`${found[1]} ${s.year}`));
    return { line, date: date ?? null, name: found?.[2]?.replace(/^[,:-]\s*/, "") ?? "" };
  });
  const bad = read.filter((r) => !r.date);
  const holidays = new Map(read.flatMap((r) => (r.date ? [[r.date, r.name] as const] : [])));
  const from = `${s.year}-01-01` > today() ? `${s.year}-01-01` : today();
  const weekend = s.weekend === "both" ? [0, 6] : s.weekend === "sunday" ? [0] : [5, 6];
  const plan = from <= `${s.year}-12-31` ? planLeave(from, `${s.year}-12-31`, s.budget, new Set(holidays.keys()), weekend, s.longest) : [];
  const used = plan.flatMap((b) => b.leave).length;
  const total = plan.reduce((sum, b) => sum + b.days, 0);
  const set = (part: Partial<typeof s>) => setS({ ...s, ...part });
  const short = (date: string) => sayDate(date).replace(",", "");
  return (
    <div className="two">
      <div>
        <h2 className="answer">{used} {used === 1 ? "day" : "days"} of leave gets you {total} days off.</h2>
        <p>In {plan.length} {plan.length === 1 ? "break" : "breaks"} of four days or more, weekends and holidays included.</p>
        <ul className="cards">
          {plan.map((b) => {
            const names = [...holidays].filter(([date]) => date >= b.start && date <= b.end).map(([, name]) => name).filter(Boolean);
            return (
              <li key={b.start}>
                <strong>{short(b.start)} to {short(b.end)}</strong>
                <p>{b.days} days off for {b.leave.length} of leave{names.length > 0 && `, around ${names.join(" and ")}`}.</p>
                {b.leave.length > 0 && <small>Ask for {b.leave.map(short).join(", ")}</small>}
              </li>
            );
          })}
        </ul>
        <Copy main text={plan.map((b) => `${short(b.start)} to ${short(b.end)}: ${b.days} days off${b.leave.length ? `, leave on ${b.leave.map(short).join(", ")}` : ", no leave needed"}`).join("\n")}>Copy the plan</Copy>
      </div>
      <div>
        <Field label="Leave days you can use"><Num value={s.budget} max={40} step={1} set={(n) => set({ budget: Math.round(n) })} /></Field>
        <Field label="Longest break (days)"><Num value={s.longest} min={4} max={30} step={1} set={(n) => set({ longest: Math.round(n) })} /></Field>
        <Field label="Your weekend"><select value={s.weekend} onChange={(e) => set({ weekend: e.target.value })}><option value="both">Saturday and Sunday</option><option value="sunday">Sunday only</option><option value="gulf">Friday and Saturday</option></select></Field>
        <Field label="Year"><select value={s.year} onChange={(e) => { const year = Number(e.target.value); set({ year, list: s.list === national(s.year) ? national(year) : s.list }); }}>{[0, 1, 2].map((n) => Number(today().slice(0, 4)) + n).map((y) => <option key={y}>{y}</option>)}</select></Field>
        <Area label="Your company's holidays" rows={9} value={s.list} set={(list) => set({ list })} note="One on each line, date first. These four fall on the same date every year, so add Holi, Diwali, Eid and the rest from your company's list." />
        {bad.length > 0 && <p className="flag">Couldn't read a date in “{bad[0]!.line}”.</p>}
      </div>
    </div>
  );
}

const choiceExample: Choice = {
  options: [{ id: "o1", name: "Stay where I am" }, { id: "o2", name: "Bigger company" }, { id: "o3", name: "Start-up" }],
  criteria: [{ id: "c1", name: "Pay", weight: 6 }, { id: "c2", name: "What I'd learn", weight: 7 }, { id: "c3", name: "Hours", weight: 5 }, { id: "c4", name: "Security", weight: 4 }],
  marks: { "o1|c1": 5, "o1|c2": 4, "o1|c3": 8, "o1|c4": 8, "o2|c1": 8, "o2|c2": 6, "o2|c3": 5, "o2|c4": 8, "o3|c1": 6, "o3|c2": 9, "o3|c3": 3, "o3|c4": 3 },
};
export function Decide() {
  const [choice, setChoice] = useSaved<Choice>("decide", choiceExample);
  const order = rank(choice);
  const changes = flips(choice);
  const [first, second] = order;
  const close = first && second && first.score - second.score < 0.3;
  const name = (text: string) => text || "Unnamed";
  return (
    <>
      {first && second && (
        <>
          <h2 className="answer">{name(first.name)} comes out ahead{close ? ", but only just." : "."}</h2>
          <ul className="bars">{order.map((o) => <li key={o.id}><span>{name(o.name)}</span><i style={{ width: `${o.score * 10}%` }} /><b>{o.score.toFixed(1)}</b></li>)}</ul>
          <h2>What would change the answer</h2>
          {changes.length ? <ul className="dots">{changes.slice(0, 4).map((f) => <li key={f.criterion}>If {name(f.criterion)} mattered {f.to} instead of {f.from}, <strong>{name(f.winner)}</strong> would win.</li>)}</ul> : <p>Nothing. No single change of importance alters the winner.</p>}
        </>
      )}
      <h2>Your scores</h2>
      <p>Say how much each thing matters, then mark every option out of 10.</p>
      <div className="scroll"><table className="grid">
        <thead><tr><th>What matters</th><th>How much</th>{choice.options.map((o) => <th key={o.id}><input aria-label="Option name" value={o.name} onChange={(e) => setChoice({ ...choice, options: choice.options.map((x) => (x.id === o.id ? { ...x, name: e.target.value } : x)) })} />{choice.options.length > 2 && <button type="button" className="quiet" onClick={() => setChoice({ ...choice, options: choice.options.filter((x) => x.id !== o.id) })}>Remove<span className="hidden"> {o.name}</span></button>}</th>)}<th><span className="hidden">Remove</span></th></tr></thead>
        <tbody>{choice.criteria.map((c) => (
          <tr key={c.id}>
            <td><input aria-label="What matters" value={c.name} onChange={(e) => setChoice({ ...choice, criteria: choice.criteria.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)) })} /></td>
            <td><Num label={`How much ${c.name} matters`} value={c.weight} max={10} step={1} set={(n) => setChoice({ ...choice, criteria: choice.criteria.map((x) => (x.id === c.id ? { ...x, weight: Math.round(n) } : x)) })} /></td>
            {choice.options.map((o) => <td key={o.id}><Num label={`${o.name} on ${c.name}`} value={mark(choice, o.id, c.id)} max={10} set={(n) => setChoice({ ...choice, marks: { ...choice.marks, [`${o.id}|${c.id}`]: n } })} /></td>)}
            <td>{choice.criteria.length > 1 && <button type="button" className="quiet" onClick={() => setChoice({ ...choice, criteria: choice.criteria.filter((x) => x.id !== c.id) })}>Remove<span className="hidden"> {c.name}</span></button>}</td>
          </tr>
        ))}</tbody>
      </table></div>
      <p className="line">
        <button type="button" onClick={() => setChoice({ ...choice, criteria: [...choice.criteria, { id: newId(), name: "", weight: 5 }] })}>Add something that matters</button>
        <button type="button" disabled={choice.options.length >= 6} onClick={() => setChoice({ ...choice, options: [...choice.options, { id: newId(), name: "" }] })}>Add an option</button>
        <button type="button" className="quiet" onClick={() => setChoice({ options: [{ id: newId(), name: "Option 1" }, { id: newId(), name: "Option 2" }], criteria: [{ id: newId(), name: "Cost", weight: 5 }], marks: {} })}>Clear and start my own</button>
      </p>
    </>
  );
}

const jobs: Task[] = [
  { id: "t1", name: "Agree the budget", days: 3, after: [] },
  { id: "t2", name: "Design the stand", days: 6, after: ["t1"] },
  { id: "t3", name: "Book the venue", days: 2, after: ["t1"] },
  { id: "t4", name: "Print the banners", days: 5, after: ["t2"] },
  { id: "t5", name: "Invite guests", days: 4, after: ["t3"] },
  { id: "t6", name: "Set up on site", days: 1, after: ["t4", "t5"] },
];
export function Plan() {
  const [s, setS] = useSaved("plan", { start: today(), tasks: jobs });
  const plan = schedule(s.tasks);
  const set = (id: string, part: Partial<Task>) => setS({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...part } : t)) });
  const name = (id: string) => s.tasks.find((t) => t.id === id)?.name || "Unnamed task";
  const finish = plan && plan.length ? workday(s.start, plan.length - 1) : s.start;
  const critical = plan?.tasks.filter((t) => t.slack === 0 && t.days > 0) ?? [];
  const firstDay = (t: { start: number }) => workday(s.start, t.start);
  return (
    <>
      {plan && plan.tasks.length > 0 && (
        <>
          <h2 className="answer">You finish on {sayDate(finish, "long")}.</h2>
          <p>{critical.length} of {plan.tasks.length} tasks can't slip at all. If one runs late, so does everything.</p>
          <ul className="gantt">
            {[...plan.tasks].sort((a, b) => a.start - b.start || a.end - b.end).map((t) => (
              <li key={t.id} className={t.slack === 0 ? "critical" : undefined}>
                <span>{t.name || "Unnamed task"}<small>{sayDate(firstDay(t))}{t.slack > 0 ? `, can slip ${t.slack} ${t.slack === 1 ? "day" : "days"}` : ", can't slip"}</small></span>
                <div><i style={{ left: `${(t.start / plan.length) * 100}%`, width: `${(t.days / plan.length) * 100}%` }} />{t.slack > 0 && <em style={{ left: `${(t.end / plan.length) * 100}%`, width: `${(t.slack / plan.length) * 100}%` }} />}</div>
              </li>
            ))}
          </ul>
          <Copy main text={[`Finish: ${sayDate(finish, "long")}`, ...[...plan.tasks].sort((a, b) => a.start - b.start).map((t) => `${sayDate(firstDay(t))}: ${t.name} (${t.days} ${t.days === 1 ? "day" : "days"}${t.slack ? "" : ", can't slip"})`)].join("\n")}>Copy the schedule</Copy>
        </>
      )}
      <h2>Tasks</h2>
      <Field label="Start on" note="Weekends are skipped."><input type="date" value={s.start} onChange={(e) => e.target.value && setS({ ...s, start: e.target.value })} /></Field>
      <ul className="rows">
        {s.tasks.map((t) => (
          <li key={t.id}>
            <div className="line">
              <Field label="Task"><input value={t.name} onChange={(e) => set(t.id, { name: e.target.value })} /></Field>
              <Field label="Working days"><Num value={t.days} max={400} step={1} set={(n) => set(t.id, { days: Math.round(n) })} /></Field>
              <Field label="Must wait for">
                <select value="" onChange={(e) => e.target.value && set(t.id, { after: [...t.after, e.target.value] })}>
                  <option value="">Add a task</option>
                  {s.tasks.filter((o) => o.id !== t.id && !t.after.includes(o.id) && !loops(s.tasks, t.id, o.id)).map((o) => <option key={o.id} value={o.id}>{name(o.id)}</option>)}
                </select>
              </Field>
              <button type="button" className="quiet" onClick={() => setS({ ...s, tasks: s.tasks.filter((o) => o.id !== t.id).map((o) => ({ ...o, after: o.after.filter((id) => id !== t.id) })) })}>Remove<span className="hidden"> {t.name}</span></button>
            </div>
            {t.after.length > 0 && <p className="line">Waits for {t.after.map((id) => <button type="button" key={id} className="link" aria-label={`Stop waiting for ${name(id)}`} onClick={() => set(t.id, { after: t.after.filter((o) => o !== id) })}>{name(id)} ×</button>)}</p>}
          </li>
        ))}
      </ul>
      <p className="line"><button type="button" onClick={() => setS({ ...s, tasks: [...s.tasks, { id: newId(), name: "", days: 1, after: s.tasks.length ? [s.tasks.at(-1)!.id] : [] }] })}>Add a task</button>
      <Start empty={!s.tasks.length} clear={() => setS({ start: addDays(today(), 0), tasks: [] })} example={() => setS({ ...s, tasks: jobs })} /></p>
    </>
  );
}
