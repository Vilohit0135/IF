// Adds sample ideas and their cover photos so the gallery has something to show.
// Safe to re-run: an idea whose alias already exists is left as it is, and a photo is
// only added to a sample idea that has no cover. Usage: npm run db:seed
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Add it to .env.local first.");
  process.exit(1);
}

const sql = neon(process.env.DATABASE_URL);

// Oldest first. `addedDaysAgo` spreads the samples over the last few weeks, so the
// gallery's order and its "New This Week" filter have something to show.
// Each sample's cover photo is db/seed-covers/<alias>.jpg; SOURCES.md there says
// where every photo came from.
//
// `problem`, `outcomes` and `howItWorks` are lists: one item per array entry, stored
// one per line. `contact` is where "Talk to the team" leads; the addresses here are
// stand-ins at example.com, to be replaced with real ones at /admin.
const samples = [
  {
    alias: "bug-triage-assistant",
    name: "Bug Triage Assistant",
    pitch: "Groups incoming bug reports, spots trends and drafts tickets with the details filled in.",
    summary: "Cuts the time engineers spend sorting duplicate and incomplete bug reports.",
    audience: "Engineering",
    builtBy: "Applied AI Core",
    tags: ["Bug trends", "Auto-filled tickets"],
    problem: [
      "The same bug gets reported five times through three different channels",
      "Reports arrive without steps to reproduce, so someone has to chase the details",
      "Triage eats into engineering time every week",
    ],
    outcomes: [
      "Duplicates flagged before anyone reads them twice",
      "Tickets that arrive with steps, severity and owner filled in",
      "Trends across reports that are easy to miss one ticket at a time",
    ],
    howItWorks: [
      "Paste or forward a bug report",
      "The assistant checks recent reports and flags likely duplicates",
      "Review the drafted ticket and file it",
    ],
    exampleInput: "App crashes when I upload a big file. Happened twice this morning on Chrome.",
    exampleOutput:
      "Likely duplicate of two reports from this week about large uploads.\nDraft ticket: Upload fails for large files in Chrome. Severity: High. Likely owner: Uploads team.\nSteps to reproduce: sign in, open Uploads, choose a large file, select Upload.",
    worksWith: "Jira, Slack, Email",
    humanRole: "The assistant drafts the ticket; an engineer checks it and decides whether to file it.",
    dataNote: "Bug reports stay in our own workspace and are not used to train AI models.",
    contact: "applied-ai@example.com",
    addedDaysAgo: 44,
  },
  {
    alias: "sql-query-copilot",
    name: "SQL Query Copilot",
    pitch: "Describe the data you need in plain English and get a validated SQL query back.",
    summary: "Lets non-technical colleagues answer their own data questions without waiting on the data team.",
    audience: "Analysts and PMs",
    builtBy: "Data Platform",
    tags: ["Plain English to SQL", "Schema-aware"],
    problem: [
      "A simple data question sits in the data team's queue for days",
      "You know what you want to ask, but not how to write it in SQL",
      "You are never sure a query copied from a colleague still does what you think",
    ],
    outcomes: [
      "Answers to your own data questions the same day",
      "Queries that are checked to run before you use them",
      "A plain explanation of what each part of the query does",
    ],
    howItWorks: [
      "Ask your question in plain English",
      "The copilot reads the warehouse schema and writes the query",
      "Read its explanation, then run the query yourself",
    ],
    exampleInput: "How many customers placed more than one order last month?",
    exampleOutput:
      "A SQL query that counts customers with two or more orders dated last month, confirmed to run against the warehouse.\nBelow it, a line-by-line explanation: which table the orders come from, how last month is defined and how repeat customers are counted.",
    worksWith: "Our data warehouse",
    humanRole:
      "The copilot writes and explains the query; you decide whether it answers your question before you rely on the numbers.",
    dataNote: "It reads table and column names to write queries. You run the query with your own warehouse access.",
    contact: "data-platform@example.com",
    addedDaysAgo: 37,
  },
  {
    alias: "contract-review-assistant",
    name: "Contract Review Assistant",
    pitch: "Reads a supplier contract, flags the clauses that differ from our standard terms and explains why they matter.",
    summary: "Gives legal and procurement a first-pass review in minutes, so lawyers spend their time on the clauses that need judgement.",
    audience: "Legal and Procurement",
    builtBy: "Legal Operations",
    tags: ["Risky clause flags", "Playbook comparison"],
    problem: [
      "Every supplier contract gets a line-by-line read against our standard terms",
      "Most clauses are routine, yet finding the few that are not takes hours",
      "Deals wait in the queue while the review is done",
    ],
    outcomes: [
      "A first-pass review in minutes",
      "Lawyer time spent on the clauses that need judgement",
      "Suggested fallback wording for each clause that deviates",
    ],
    howItWorks: [
      "Upload the contract",
      "The assistant compares each clause with our contract playbook and flags the ones that differ",
      "A lawyer reviews the flags and makes the final call",
    ],
    exampleInput: "A 14-page supplier agreement, uploaded as a PDF.",
    exampleOutput:
      "Three clauses flagged out of 42.\nLiability cap: lower than our standard. Matters a lot. Suggested fallback wording included.\nPayment terms: 60 days instead of 30. Matters somewhat.\nGoverning law: differs from our standard. Worth a look.",
    worksWith: "PDF and Word contracts, Our contract playbook",
    humanRole: "The assistant flags and suggests; a lawyer makes the final call on every contract.",
    dataNote: "Contracts are read only for the review and are not used to train AI models.",
    contact: "legal-ops@example.com",
    addedDaysAgo: 30,
  },
  {
    alias: "invoice-matching-assistant",
    name: "Invoice Matching Assistant",
    pitch: "Reads incoming invoices, matches them to purchase orders and queues only the mismatches for a person to check.",
    summary: "Shortens month-end close by taking routine invoice checks off the accounts payable team.",
    audience: "Finance",
    builtBy: "Finance Systems",
    tags: ["Invoice to PO matching", "Exception queue"],
    problem: [
      "Hundreds of invoices a month are keyed in by hand",
      "Each one is checked against its purchase order line by line",
      "Small mismatches slip through and slow down month-end close",
    ],
    outcomes: [
      "Routine invoice checks taken off the accounts payable team",
      "Only the mismatches left for a person to look at",
      "A shorter month-end close",
    ],
    howItWorks: [
      "Forward an invoice PDF or scan",
      "The assistant reads it and matches it to the purchase order and goods receipt",
      "Check the review queue, where each mismatch has the difference pointed out",
    ],
    exampleInput: "An invoice PDF from a supplier, forwarded from the accounts payable inbox.",
    exampleOutput:
      "Matched to its purchase order and goods receipt.\nOne line does not agree: the invoice bills 120 units, the goods receipt shows 100.\nSent to the review queue with that difference highlighted.",
    worksWith: "Invoice PDFs and scans, Purchase orders, Goods receipts",
    humanRole: "Invoices that match go through; a person in accounts payable decides every mismatch.",
    dataNote: "Invoices are read to match them and stay within our finance systems.",
    contact: "finance-systems@example.com",
    addedDaysAgo: 23,
  },
  {
    alias: "ask-the-handbook",
    name: "Ask the Handbook",
    pitch: "Ask a question about leave, travel or expenses and get the answer with a link to the policy it came from.",
    summary: "Saves employees from digging through policy documents and takes repeat questions off the HR inbox.",
    audience: "All Teams",
    builtBy: "People Operations",
    tags: ["Policy answers", "Linked sources"],
    problem: [
      "The policy you need is buried in a long document or an old intranet page",
      "You cannot tell whether the version you found is the current one",
      "The same questions land in the HR inbox every week",
    ],
    outcomes: [
      "An answer in a few sentences, in seconds",
      "A link to the exact policy section it came from",
      "Fewer repeat questions for the HR team",
    ],
    howItWorks: [
      "Type your question in your own words",
      "The assistant searches the current handbook and policy pages",
      "Read the answer and open the linked section if you want the detail",
    ],
    exampleInput: "Can I carry unused leave over to next year?",
    exampleOutput:
      "A short answer taken from the current leave policy, with a link to the section on carrying leave over.\nIf the policy does not cover the question, it says so and points you to the right HR contact.",
    worksWith: "The employee handbook, Intranet policy pages",
    humanRole: "It answers from the written policy; HR decides anything the policy does not cover.",
    dataNote: "Questions are answered from published policy pages. It does not look at your personal HR records.",
    contact: "people-ops@example.com",
    addedDaysAgo: 16,
  },
  {
    alias: "support-reply-drafter",
    name: "Support Reply Drafter",
    pitch: "Drafts a reply to each customer ticket from our help articles and past answers, ready for an agent to edit and send.",
    summary: "Helps support agents answer faster and more consistently, without hunting through the knowledge base.",
    audience: "Customer Support",
    builtBy: "Support Engineering",
    tags: ["Drafts from help articles", "Agent approves"],
    problem: [
      "You answer the same questions many times a day",
      "Finding the right wording means searching help articles and old tickets",
      "Customers wait longer than they should",
    ],
    outcomes: [
      "A draft reply ready when you open the ticket",
      "Answers that are consistent from one agent to the next",
      "Sources linked, so you can check a draft before you send it",
    ],
    howItWorks: [
      "Open a ticket",
      "The drafter finds the most relevant help articles and resolved tickets and writes a reply in our support tone",
      "Edit, approve and send",
    ],
    exampleInput: "A customer ticket: I was charged twice for my subscription this month.",
    exampleOutput:
      "A draft reply in our support tone that apologises, explains how duplicate charges are refunded and says what happens next.\nLinked underneath: the help article and the resolved tickets it drew on.",
    worksWith: "Our help centre, Past tickets",
    humanRole: "Nothing goes out on its own: an agent edits, approves and sends every reply.",
    dataNote: "Drafts are written from our help articles and resolved tickets.",
    contact: "support-engineering@example.com",
    addedDaysAgo: 10,
  },
  {
    alias: "meeting-notes-summarizer",
    name: "Meeting Notes Summarizer",
    pitch: "Turn a messy 60-minute meeting transcript into decisions, owners and ready-to-file tickets.",
    summary: "Removes manual note-taking and the follow-up lag after meetings across engineering, product and GTM teams.",
    audience: "All Teams",
    builtBy: "Applied AI Core",
    tags: ["Transcripts to tickets", "Slack digests"],
    problem: [
      "After a long meeting, someone has to turn the transcript into notes",
      "Follow-up tasks are slow to write up and easy to forget",
      "Decisions get lost between one call and the next",
    ],
    outcomes: [
      "Decisions and owners written down while the meeting is still fresh",
      "Draft tickets ready to review and file",
      "No more manual note-taking",
    ],
    howItWorks: [
      "Upload or paste a meeting transcript",
      "The summarizer pulls out the decisions, who owns each one and the open questions",
      "Review the drafted tickets and file them",
    ],
    exampleInput: "The transcript of a 60-minute project planning call.",
    exampleOutput:
      "Decisions, each with its owner.\nOpen questions that still need an answer.\nDraft tickets for the follow-up tasks, ready to review and file.",
    worksWith: "Meeting transcripts, Jira, Slack",
    humanRole: "It drafts the notes and tickets; you check them and choose what to file.",
    dataNote: "Transcripts are used only to write the summary and are not used to train AI models.",
    contact: "applied-ai@example.com",
    addedDaysAgo: 5,
  },
  {
    alias: "weekly-metrics-digest",
    name: "Weekly Metrics Digest",
    pitch: "Turns the week's dashboards into a short written summary of what changed, why it likely changed and what to watch.",
    summary: "Gives leadership and product teams the story behind the numbers without a meeting to walk through charts.",
    audience: "Leadership and Product",
    builtBy: "Data Platform",
    tags: ["Dashboard summaries", "Anomaly callouts"],
    problem: [
      "Dashboards show what the numbers are, not what moved or why",
      "Analysts write the same commentary by hand every week",
      "The business review starts with a walk through charts",
    ],
    outcomes: [
      "A one-page summary of what changed, every Monday",
      "The likely reasons behind each change, with links back to the charts",
      "Hours of weekly commentary taken off the analysts",
    ],
    howItWorks: [
      "Pick the dashboards to follow",
      "Each Monday the digest compares the week with the previous ones and calls out what moved more than usual",
      "Read the one-page summary and follow the links to the charts",
    ],
    exampleInput: "Three dashboards chosen to follow: sign-ups, revenue and support volume.",
    exampleOutput:
      "A one-page Monday summary: the metrics that moved more than usual, the likely drivers found in the underlying data and what to watch next week, each with a link back to its chart.",
    worksWith: "Our dashboards, Email",
    humanRole: "The digest suggests likely drivers; analysts and leaders decide what they mean and what to do.",
    dataNote: "It reads the dashboards you choose and the data behind them.",
    contact: "data-platform@example.com",
    addedDaysAgo: 2,
  },
  {
    alias: "rfp-response-builder",
    name: "RFP Response Builder",
    pitch: "Drafts answers to RFP questions from our approved past responses, with the source shown for every answer.",
    summary: "Lets sales teams turn around proposals in days instead of weeks and keeps answers consistent across bids.",
    audience: "Sales and Pre-sales",
    builtBy: "Revenue Operations",
    tags: ["Answer library", "Source for every answer"],
    problem: [
      "Each RFP brings hundreds of questions we have answered before",
      "Finding the latest approved answer means searching old proposals",
      "Chasing subject experts eats most of the response window",
    ],
    outcomes: [
      "Proposals turned around in days instead of weeks",
      "Answers that are consistent across bids",
      "The source shown for every answer",
    ],
    howItWorks: [
      "Upload the RFP questionnaire",
      "The builder matches every question to our library of approved answers and drafts a response",
      "Review the drafts; questions without a good match go to the right expert",
    ],
    exampleInput: "An RFP questionnaire with 180 questions, uploaded as a spreadsheet.",
    exampleOutput:
      "A drafted answer for each question, with the approved response it came from and how confident the match is.\nA short list of questions with no good match, each routed to the right expert.",
    worksWith: "Our library of approved answers, Spreadsheets",
    humanRole: "The builder drafts from approved answers; the sales team reviews every response before it is sent.",
    dataNote: "Drafts come from our library of approved answers, and each new expert answer joins the library.",
    contact: "revenue-ops@example.com",
    addedDaysAgo: 0,
  },
];

