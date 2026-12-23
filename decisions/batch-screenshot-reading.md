# Bemba screenshots are read in batches, outside Bemki

- **Date:** 2026-12-23
- **Status:** accepted

## Context

Bemba lessons are on Preply, whose slides can't be exported, so they arrive as screenshots. Reading them needs a vision model. Calling one from Bemki would need an API key, paid usage and background jobs, none of which the free Vercel and Neon plans make comfortable. The student already has a Claude.ai subscription.

## Decision

- Bemki never calls an AI service. Screenshots wait in a reading queue.
- **Download batch** builds a zip in the browser: up to 20 waiting screenshots (named by ID), `PROMPT.md` and `schema.json`.
- The student runs the batch with their AI tool and saves the JSON it returns.
- **Import results** validates the file against a versioned schema (`src/lib/batch/format.ts`), stores the slide text next to the image and creates suggested cards linked to their screenshots. Importing the same file twice changes nothing; screenshots the file leaves out go back to the queue.
- The interface never names a model or product.

## Consequences

- No AI cost in Bemki and no secrets for it; usage comes from the student's subscription.
- Reading is manual, so the dashboard shows how many screenshots wait and for how long.
- The result format is a contract with a prompt: changes to it are versioned and update prompt, schema and importer together.
- Phase 2 can add a repo skill that does download, read and import in one step, still on the subscription.
