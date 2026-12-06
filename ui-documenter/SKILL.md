---
name: ui-documenter
description: >
  Use this skill whenever the user wants to document a page or set of pages from their locally running web app.
  Triggers include: "document this page", "screenshot and describe the UI", "make documentation for [page name]",
  "document the [products/dashboard/settings] page", "create UI docs", "take screenshots of my app", or any request
  to visually document, annotate, or explain what UI elements do on a locally hosted interface.
  Always use this skill when the user mentions a localhost URL, a custom local domain (like http://crmecg.test/), a port number, or a page name in the context of
  generating docs, screenshots, or UI descriptions — even if they don't use the word "skill".
---

# UI Documenter Skill

Generate a polished, user-facing HTML guide for one or more pages of a locally running web app.
The output is a **simple usage guide for end-users**, not a technical reference for developers.
It documents only the **page content** (filters, tables, forms, buttons, modals) — never the top navbar or left sidebar.

---

## Workflow

### Step 1 — Gather inputs

Ask the user for (if not already provided):
- The full URL(s) to document (e.g. `http://crmecg.test/products`)
- The **main component file** that covers the page logic (e.g. `resources/js/pages/Users.vue`)

If invoked from Claude Code terminal (recommended), Claude has direct filesystem access and can find and read source files automatically.
If the component is not provided, ask for it — reading source code is **mandatory** to document behavior correctly.

---

### Step 2 — Read source code FIRST (before any screenshots)

This is the most important step. Read code before looking at the browser.

**From Claude Code terminal** (preferred):
```bash
# Find the main component
cat resources/js/pages/Users.vue

# Find and read all child components imported by the main component
grep -r "import" resources/js/pages/Users.vue   # list imports
cat resources/js/components/UserFilters.vue
cat resources/js/components/UserTable.vue
# ... recurse into children until all visible UI is covered
```

**From claude.ai** (fallback): ask the user to paste the component files or give their paths.

**What to extract from code:**
- Every filter: what data field it targets, what values it accepts, what API param it sends
- Every button: what action it triggers (API call, modal open, route change, state toggle)
- Every table column: what it displays and whether it is sortable/clickable
- Every modal or drawer: when it opens, what form fields it has, what it submits
- Permission-gated elements: which roles can see/use which actions
- API endpoints called: route, method, params
- Business rules: e.g. "Modifier is hidden for Responsable société", "Export only works when filters are applied"

Go deep into **child components** — the page component usually delegates most logic to children.
Never stop at the parent; trace every `<ComponentName />` usage and read those files too.

---

### Step 3 — Navigate and screenshot the page content only

Use `Claude in Chrome` tools:

1. `navigate` → go to the target URL
2. Wait for async data to load: `javascript_tool` → `await new Promise(r => setTimeout(r, 2000))`
3. `computer` → `screenshot` of the **content area only** (exclude top navbar and left sidebar)
   - Use `zoom` with a region that starts after the sidebar and below the top bar
4. `read_page` → accessibility tree to identify all interactive sections

**SKIP entirely**: top navbar/header bar, left sidebar navigation. Do not document, screenshot, or mention these.

Identify **content sections** only. Typical sections:
- Page title + toolbar (search bar, filter button, export button)
- Filter panel / drawer (if any)
- Main data table or list
- Action buttons per row
- Pagination
- FAB / quick-add button
- Any modals or drawers triggered by interactions

---

### Step 4 — Screenshot each content section

For each section identified in Step 3:

1. Scroll to bring it into view using `javascript_tool`:
```javascript
document.querySelector('.your-selector').scrollIntoView({ behavior: 'instant', block: 'start' });
```
2. `computer` → `zoom` with precise region coordinates to capture only that section
3. Label it clearly (e.g. "Barre de recherche", "Tableau des utilisateurs", "Panneau Filtres")

For interactive sections (modals, drawers, dropdowns): trigger them first, then screenshot:
```javascript
// e.g. open a drawer by clicking the filter button
document.querySelector('.filter-btn').click();
await new Promise(r => setTimeout(r, 400));
```

---

### Step 5 — Write user-facing descriptions

For each section, write **from the end user's perspective** — how to use it, not how it's built.

Rules:
- Write in simple, plain language (no API jargon, no component names, no code)
- Focus on: what does the user see, what can they do, what happens when they act
- Mention permissions naturally: "Only managers can edit this"
- Mention edge cases a user would care about: "If no results match your filters, the table shows an empty message"
- Do NOT say "this calls GET /api/users" — translate that into user terms: "The list updates automatically"
- Length: 2–4 sentences per section. Be concise.

Good example:
> "Use the search bar to quickly find a user by name or username. As you type, the list filters instantly. You can also click **Filtres** to narrow results by profile type or site."

Bad example:
> "This component calls loadCourtier via AJAX and stores the result in the filters state object."

---

### Step 6 — Design and generate the HTML documentation

Before writing any code, follow the **frontend-design skill** process:

**Design brief for this doc:**
- Audience: business end-users (not developers) of an insurance CRM
- Tone: clear, professional, modern — like Ant Design or Notion docs
- Layout: two-column — content on the left (max ~680px), sticky section nav on the **right** side (like Ant Design docs)
- Right-side nav: a fixed `<nav>` listing all section anchors, highlights the active section on scroll using IntersectionObserver
- No left sidebar in the doc (only the page content sections)

**Design token system (derive from ECG brand):**
```
Background:   #f8fafc  (off-white, light and airy)
Surface:      #ffffff  (section cards)
Border:       #e2e8f0  (subtle dividers)
Text primary: #0f172a  (near-black)
Text muted:   #64748b  (labels, captions)
Accent:       #4f46e5  (indigo — section anchor highlights, active nav item)
Accent soft:  #eef2ff  (badge backgrounds)
Font display: 'Inter', system-ui   (section titles)
Font body:    'Inter', system-ui   (descriptions)
Font mono:    'JetBrains Mono', monospace  (only for keyboard shortcuts if any)
```

**Layout (ASCII wireframe):**
```
┌──────────────────────────────────────┬───────────────────┐
│  Page title + intro paragraph        │  On this page     │
│                                      │  ─────────────    │
│  ┌──────────────────────────────┐    │  › Section 1      │
│  │ Section screenshot           │    │    Section 2      │
│  │                              │    │    Section 3      │
│  │ Section title                │    │    ...            │
│  │ User-facing description      │    │                   │
│  └──────────────────────────────┘    │                   │
│                                      │                   │
│  ┌──────────────────────────────┐    │                   │
│  │ Next section ...             │    │                   │
│  └──────────────────────────────┘    │                   │
└──────────────────────────────────────┴───────────────────┘
```

**Signature element**: a thin indigo left-border accent on each active nav item, and a soft indigo top-stripe on section cards — echoing Ant Design's precision while feeling distinctly ECG.

**HTML output rules:**
- Single self-contained file, no external dependencies (inline all CSS + JS)
- Embed screenshots as `data:image/jpeg;base64,...` — convert with `base64 -w 0 file.jpg`
- Right-side nav is `position: sticky; top: 2rem` inside a CSS grid layout
- Active nav section highlighted with IntersectionObserver
- Screenshots: `width: 100%; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 1px 6px rgba(0,0,0,.06)`
- Section cards: white background, `border-radius: 12px`, `box-shadow: 0 1px 4px rgba(0,0,0,.06)`, top border `3px solid #4f46e5`
- Page-level layout: `display: grid; grid-template-columns: 1fr 220px; gap: 3rem; max-width: 1100px`
- Save to: `/mnt/user-data/outputs/<page-name>-guide.html`

See `references/html-template.md` for the updated starter template.

---

### Step 7 — Multi-page documentation (optional)

If the user wants more than one page documented, repeat Steps 2–6 for each page.
Generate one HTML file per page. Ask if they want a combined index page.

---

## Running from Claude Code terminal (recommended workflow)

When the user invokes this skill from the Claude Code CLI in their project:

1. Claude reads source files directly from the filesystem — no need to paste code
2. Claude still needs Chrome extension for screenshots — confirm the extension is active
3. Suggested invocation:
   > "Document the users page at http://crmecg.test/manage/users — main component is resources/js/pages/ManageUsers.vue"

Claude will:
- Read `ManageUsers.vue` and all its child components automatically
- Open Chrome, screenshot the content area
- Generate the HTML guide

---

## Tips & edge cases

- **Login wall**: Ask the user to log in manually in Chrome first, then re-run
- **Async data**: Always wait 2s after navigation before screenshotting
- **Modals**: Click to open them, screenshot them, then close before moving to next section
- **Permission differences**: If code shows role-gated buttons, describe this in user terms ("Only admins see this button")
- **Code not found**: Screenshot-only mode — describe visually, note that code was not available for that section
- **Never document**: top navbar, breadcrumbs bar, left sidebar, footer — these are shell/layout, not page content

---

## Output checklist

Before presenting the file, verify:
- [ ] Top navbar and left sidebar are NOT documented
- [ ] Main component AND all child components were read
- [ ] Every content section has a screenshot
- [ ] All descriptions are written for end users (no code/API jargon)
- [ ] Right-side navigation lists all sections with active-state highlighting
- [ ] Screenshots are embedded as base64
- [ ] File saved to `/mnt/user-data/outputs/`
