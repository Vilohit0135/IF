# Idea Factory

An internal showroom for the AI tools our team builds. Colleagues browse a gallery of ideas, open one to see what it does and who it's for, like it and leave comments. The team sees which ideas people want.

## Run it locally

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` and fill it in (see the table below).
3. Create the database tables: `npm run db:migrate`. It is safe to re-run.
4. Optional: add nine sample ideas with cover photos with `npm run db:seed`. It is safe to re-run: ideas that already exist are left as they are.
5. Start the site: `npm run dev`, then open http://localhost:3000.

## Environment variables

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. A Neon pooled connection string works as-is. |
| `AUTH_SECRET` | Random secret used to hash sign-in codes and to seal each writing score to the text it was given for. |
| `ADMIN_EMAILS` | Comma-separated emails that can open `/admin`. |
| `ALLOWED_EMAIL_DOMAINS` | Comma-separated email domains allowed to sign in. Empty means any email can sign in, so set this before sharing the site. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Mail server used to send sign-in codes. |
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway key for the AI features below. While it is empty, they stay hidden. |
| `AI_MODEL` | Optional. The model the AI features use, as the gateway names it. Defaults to `anthropic/claude-opus-5.5`. |

`.env.local` is git-ignored. Never commit it.

## Pages

| Address | What it is |
| --- | --- |
| `/` | The gallery, as a card deck or a grid, with filters. |
| `/app/{alias}` | The Launch buttons on the card, the tile and the details page open this address. It forwards to the idea's app, wherever that is hosted. Until the app's link is added, it says the app isn't ready and links to the details page. |
| `/app/{alias}/details` | An idea's details page: its sections, Launch, a Talk to the team button and the full comment thread. |
| `/sign-in` | Sign in with a 6-digit code sent by email. |
| `/profile` | The signed-in person's name and email. The name can be changed. |
| `/profile/saved` | The ideas they saved, most recently saved first. |
| `/profile/security` | How they sign in and which browsers are signed in, with a way to sign those out. |
| `/profile/scored` | The ideas scored so far, the highest idea score first, with a button to score another. Admins only. |
| `/admin` | The admin dashboard: add, edit and delete ideas, with each idea's writing score, and score an idea before building it. Admins only. |
| `/admin/needs` | What people searched for that no idea covers yet, each with a button to score an idea for it. Admins only. |
| `/admin/writing` | Scores or rewrites one field of the idea form. The form calls it; admins only. |
| `/admin/score-idea` | Scores an idea before it is built. The "Score your idea" dialog calls it; admins only. |
| `/covers/{id}` | Serves an idea's cover image from the database. The form makes a heavy image lighter when it is chosen (no wider than 1600 pixels, saved as a JPEG), and the image is read back in pieces, because one large answer from the database is slow and can be cut off. |

## How sign-in works

There are no passwords. A person enters their email prefix, and Idea Factory appends `@ascendum.com` before sending a 6-digit code. The prefix accepts uppercase and lowercase letters and standard email punctuation. Codes expire after 10 minutes and allow 5 attempts. A session lasts 30 days.

While `SMTP_HOST` is empty, `npm run dev` prints the code in the terminal instead of emailing it. A production build refuses to issue codes until SMTP is configured.

## Saved ideas and the profile

Every idea has a Save button: on its picture in the gallery and next to Like on its details page. Saving needs sign-in. Unlike likes, saves are private: they are not counted anywhere and only the person who saved an idea sees it, under `/profile/saved`.

The profile is reached from the menu behind the avatar in the header. For an admin, that menu and the profile's list of sections also have Scored ideas (`/profile/scored`), and every profile page has an Admin dashboard button (`/admin`) in its top right corner. Neither the site header nor the menu has an admin dashboard link. Each sign-in records the browser it came from, so `/profile/security` can list where someone is signed in. A session started before that was recorded shows as "Unknown browser" until it expires.

## An idea's app

Each idea's app is its own project, built and hosted separately (for example its own Next.js app on Vercel). Once it is live, paste its address into the App link field of the idea's admin form. `/app/{alias}` then forwards there, so the Launch buttons and any shared `/app/{alias}` link open the app; the address bar shows the app's own address after the jump. Without a link, `/app/{alias}` says the app isn't ready yet.

## The details page

An idea's page answers a reader's questions in the order they ask them. Each section is a field in the admin form, and a section left empty is left off the page.

| Section | What goes in it |
| --- | --- |
| Sound familiar? | 2 to 4 pain points, one per line, in the reader's own words. |
| What you get | About 3 outcomes, one per line. Results, not features. |
| How it works | About 3 steps, one per line. |
| See it in action | One example: what someone gives the tool and what comes back. |
| Good to know | The tools it works with, where a person stays in charge, and what happens to data. |
| Who else does this | Up to 8 companies or products that already offer something like the idea, each with one sentence on what it offers and a link to the page that says so. A web search fills the list; an admin can edit it. |
| Where we go further | What the idea improves on and how that improves the experience for the person using it (2 to 4 points each, one per line), then the main selling point in one or two sentences. |

Every idea also has a team contact, an email address or a link to a chat channel. The Talk to the team button on the page opens it. The form requires one.

## AI features

All five features call an AI model through the Vercel AI Gateway and need `AI_GATEWAY_API_KEY`.

There are two scores, and they answer different questions. The **idea score** says whether an idea is worth building. The **writing score** says how well a finished idea's page reads.

- **Score your idea.** From the button on the admin dashboard or on the Scored ideas page, an admin describes an idea and the problem it solves, and can add who has the problem, how often it comes up and how it is handled today. The idea is marked out of 100 on four parts, each with the evidence it stands on:
  - *Demand here*: the colleagues who searched the gallery for this problem. This part is worked out from the search history, not by the AI. While the history is too small to mean anything it gets no mark.
  - *Demand elsewhere*: pages on the web that show people have the problem. This is a tick box, on by default. Every link shown is one a web search really returned.
  - *How much it helps*: from who has the problem, how often and what it costs today. Unanswered questions keep this mark cautious.
  - *How new it is*: whether the gallery already has an idea that does the job.

  The idea score is the average of the parts that could be marked. The result also says who the idea would help and gives three to five ways to make it stronger. Every scored idea is saved and listed on its own page, `/profile/scored`, the highest score first; every admin sees the same list. **Convert into an idea** writes a draft of the idea's page and opens the new idea form filled in with it; the team contact and the Good to know fields are left empty, because only the team knows those facts. An admin can score 20 ideas an hour.
- **Writing scores and rewrite.** In the admin form, a line above each text field marks what is written there on relevance, clarity, specificity and grammar, from 0 to 100, with an overall mark that is their average. The marks follow the text as it changes. Rewrite with AI rewords the field and shows the new marks; Undo puts the old text back. The rewrite is told to keep the facts it was given and add none. Every mark is coloured: green from 80, yellow from 60 to 79 and red below 60. A panel at the top of the form shows the overall score large, with a Summary view (the average for each thing the writing is marked on) and a Graph view (one bar per field; choosing a bar goes to that field). When the idea is saved, its overall score, the average of its scored fields, is stored and shown in the admin list. Readers of the gallery never see scores.
- **Describe your problem.** The box above the gallery takes a task in the person's own words and returns up to three ideas that fit, each with a reason. It needs sign-in and allows 20 searches per person per hour. Every search is saved. One that finds no idea appears under `/admin/needs`, so the team can see what to build next. If the text didn't read as a work task (a name, a greeting), the person is asked to say more and the entry is marked "Not a clear task" in that list.
- **Related ideas.** Each idea's page lists up to three other ideas worth a look. The list is stored in the database. After any idea is added or edited, each page works out a new list the first time someone opens it, so the model is called once per idea per change and not on every visit.
- **Who else does this, and Where we go further.** In the admin form, **Search the web** looks for companies and products that already offer something like the idea and fills the list with up to six, each with one sentence on what it offers. The sentence is the AI's reading of the page a search returned, and every link is that page, so check each one before saving. Rows can be edited, removed and added by hand, and Undo puts back the list a search replaced. An idea saved without a search and with an empty list is searched for the first time someone opens its page, and the result is stored; a list an admin has searched or changed is never searched again on its own. **Draft with AI** writes a first draft of the three Where we go further fields from the idea's text and that list. It is told to write only from those, not to name the other companies and not to say what they lack. Undo puts back what it replaced.

Every search sends the text of all ideas to the model, so its cost grows with the gallery. Each writing score is one short model call per field, made about a second after typing stops, and a rewrite is two. Scoring an idea is two model calls and a few web searches (one call and no searches with the web tick box off), and converting it is one more call. A search for similar solutions is two model calls and a few web searches, and a draft of Where we go further is one call. What an admin writes in the Score your idea dialog goes to the AI model, and search phrases based on it go to the gateway's web search service. The same holds for an idea's text when similar solutions are searched for; the search is told to leave out the idea's and the company's names. `AI_MODEL` switches to a cheaper model without a code change.

## Where things live

- `app/` holds the pages and the cover image route.
- `components/` holds the UI: the gallery, idea card, like and save buttons, comment form, profile and admin form.
- `lib/ideas.ts` holds every database query for ideas, likes, saves and comments.
- `lib/auth.ts` holds sign-in codes, sessions and the person's name.
- `lib/ai.ts` holds every call to the AI model, with the instructions it is given.
- `lib/idea-rules.ts` holds the length limits of an idea's text and the list of scored fields. `lib/writing-scores.ts` decides which scores are stored when an idea is saved.
- `lib/score-idea.ts` scores an idea before it is built, and `lib/candidates.ts` holds the database queries for scored ideas. `lib/candidate-rules.ts` holds what the idea score is made of.
- `lib/similar.ts` runs the search for similar solutions that an idea's page makes on its first visit. `app/admin/market/route.ts` is what the form's Search the web and Draft with AI buttons call.
- `lib/actions/` holds the server actions that the forms and buttons call.
- `db/migrate.mjs` defines the tables. Add new statements there and re-run `npm run db:migrate`.

This project uses Next.js 16 with Cache Components, which differs from older versions. Read `AGENTS.md` before changing how pages load data.
