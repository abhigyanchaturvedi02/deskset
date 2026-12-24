export const groups = ["Money", "Writing", "Planning", "Files"] as const;
export interface Tool {
  slug: string;
  title: string;
  line: string;
  group: (typeof groups)[number];
}
export const tools: Tool[] = [
  { slug: "reconcile", group: "Money", title: "Match two lists", line: "Compare a bank statement with your ledger and see only what doesn't match." },
  { slug: "claims", group: "Money", title: "Make an expense claim", line: "Add up what you spent, and catch what finance would send back." },
  { slug: "cash", group: "Money", title: "See if cash will run out", line: "Your bank balance for the next 13 weeks, and what happens if clients pay late." },
  { slug: "pay", group: "Money", title: "Work out take-home pay", line: "Turn an Indian CTC offer into the amount that reaches your account." },
  { slug: "minutes", group: "Writing", title: "Turn meeting notes into actions", line: "Pull out who does what by when, ready to send." },
  { slug: "redline", group: "Writing", title: "Compare two versions", line: "See every edit in a contract, with changed figures and duties first." },
  { slug: "plain", group: "Writing", title: "Make writing plainer", line: "Find long sentences and office jargon, and swap them in one go." },
  { slug: "mask", group: "Writing", title: "Hide personal details", line: "Mask names, PANs and phone numbers before you paste text into an AI, then put them back." },
  { slug: "worklog", group: "Writing", title: "Write up my week", line: "Jot down what you did. Get a weekly report, and a year of wins for your appraisal." },
  { slug: "overlap", group: "Planning", title: "Find a meeting time", line: "The kindest time across time zones, with everyone's local hour." },
  { slug: "leave", group: "Planning", title: "Make leave go further", line: "Place your leave days around holidays for the longest breaks." },
  { slug: "decide", group: "Planning", title: "Choose between options", line: "Score the options, and see what would change the answer." },
  { slug: "plan", group: "Planning", title: "Plan a project", line: "A finish date, and the tasks that can't slip." },
  { slug: "pdf", group: "Files", title: "Merge or split PDFs", line: "Join files, pick pages and turn them, without uploading anything." },
  { slug: "tidy", group: "Files", title: "Clean up a spreadsheet", line: "Fix dates, amounts and spaces, and drop repeated rows." },
];
