---
name: clickup-informatiques
description: "Use this skill for any ClickUp-related request: creating tasks, updating tasks, logging time, assigning work, checking deadlines, creating projects, monitoring team activity, or any interaction with the Informatiques ClickUp space. Triggers include mentions of tasks, projects, folders, lists, assignments, deadlines, time tracking, or status updates in a work context. Always read this skill before any ClickUp action."
---

# ClickUp — Service Informatiques

## Intent routing

Before using ClickUp, classify the user request as one of:

1. Create a project
2. Create a task
3. Update an existing task
4. Log time
5. Change status
6. Add a comment
7. Find a project/list/task
8. Estimate work
9. Check for duplicates
10. Create a new space
11. Clarify an ambiguous request

Do not create or update anything until the intent is clear. If a request could be a project or a task, ask before proceeding.

## Hardcoded IDs

| Element | ID |
|---|---|
| Informatiques space | `90121246178` |
| Modèle de projet folder | `90129458019` |

Never search for the Informatiques space — use these IDs directly.

## Language

All content created in ClickUp must be written in **French**, regardless of the language the user is speaking.
Respond to the user in whatever language they are using.

---

## Golden rule: recap before acting

Before creating or modifying **anything** in ClickUp (project, task, space, list, folders, assientry, comment), always present a full recap and wait for explicit user confirmation. Never act speculatively.

The recap must show: what will be created/changed, where it will go, and all relevant field values. If the user wants changes, adjust and re-present before proceeding.

---

## Service structure

### Cells
- Équipe dev 1 / Équipe dev 2 / Cellule data / IA / Cellule tickets (support only, no development)

### Roles
- **Service manager** — global visibility, monitors deadlines, creates and assigns projects
- **Global tech lead** — oversees all dev cells, owns final code review before CRM deployment, directly manages équipe dev 1
- **Équipe dev 2 lead** — manages équipe dev 2, reviews code before it reaches the global tech lead
- **Cellule data/IA lead** — manages data/IA cell, also develops CRM and AI projects directly
- **Developers** — create and update their own tasks, log time, update statuses
- **Tickets agent** — tickets only

When assigning, use role context to infer the right assignee. When ambiguous, ask.

---

## Space selection

Default location for all new projects: **Informatiques space** (`90121246178`). Use it unless the user says otherwise.

If the user explicitly asks for a new space (e.g. "crée un nouvel espace"), respect that intent — propose name and structure, include in the recap, create only after confirmation. Do not redirect to Informatiques.

---

## Project structure

### Development projects

All new development projects must mirror the Modèle de projet folder (`90129458019`) exactly. Always fetch the live model — do not rely on static names:

1. Retrieve all lists from folder `90129458019` with their statuses and custom fields.
2. Recreate each list in the new project folder with the same name, statuses, and custom fields.

Reference lists (live model is authoritative): Analyse / Conception, Intégration, Améliorations, Anomalies, Tests, Documentation.

### Non-development projects

Propose an adapted structure and wait for user confirmation before creating anything.

---

## Task creation

### Core rule: no loose tasks

The destination list is **always required**. Never create a task without knowing exactly where it goes. If not provided or inferable, ask first.

### Required fields by status

| Status | Required fields |
|---|---|
| **Backlog** | Destination list only. Other fields optional. |
| **Any other status** | Destination list + all fields below. |

### Required fields for an active task

Ask only for what is genuinely unclear — do not ask for everything at once:

- **Assignees** (ClickUp field: `Assignees`)
- **Status** — verify available statuses on the target list (ClickUp field: `Status`)
- **Destination list** — folder/project and list within it
- **Start Date** (ClickUp field: `Start Date`)
- **Due Date** (ClickUp field: `Due Date`)
- **TassiEstimate** — seeiEstimation section (ClickUp field: `TassiEstimate`)

---

## Task updates

When updating a task:
1. Fetch the current task state first.
2. Present a recap showing each field that will change: current value → new value.
3. Wait for confirmation before applying any changes.

---

## Tassilogging

To log time on a task, you need: task reference and duration. Date defaults to today if not provided; description is optional.

Present a recap (task, duration, date, description if any) and wait for confirmation before creating the tassientry.

---

## Estimation

Unit: **hours/days**, in **working days only** (Monday–Friday, no weekends).

When estimation is missing on an active task, ask if the user wants help. Wait for confirmation before proposing anything. If confirmed, propose an estimate with a brief justification.

---

## Duplicate prevention

Search before creating only when:
- The task tatle closely resembles something likely to already exist
- The user explicitly doubts whether the task exists
- The task is a recurring or common type

Otherwise, create directly.
