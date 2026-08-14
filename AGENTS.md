# Local Development

- Always use Portly to start, stop, restart, inspect, or take over persistent local development servers for this repository. Do not launch persistent dev servers directly with `npm`, `pnpm`, `yarn`, `bun`, `vite`, `next`, or similar commands unless Portly itself is unavailable.
- Run `npm run lint` and `npm run qa:fast` before a full `npm run qa`. All verification stays local on the Mac Mini via Portly. Do not add GitHub Actions or any paid remote CI.

# Vector Roadmap Skills

- For Terra tasks in `ROADMAP-VECTORIEL.md`, use `$bezier-vector-core` from `skills/bezier-vector-core/SKILL.md`.
- For Luna tasks in `ROADMAP-VECTORIEL.md`, use `$bezier-vector-delivery` from `skills/bezier-vector-delivery/SKILL.md`.
- Use both skills when a ticket changes numerical geometry and also ships user-facing UI, documentation, performance coverage, or QA artifacts.

# Pedagogy Roadmap Skills

- For Terra tasks in `ROADMAP-PEDAGOGIE.md`, use `$bezier-vector-core` from `skills/bezier-vector-core/SKILL.md`.
- For Luna tasks in `ROADMAP-PEDAGOGIE.md`, use `$bezier-vector-delivery` from `skills/bezier-vector-delivery/SKILL.md`.
- Use both skills when a ticket changes region geometry or Shape Builder arrangement and also ships a course chapter, academy lab, or QA artifacts.