let added = 0;
let photos = 0;
for (const idea of samples) {
  let [row] = await sql`
    SELECT id, cover_updated_at IS NULL AS needs_cover FROM ideas WHERE alias = ${idea.alias}
  `;
  const isNew = !row;
  if (isNew) {
    [row] = await sql`
      INSERT INTO ideas (alias, name, pitch, summary, audience, built_by, tags, problem, outcomes,
                         how_it_works, example_input, example_output, works_with, human_role,
                         data_note, contact, created_at)
      VALUES (${idea.alias}, ${idea.name}, ${idea.pitch}, ${idea.summary}, ${idea.audience},
              ${idea.builtBy}, ${idea.tags}, ${idea.problem.join("\n")},
              ${idea.outcomes.join("\n")}, ${idea.howItWorks.join("\n")}, ${idea.exampleInput},
              ${idea.exampleOutput}, ${idea.worksWith}, ${idea.humanRole}, ${idea.dataNote},
              ${idea.contact}, now() - make_interval(days => ${idea.addedDaysAgo}::int))
      RETURNING id, true AS needs_cover
    `;
  }

  if (row.needs_cover) {
    const photo = await readFile(new URL(`./seed-covers/${idea.alias}.jpg`, import.meta.url));
    await sql.transaction([
      sql`
        INSERT INTO idea_covers (idea_id, mime, bytes)
        VALUES (${row.id}, 'image/jpeg', decode(${photo.toString("base64")}, 'base64'))
        ON CONFLICT (idea_id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes
      `,
      sql`UPDATE ideas SET cover_updated_at = now() WHERE id = ${row.id}`,
    ]);
    photos += 1;
  }
  if (isNew) added += 1;

  const what = isNew ? "added " : row.needs_cover ? "photo " : "kept  ";
  console.log(`${what} ${idea.name}`);
}

console.log(
  added + photos > 0
    ? `Added ${added} idea(s) and ${photos} cover photo(s). Edit or delete them at /admin.`
    : "Every sample idea is already there; nothing was changed.",
);
