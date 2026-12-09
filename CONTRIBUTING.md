# Contributing to Tinker

Tinker takes contributions through GitHub issues. Please open an issue before you
write code, so the change can be agreed before anyone spends time on it.

## 1. Open an issue

Open an issue at <https://github.com/ducthang-vu/tinker/issues> and say:

- what the problem is, or what you want Tinker to do, with a small example if you can;
- why it matters;
- what you would change, if you already have an idea.

Check [IMPROVEMENTS.md](IMPROVEMENTS.md) first. It lists known gaps and planned work,
and a gap listed there may already have an issue.

Questions, support requests and ideas that are not yet a concrete change belong in
issues too.

## 2. Open a pull request for an accepted issue

Pull requests are for issues that have been accepted. Link the issue in the pull
request description, for example `Closes #123`, and fill in the pull request template.

Before you open the pull request:

- rebase your branch onto the latest `main`;
- run the checks: `npm run lint`, `npm run typecheck`, `npm run build`, `npm test`,
  and `npm run coverage`, which must stay at 100% lines and branches;
- regenerate the repo maps and the API reference if you changed exports or imports:
  `npm run repo-map -- --format markdown` and `npm run docs:api`.

Read [CONVENTIONS.md](CONVENTIONS.md) before you write code, and [AGENTS.md](AGENTS.md)
if you use an AI agent. The same rules apply to every contribution, whoever or whatever
wrote it.

## What is not accepted

Pull requests without an accepted issue, and changes pushed directly to `main`, are not
merged. Please open the issue instead.
