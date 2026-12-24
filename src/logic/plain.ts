export interface Issue {
  start: number;
  end: number;
  kind: "Long sentence" | "Wordy" | "Passive" | "Stock phrase";
  advice: string;
  /** What to put instead. An empty string means delete it. */
  swap?: string;
}

const swaps: Record<string, string> = {
  "in order to": "to", "due to the fact that": "because", "in the event that": "if", "at this point in time": "now", "at the present time": "now", "with regard to": "about", "with respect to": "about", "in relation to": "about",
  "prior to": "before", "subsequent to": "after", "a number of": "several", "a large number of": "many", "the majority of": "most", "in the near future": "soon", "on a daily basis": "daily", "on a weekly basis": "weekly", "for the purpose of": "for",
  "in spite of the fact that": "although", "is able to": "can", "are able to": "can", "has the ability to": "can", "make a decision": "decide", "give consideration to": "consider", "take into consideration": "consider",
  utilise: "use", utilize: "use", utilised: "used", utilized: "used", utilising: "using", utilizing: "using", commence: "start", commenced: "started", terminate: "end", facilitate: "help", leverage: "use", leveraging: "using", endeavour: "try", ascertain: "find out", expedite: "speed up", prepone: "bring forward",
  approximately: "about", additional: "more", sufficient: "enough", regarding: "about", numerous: "many", assistance: "help", "do the needful": "do what's needed", "revert back": "reply", "circle back": "come back",
};
const stock: Record<string, string> = {
  "please find attached": "Say what it is: “The Q3 report is attached.”", "please find enclosed": "Say what it is: “The signed form is enclosed.”", "i hope this email finds you well": "Start with why you're writing.", "i hope this mail finds you well": "Start with why you're writing.", "as per my last email": "Repeat the point. This reads as annoyed.", "per my last email": "Repeat the point. This reads as annoyed.", "kindly do": "“Please” is warmer.",
  "going forward": "Usually safe to delete.", "at the end of the day": "Usually safe to delete.", "it is important to note that": "Delete it and just say the thing.", "please note that": "Delete it and just say the thing.", "needless to say": "Then leave it out.", "touch base": "Say talk, meet or call.", "low-hanging fruit": "Name the easy tasks.", "move the needle": "Say what will change.", "deep dive": "Say close look.",
};
const irregular = "done made sent given taken seen known written shown held found paid kept left lost met put read built brought bought chosen drawn driven grown hidden led sold set told thought understood won broken begun spent".split(" ");
const passive = new RegExp(`\\b(?:is|are|was|were|be|been|being)\\s+(?:\\w+ly\\s+)?(?:\\w{3,}ed|${irregular.join("|")})\\b`, "gi");
const notPassive = /\b(?:interested|excited|pleased|delighted|need|agreed|tired|worried|concerned|related|based|supposed|used)$/i;
const words = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
const escape = (text: string) => text.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
const pattern = (table: Record<string, string>) => new RegExp(`\\b(?:${Object.keys(table).sort((a, b) => b.length - a.length).map(escape).join("|")})\\b`, "gi");
const swapPattern = pattern(swaps);
const stockPattern = pattern(stock);

export function sentences(text: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  for (const found of text.matchAll(/[^.!?\n]+(?:[.!?](?=\S)[^.!?\n]*)*[.!?]*/g)) {
    const lead = found[0].length - found[0].trimStart().length;
    if (found[0].trim()) out.push({ start: found.index + lead, end: found.index + found[0].trimEnd().length });
  }
  return out;
}

export function review(text: string): Issue[] {
  const issues: Issue[] = [];
  for (const { start, end } of sentences(text)) {
    const count = words(text.slice(start, end)).length;
    if (count > 25) issues.push({ start, end, kind: "Long sentence", advice: `${count} words. Split it where a new idea starts.` });
  }
  for (const found of text.matchAll(swapPattern)) {
    const swap = swaps[found[0].toLowerCase()]!;
    const first = found[0][0]!;
    issues.push({ start: found.index, end: found.index + found[0].length, kind: "Wordy", advice: `Try “${swap}”.`, swap: first === first.toUpperCase() ? swap[0]!.toUpperCase() + swap.slice(1) : swap });
  }
  for (const found of text.matchAll(stockPattern)) issues.push({ start: found.index, end: found.index + found[0].length, kind: "Stock phrase", advice: stock[found[0].toLowerCase()]! });
  for (const found of text.matchAll(passive)) if (!notPassive.test(found[0])) issues.push({ start: found.index, end: found.index + found[0].length, kind: "Passive", advice: "Who did it? Naming them is usually clearer." });
  return issues.sort((a, b) => a.start - b.start || b.end - a.end);
}

export const applySwap = (text: string, issue: Issue) => text.slice(0, issue.start) + (issue.swap ?? "") + text.slice(issue.end);
/** Makes every swap at once, last first so earlier positions stay right. */
export const applyAll = (text: string) => review(text).filter((issue) => issue.swap !== undefined).reverse().reduce(applySwap, text);

export function measure(text: string) {
  const all = sentences(text);
  const count = words(text).length;
  return { words: count, sentences: all.length, average: all.length ? Math.round(count / all.length) : 0, seconds: Math.round((count / 230) * 60) };
}
