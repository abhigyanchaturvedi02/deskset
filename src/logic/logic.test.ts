import { describe, expect, test } from "vitest";
import { canWait, datesOf, forecast, type Flow } from "./cash";
import { queries, type Expense } from "./claims";
import { flips, rank, type Choice } from "./decide";
import { planLeave } from "./leave";
import { find, luhn, mask, unmask, verhoeff } from "./mask";
import { dueDate, readMinutes } from "./minutes";
import { best, clock, offset, slots, type Person } from "./overlap";
import { readPages } from "./pages";
import { newTax, oldTax, takeHome, type Salary } from "./pay";
import { applyAll, review } from "./plain";
import { loops, schedule, workday, type Task } from "./plan";
import { guessColumns, readEntries, reconcile, type Entry } from "./reconcile";
import { compare, flags } from "./redline";
import { dayGap, parseAmount, parseDate, parseTable, weekday, writeTable } from "./table";
import { everything, tidy } from "./tidy";
import { readEntry, report, weekOf } from "./worklog";

describe("tables", () => {
  test("quoted commas, line breaks and tabs survive", () => {
    expect(parseTable('a,b\n"1,200","two\nlines"\n')).toEqual([["a", "b"], ["1,200", "two\nlines"]]);
    expect(parseTable("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
    const rows = [["x", 'say "hi"'], ["1,2", "line\nbreak"]];
    expect(parseTable(writeTable(rows))).toEqual(rows);
  });
  test("formulas are made harmless but negative numbers aren't touched", () => {
    expect(writeTable([["=SUM(A1)", "-50", "-cmd"]])).toBe("'=SUM(A1),-50,'-cmd");
  });
  test("amounts and dates as Indian offices write them", () => {
    expect(["₹1,20,000.50", "(500)", "250 Dr", "Rs. 99", "n/a"].map(parseAmount)).toEqual([12_000_050, -50_000, -25_000, 9_900, null]);
    expect(["03/04/2026", "2026-02-30", "5 Jan 26", "January 5, 2026", "12/31/2026"].map(parseDate)).toEqual(["2026-04-03", null, "2026-01-05", "2026-01-05", "2026-12-31"]);
  });
});

describe("match two lists", () => {
  const e = (row: number, date: string, rs: number, text = ""): Entry => ({ row, date, amount: rs * 100, text });
  test("columns are found from their contents", () => {
    const rows = parseTable("Date,Ref No,Narration,Amount,Balance\n01/12/2026,1001,UPI Kaveri Traders,5000,90000\n02/12/2026,1002,NEFT Blue Door,1200,91200");
    const columns = guessColumns(rows);
    expect(columns).toEqual({ date: 0, amount: 3, text: 2 });
    expect(readEntries(rows, columns).entries[0]).toEqual({ row: 2, date: "2026-12-01", amount: 500_000, text: "UPI Kaveri Traders" });
  });
  test("equal amounts pair with the nearest date, then the closest wording", () => {
    const { matched } = reconcile([e(2, "2026-12-01", 500, "Kaveri"), e(3, "2026-12-08", 500, "Blue Door")], [e(2, "2026-12-09", 500, "BLUE DOOR NEFT"), e(3, "2026-12-02", 500, "KAVERI UPI")], 5);
    expect(matched.map((m) => [m.a[0]!.row, m.b[0]!.row]).sort()).toEqual([[2, 3], [3, 2]]);
  });
  test("one payment can cover two invoices, unless it could be done two ways", () => {
    const one = reconcile([e(2, "2026-12-05", 1500)], [e(2, "2026-12-01", 1000), e(3, "2026-12-02", 500)], 7);
    expect([one.matched[0]!.b.length, one.onlyA.length, one.onlyB.length]).toEqual([2, 0, 0]);
    const two = reconcile([e(2, "2026-12-05", 1500)], [e(2, "2026-12-01", 1000), e(3, "2026-12-02", 500), e(4, "2026-12-02", 900), e(5, "2026-12-03", 600)], 7);
    expect(two.matched).toHaveLength(0);
  });
  test("every entry ends up in exactly one place", () => {
    const a = Array.from({ length: 60 }, (_, i) => e(i, `2026-12-${String((i % 28) + 1).padStart(2, "0")}`, (i * 37) % 11 + 1));
    const b = Array.from({ length: 50 }, (_, i) => e(i, `2026-12-${String((i % 25) + 1).padStart(2, "0")}`, (i * 53) % 13 + 1));
    const r = reconcile(a, b, 4);
    expect(r.matched.flatMap((m) => m.a).length + r.onlyA.length).toBe(60);
    expect(new Set([...r.matched.flatMap((m) => m.b), ...r.onlyB]).size).toBe(50);
    for (const m of r.matched) expect(m.a.reduce((s, x) => s + x.amount, 0)).toBe(m.b.reduce((s, x) => s + x.amount, 0));
  });
});

test("expense claims: limits add up across a day and repeats are caught", () => {
  const x = (id: string, amount: number, more: Partial<Expense> = {}): Expense => ({ id, date: "2026-12-22", category: "Meals", details: "Lunch", amount, receipt: true, ...more });
  const found = queries([x("a", 60_000), x("b", 60_000), x("c", 30_000, { receipt: false, category: "Travel" })], { Meals: 100_000 }, 20_000);
  expect(found.get("a")).toBeUndefined();
  expect(found.get("b")).toEqual(["Looks like a repeat", "Over the daily limit"]);
  expect(found.get("c")).toEqual(["Needs a receipt"]);
});

describe("cash", () => {
  const flow = (name: string, amount: number, out: boolean, every: Flow["every"], start: string): Flow => ({ id: name, name, amount, out, every, start });
  test("a payment on the 31st falls on the last day of short months", () => {
    expect(datesOf({ every: "month", start: "2027-01-31" }, "2027-04-30")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
  });
  test("late income moves the low point, and the balance always adds up", () => {
    const flows = [flow("Rent", 100, true, "month", "2027-01-05"), flow("Client", 300, false, "once", "2027-01-20")];
    const onTime = forecast(150, flows, "2027-01-04");
    expect(onTime.at(-1)!.end).toBe(150 + 300 - 300);
    expect(onTime.some((week) => week.end < 0)).toBe(false);
    expect(forecast(150, flows, "2027-01-04", 13, 4).some((week) => week.end < 0)).toBe(true);
    expect(canWait(150, flows, "2027-01-04")).toBe(2);
  });
});

describe("take-home pay, 2026-27", () => {
  test("new regime matches published figures", () => {
    expect([1_200_000, 1_600_000, 2_400_000].map(newTax)).toEqual([0, 124_800, 312_000]);
    expect(newTax(1_210_000)).toBe(10_400);
  });
  test("old regime matches published figures", () => {
    expect([500_000, 700_000, 1_000_000].map(oldTax)).toEqual([0, 54_600, 117_000]);
  });
  test("earning more never leaves you with less in the new regime, beyond the 4% cess", () => {
    for (let income = 1_190_000; income < 1_400_000; income += 1000) expect(income + 1000 - newTax(income + 1000)).toBeGreaterThanOrEqual(income - newTax(income) - 41);
  });
  test("₹12.75 lakh of salary is tax free, and pay adds back up to CTC", () => {
    const s: Salary = { ctc: 1_296_600, basicShare: 50, variable: 0, fullPf: false, gratuityInCtc: false, professionalTax: 0, exemptions: 0, savings: 0 };
    const t = takeHome(s);
    expect([t.gross, t.now.tax]).toEqual([1_275_000, 0]);
    expect(t.gross + t.employerPf + t.gratuity).toBe(s.ctc);
    expect(t.now.monthly).toBe(Math.round((1_275_000 - 21_600) / 12));
  });
});

describe("meeting notes", () => {
  const friday = "2026-12-25";
  test("days are worked out from the meeting's date", () => {
    expect(weekday(friday)).toBe(5);
    expect(["tomorrow", "Monday", "friday", "next Tuesday", "end of month", "3 Jan", "Jan 14th"].map((d) => dueDate(d, friday))).toEqual(["2026-12-26", "2026-12-28", "2027-01-01", "2026-12-29", "2026-12-31", "2027-01-03", "2027-01-14"]);
  });
  test("owners, dates, decisions and questions are pulled apart", () => {
    const m = readMinutes("Budget looks fine.\n- Asha to send the final photos by Monday\n@Rohan renew the domain before 3 Feb\nDecided to launch in January\nAction: update the menu (Meera)\nWho owns the logo?\nWe will need more chairs", friday);
    expect(m.actions).toEqual([
      { owner: "Asha", task: "Send the final photos", due: "2026-12-28" },
      { owner: "Rohan", task: "Renew the domain", due: "2027-02-03" },
      { owner: "Meera", task: "Update the menu", due: null },
    ]);
    expect(m.decisions).toEqual(["Launch in January"]);
    expect(m.questions).toEqual(["Who owns the logo?"]);
    expect(m.notes).toEqual(["Budget looks fine.", "We will need more chairs"]);
  });
});

describe("compare versions", () => {
  const rebuild = (parts: ReturnType<typeof compare>, skip: string) => parts.filter((p) => p.kind !== skip).map((p) => p.text).join("");
  test("the parts always rebuild both versions exactly", () => {
    const words = "the client shall pay 30 days\n not , within fee ₹5,000".split(/(?<= )/);
    let seed = 7;
    const pick = () => words[(seed = (seed * 1103515245 + 12345) % 2147483648) % words.length]!;
    for (let i = 0; i < 60; i++) {
      const a = Array.from({ length: i }, pick).join("");
      const b = Array.from({ length: (i * 7) % 40 }, pick).join("");
      const parts = compare(a, b);
      expect(rebuild(parts, "new")).toBe(a);
      expect(rebuild(parts, "gone")).toBe(b);
    }
  });
  test("changed figures, duties and negatives are pointed out", () => {
    const found = flags(compare("The Client shall pay within 30 days. Deposits are refundable.", "The Client may pay within 45 days. Deposits are not refundable."));
    expect(found.map((f) => [f.kind, f.before, f.after])).toEqual([["Obligation", "shall", "may"], ["Number", "30", "45"], ["Yes or no", "", "not"]]);
  });
});

test("plainer writing: swaps keep capitals and don't disturb each other", () => {
  const text = "In order to commence, we will utilise the tool prior to launch.";
  expect(applyAll(text)).toBe("To start, we will use the tool before launch.");
  const kinds = review("Please find attached the report. The form was approved by Asha.").map((i) => i.kind);
  expect(kinds).toEqual(["Stock phrase", "Passive"]);
  expect(review("I am interested in this.")).toEqual([]);
});

describe("hide personal details", () => {
  test("check digits separate real numbers from lookalikes", () => {
    expect([luhn("4111 1111 1111 1111"), luhn("4111 1111 1111 1112")]).toEqual([true, false]);
    expect(verhoeff("2363")).toBe(true);
    expect(verhoeff("2364")).toBe(false);
  });
  test("the same detail gets the same label, and masking can be undone", () => {
    const text = "Asha (asha@firm.in, +91 98100 12345) pays by asha@okbank. PAN ABCPE1234F. Call 98100-12345 or ASHA@firm.in. Order 4111111111111112.";
    const m = mask(text, find(text, ["Asha"]));
    expect(m.text).toBe("[NAME 1] ([EMAIL 1], [PHONE 1]) pays by [UPI 1]. PAN [PAN 1]. Call [PHONE 2] or [EMAIL 1]. Order 4111111111111112.");
    expect(unmask("Write to [EMAIL 1]", m.key)).toBe("Write to asha@firm.in");
  });
});

test("a week's work becomes a report", () => {
  expect(readEntry("Website: launched the form 3h #win")).toEqual({ project: "Website", text: "Launched the form", hours: 3, win: true, blocked: false });
  expect(readEntry("call with bank 45m")).toMatchObject({ project: "General", hours: 0.75 });
  expect(readEntry("  #win ")).toBeNull();
  expect(weekOf("2026-12-27")).toBe("2026-12-21");
  const entries = ["Website: launched the form 3h #win", "Website: fixed typos 1h", "waiting for the bank #blocked"].map((line, i) => ({ id: String(i), date: "2026-12-22", ...readEntry(line)! }));
  expect(report(entries, "2026-12-21", "2026-12-27")).toBe("21 December 2026 to 27 December 2026\n\nHighlights\n- Launched the form (Website)\n\nWebsite\n- Fixed typos\n\nBlocked\n- Waiting for the bank\n\nTime: Website 4h");
});

test("page ranges read forwards, backwards and open-ended", () => {
  expect(readPages("1-3, 5", 6)).toEqual([0, 1, 2, 4]);
  expect(readPages("3-1", 6)).toEqual([2, 1, 0]);
  expect(readPages("5-", 6)).toEqual([4, 5]);
  expect(readPages("", 2)).toEqual([0, 1]);
  expect(readPages("7", 6)).toContain("6 pages");
  expect(readPages("two", 6)).toContain("isn't a page range");
});

test("tidying fixes formats, drops repeats and leaves phone numbers alone", () => {
  const rows = [["Name", "Joined", "Paid", "Phone", "Email"], [" asha  rao", "3/4/26", "₹1,20,000", "09810012345", "Asha@Firm.in"], ["Asha Rao", "2026-04-03", "120000", "09810012345", "asha@firm.in"], ["Rohan", "5 Jan 2026", "500", "09810054321", "rohan@firm.in"], ["", "", "", "", ""]];
  const t = tidy(rows, everything);
  expect(t.rows).toEqual([rows[0], ["asha rao", "2026-04-03", "120000", "09810012345", "asha@firm.in"], ["Rohan", "2026-01-05", "500", "09810054321", "rohan@firm.in"]]);
  expect([t.counts.blanks, t.counts.repeats]).toEqual([1, 1]);
});

describe("find a meeting time", () => {
  const who = (name: string, zone: string): Person => ({ id: name, name, zone, start: 540, end: 1080 });
  test("summer time is handled on the day itself", () => {
    expect(offset("Asia/Kolkata", new Date("2026-07-01T00:00Z"))).toBe(330);
    expect(offset("Europe/London", new Date("2026-07-01T00:00Z"))).toBe(60);
    expect(offset("Europe/London", new Date("2026-12-01T00:00Z"))).toBe(0);
  });
  test("Noida and London overlap in the Indian afternoon", () => {
    const top = best(slots([who("Asha", "Asia/Kolkata"), who("Tom", "Europe/London")], "2026-12-01", 60))[0]!;
    expect(top.strain).toBe(0);
    expect(top.locals.map((local) => clock(local.minute))).toEqual(["2:30 pm", "9 am"]);
  });
  test("with no overlap it still ranks the least bad time, and knows the day changes", () => {
    const all = slots([who("Asha", "Asia/Kolkata"), who("Sam", "America/Los_Angeles")], "2026-12-01", 30);
    expect(best(all)[0]!.strain).toBeGreaterThan(0);
    expect(all[0]!.locals[1]).toEqual({ minute: 630, day: -1 });
  });
});

describe("leave", () => {
  test("one day bridges a Thursday holiday to the weekend", () => {
    const plan = planLeave("2027-01-04", "2027-01-31", 1, new Set(["2027-01-14"]), [0, 6]);
    expect(plan).toEqual([{ start: "2027-01-14", end: "2027-01-17", days: 4, leave: ["2027-01-15"] }]);
  });
  test("it never overspends, overlaps or lets a break touch another", () => {
    const holidays = new Set(["2027-01-26", "2027-03-04", "2027-08-10", "2027-10-02"]);
    const plan = planLeave("2027-01-01", "2027-12-31", 9, holidays, [0, 6]);
    expect(plan.flatMap((b) => b.leave).length).toBeLessThanOrEqual(9);
    plan.slice(1).forEach((b, i) => expect(dayGap(plan[i]!.end, b.start)).toBeGreaterThan(14));
    for (const b of plan) for (const day of b.leave) expect(holidays.has(day) || [0, 6].includes(weekday(day))).toBe(false);
  });
});

test("choices: each suggested weight really does change the winner, and one step less doesn't", () => {
  const choice: Choice = {
    options: [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }],
    criteria: [{ id: "x", name: "Cost", weight: 5 }, { id: "y", name: "Speed", weight: 3 }],
    marks: { "a|x": 8, "a|y": 4, "b|x": 5, "b|y": 9, "c|x": 2, "c|y": 6 },
  };
  expect(rank(choice)[0]!.id).toBe("a");
  const found = flips(choice);
  expect(found.length).toBeGreaterThan(0);
  for (const flip of found) {
    const at = (weight: number) => rank({ ...choice, criteria: choice.criteria.map((c) => (c.name === flip.criterion ? { ...c, weight } : c)) })[0]!.name;
    expect(at(flip.to)).toBe(flip.winner);
    expect(at(flip.to + Math.sign(flip.from - flip.to))).toBe("A");
  }
});

describe("plan a project", () => {
  const t = (id: string, days: number, ...after: string[]): Task => ({ id, name: id, days, after });
  test("the longest chain has no slack and sets the finish", () => {
    const plan = schedule([t("a", 3), t("b", 5, "a"), t("c", 2, "a"), t("d", 1, "b", "c")])!;
    expect(plan.length).toBe(9);
    expect(plan.tasks.map((x) => x.slack)).toEqual([0, 0, 3, 0]);
  });
  test("a task that slips within its slack doesn't move the finish", () => {
    const tasks = [t("a", 3), t("b", 5, "a"), t("c", 2, "a"), t("d", 1, "b", "c")];
    const slip = (extra: number) => schedule(tasks.map((x) => (x.id === "c" ? { ...x, days: 2 + extra } : x)))!.length;
    expect([slip(3), slip(4)]).toEqual([9, 10]);
  });
  test("loops are spotted and weekends skipped", () => {
    expect(schedule([t("a", 1, "b"), t("b", 1, "a")])).toBeNull();
    expect([loops([t("a", 1), t("b", 1, "a")], "a", "b"), loops([t("a", 1), t("b", 1)], "a", "b")]).toEqual([true, false]);
    expect(workday("2026-12-25", 1)).toBe("2026-12-28");
  });
});
