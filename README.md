# What do I do first? — All work redesign

A redesign of the production studio's **All work** screen (50 jobs, 5 clients). The original gave every job the same weight, so late and blocked work was buried. This version puts the work that needs a decision first.

![The starting screen](docs/starting-screen.png)

## The 3 questions (10 am, opening the screen)

1. **What needs my attention right now?** The **Needs attention** panel lists open jobs that are blocked, overdue, due today or urgent, most pressing first, with a reason tag on each. Four KPI cards (total, overdue, blocked, completed) give the counts.
2. **What is moving and what is stuck?** A status bar under the KPIs shows the split across To do, In progress, Client review, Blocked and Done. Each segment filters the list.
3. **Who owns it and which client is affected?** Every job shows client, brand and owners (avatar plus first name). The sidebar lists each client and team member with counts; clicking one filters the page.

## What I removed, grouped, hid and reordered

- **Reordered:** the table sorts by urgency by default (blocked, overdue, due today, urgent) with finished work last. Sorting by due date, priority and title is one dropdown away.
- **Grouped:** the four reasons a job needs attention are pulled out of the table into one panel, instead of marking each row. The 22 jobs are shown 6 at a time with "Show all".
- **Hidden behind a click:** the remaining attention items, and filters (client, status, priority, owner, overdue only). Job type is shown under the title instead of in its own column.
- **Removed:** the placeholder navigation (Shoots, Post, Deliveries, Admin, Hiring) that led nowhere. Navigation now only contains real views and filters.
- **Kept:** every field from the data (ID, title, client, brand, type, status, priority, owners, due date). Nothing was dropped.
- **Why:** the old table made the reader scan 50 identical rows to find the 10 that matter. Colour is used only for meaning: red for overdue, magenta for blocked, amber for due today and urgent, green for done.

## Run locally

```bash
python3 -m http.server 8000
```

Open http://localhost:8000. (Opening `index.html` directly will not load the data.) On Windows, `py -m http.server 8000` works too.

## Normal, empty and overloaded states

Use the **Demo data** switch at the bottom of the sidebar (or `?state=normal|empty|overloaded` in the URL).

- **Normal (50):** the original JSON.
- **Empty (0):** no jobs. Filters that match nothing also show an empty state with a "Clear all filters" button.
- **Overloaded (250):** the 50 originals plus 4 generated batches. Generated jobs get new unique IDs (original number + 100 per batch), a "· v2…v5" title suffix, and rotated status, priority, owners and due dates taken from other real records. Client, brand and type stay as in the source job. Generation is deterministic, so every load is identical.

KPIs, the status bar, the attention panel, filters and search all recompute from whichever dataset is shown. "Today" is `2026-11-20` from the JSON, and done jobs are never overdue.

## Technology

HTML, CSS and vanilla JavaScript (ES modules). Inline SVG icons (Lucide style), Inter font. No build step, no dependencies. Light and dark themes follow the OS on first visit and are remembered in `localStorage`.

## Added fields

None are added to the JSON. Derived values (overdue, due today, attention score) are calculated in the browser.

## How AI tools were used

AI tools were used to assist with interface exploration, implementation, and debugging. All generated code and design decisions were reviewed and tested against the original assignment requirements and dataset.

## The data

- `data/work-items.json`: `today` (treat this as the current date) and the 50 `items`. Each has `id`, `title`, `client`, `brand`, `type`, `status` (`todo`, `in_progress`, `client_review`, `blocked`, `done`), `priority` (`low`, `normal`, `high`, `urgent`), `owners` (initials) and `due` (YYYY-MM-DD).
- `data/people-and-clients.json`: who the initials belong to, and each client's brands.

You may add fields if your design needs them; say which and why.

## How to submit

1. Click **Use this template** (or fork) to make your own copy, and work there. Please don't open pull requests against this repo.
2. Commit as you go: we read your commit history to see how the design changed.
3. Deploy it (Vercel, Netlify or GitHub Pages) and send us:
   - the link to your repo
   - the live link
   - a short note (max 1 page): your 3 questions, and what you removed, grouped and moved, and why.

## What we look at

- **Clarity and hierarchy:** the 3 questions are answerable at a glance; late work is obvious without reading.
- **What you cut or grouped, and why:** clear reasons tied to what the person needs.
- **Built page quality:** the live link works on phone and laptop, with real data and both themes.
- **States and real data:** empty and overloaded states handled well.
- **Consistency:** the same spacing, type sizes and colours throughout.
