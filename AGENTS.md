# Repository guidance

## Test organization

- `npm test` runs `node --test tests/*.test.cjs`. Every `*.test.cjs` file directly inside `tests/` is included by this command; verify new tests by running `npm test` rather than assuming the files are undiscovered.
- Add tests for an existing concern to its existing test file (for example, voting/deck behavior belongs in `tests/decks.test.cjs`). Do not create a new test file just to keep a small group of tests separate or to mirror an implementation file.
- Create a new `tests/<concern>.test.cjs` file only when it represents a distinct test concern or needs an independent setup/isolation boundary that would make keeping it in an existing file materially less clear or reliable. State that reason in the task or change description.
- Keep test filenames inside `tests/` and matching `*.test.cjs` so `npm test` discovers them. After adding or moving tests, run `npm test` and confirm the new cases appear in its output.
