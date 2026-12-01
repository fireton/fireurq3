# TypeScript Migration Checklist

This document tracks the work required to make the TypeScript/web stack the
only implementation of FireURQ3 and safely remove the legacy C# projects.

## Completion rule

C# can be removed when all items marked **required before deletion** are either:

- completed (`[x]`), or
- explicitly rejected as out of scope and recorded in the decision log.

An unchecked optional item does not block C# removal. An unchecked required
item does.

## 1. Confirmed TypeScript baseline

- [x] Lexer with DOS-style line continuation and diagnostics.
- [x] Parser with labels, command chains, raw print/button tails, and recovery.
- [x] AST and AST-to-IR compiler.
- [x] Deterministic VM stepping and instruction limits.
- [x] Assignments, `instr`, `if`, `goto`, `proc`, and `end`.
- [x] `p`, `pln`, `print`, `println`, and `btn`.
- [x] `perkill`, `invkill`, `inv+`, and `inv-`.
- [x] Case-insensitive variables, inventory, and labels.
- [x] `inv_<item>` read/write bridge and bare inventory identifier fallback.
- [x] `use_...` label resolution and proc-like return flow.
- [x] Runtime interpolation, including nesting, `#%name$`, `#$`, `#/$`, and
  `##NN$`.
- [x] UTF-8, CP1251, CP866, and KOI8-R quest decoding.
- [x] Permissive and strict unsupported-command diagnostics.
- [x] Scenario harness and Hamster quest walkthrough coverage.
- [x] Banana 4 scenario and reachable-state coverage.
- [x] Browser quest loading from a URL, library path, or local file.
- [x] Basic TypeScript player session, transcript, choices, and letterboxed
  viewport.
- [x] React/PixiJS web-player shell.
- [x] Current TypeScript tests, typecheck, and production build pass.

## 2. Dynamic command execution — required before deletion

Interpolation may assemble one complete command. Structural `if` / `then` /
`else`, `&` chain boundaries, and labels must be present in the original source
and cannot be synthesized by interpolation.

The execution unit is a leaf command selected after DOS `_` continuation lines
have been merged and the literal `&` and `if` / `then` / `else` structure has
been identified. The entire leaf command is expanded at runtime, including its
command name, assignment target, arguments, and nested interpolations.

### Language pipeline

- [ ] Merge DOS `_` physical continuation lines before identifying command
  boundaries.
- [ ] Preserve literal structural `if` branches and `&` command boundaries
  before runtime expansion.
- [ ] Represent every leaf command as a complete runtime command template, not
  as a fixed opcode with only selected templated operands.
- [ ] Permit direct compilation of interpolation-free commands only as a
  behavior-preserving optimization of the same execution model.
- [ ] Expand the complete selected command template at execution time.
- [ ] Expand nested interpolations inner-to-outer until none remain or the
  safety cap is reached.
- [ ] Parse an outer interpolation expression only after its nested content has
  been materialized.
- [ ] Parse the expanded result as exactly one command.
- [ ] Execute every currently supported command through the dynamic path.
- [ ] Preserve deterministic instruction accounting and VM state transitions.
- [ ] Report dynamic parse and rejection diagnostics with stable codes and
  useful source spans.
- [ ] Reject a dynamically synthesized `if` / `then` / `else` structure.
- [ ] Reject a dynamically synthesized `&` command chain.
- [ ] Reject a dynamically synthesized label.
- [ ] Apply the existing interpolation expansion safety cap.

### Required behavior tests

- [ ] A complete assignment assembled from interpolation executes.
- [ ] An interpolated assignment target executes, for example
  `#%variable_name$ = 10`.
- [ ] An interpolated command name executes, for example
  `#%inventory_operator$ 2, Apple`.
- [ ] A command assembled through nested interpolations executes.
- [ ] Dynamically assembled `p`, `pln`, `btn`, `goto`, `proc`, and `end`
  execute correctly.
- [ ] Dynamically assembled `perkill`, `invkill`, `inv+`, and `inv-` execute
  correctly.
- [ ] A dynamic command inside a literal `if` branch executes.
- [ ] Each dynamic command inside a literal `&` chain executes independently.
- [ ] Synthesized `if`, command chains, and labels are rejected without partial
  execution.
- [ ] Invalid expanded text produces a diagnostic and deterministic no-op.
- [ ] Strict/permissive unknown-command policy also applies after expansion.
- [ ] Dynamic execution respects use-label return and choice-wait states.

### Public runtime API

- [ ] Expose a TypeScript API equivalent to executing one already expanded
  command.
- [ ] Expose a TypeScript API equivalent to expanding and executing one command
  template.
- [ ] Document when normal compiled execution and the public dynamic API use the
  same restricted executor.

## 3. Core regression parity — required before deletion

Port or replace the remaining meaningful C# regression tests. The TypeScript
test does not need to copy the C# implementation structure, but it must preserve
the asserted behavior.

- [ ] Port all dynamic-execution cases from `DynamicExecutionTests.cs` and
  extend them for complete command assembly.
- [ ] Port the proc/end case where buttons created inside a proc must not cause
  an early wait.
- [ ] Port direct arbitrary `InvokeUseLabel` coverage.
- [ ] Port VM continuation across unsupported commands as no-ops.
- [ ] Add focused loader tests for explicit and automatic CP1251, CP866,
  KOI8-R, UTF-8, BOM handling, and unsupported encodings.
- [ ] Replace the C# AST and IR golden tests with TypeScript golden or focused
  structural assertions.
- [ ] Verify parser diagnostic parity for strict `%...` macro-like lines.
- [ ] Add a shared conformance fixture format covering source, output,
  variables, inventory, buttons, status, and diagnostics.
- [ ] Run representative conformance fixtures against both implementations
  before deleting the C# baseline.

## 4. Player compatibility decisions — required before deletion

Each subsection must be either implemented or explicitly rejected in the
decision log. The old implementation should not disappear by accident.

### Legacy rich text and links

- [ ] Decide whether `[[caption|target]]` links remain supported.
- [ ] Decide whether `!local` proc links remain supported.
- [ ] Decide whether `%menu` links remain supported.
- [ ] If retained, port rich-run types and the legacy rich-text parser.
- [ ] If retained, add link activation to the TypeScript player session.
- [ ] If retained, render and test links in the web player.

### Legacy skins

- [ ] Decide whether quest-local `skin.xml` remains supported.
- [ ] Decide whether quest-local `skin.json` remains supported.
- [ ] Decide whether the built-in default skin remains a runtime asset or is
  replaced by the web player's fixed design system.
- [ ] If retained, port the required skin schema, resource resolution, and
  fallback order.
- [ ] If retained, make the player use skin-defined virtual viewport dimensions.
- [ ] If retained, port the meaningful skin provider and fallback tests.

### Player-session parity

- [ ] Add a test script and test runner for `@fireurq/player`.
- [ ] Port tests for initial advance, choice exposure, choice echo, choice
  clearing, and instruction-limit reporting.
- [ ] Test viewport coordinate mapping and rejection of letterbox bars.
- [ ] Expose and test inventory/use actions required by the web UI.
- [ ] Decide whether keyboard choice navigation is required in the web player.
- [ ] Decide whether automatic transcript scrolling is required.

## 5. Features intentionally not transferred unless reconsidered

These are platform-specific implementations rather than required runtime
semantics. They do not block C# deletion once the decisions are recorded.

- [ ] Record that the MonoGame renderer is replaced by React/PixiJS.
- [ ] Record that the native desktop file picker is replaced by browser file
  loading and drag-and-drop.
- [ ] Record that MonoGame font management, hit maps, and input mapping are not
  being ported directly.
- [ ] Record that the old C# CLI is replaced by the TypeScript quest diagnoser.
- [ ] Decide whether macOS desktop packaging remains a product requirement; if
  so, create a separate web-wrapper packaging plan.
- [ ] Decide whether `CompatibilityProfile` needs a TypeScript equivalent or
  should be removed until profiles have defined behavioral differences.

## 6. Documentation and package cleanup — required before deletion

- [ ] Update `coreMigrationStatus` so it describes the completed core rather
  than the initial executable slice.
- [ ] Update `playerMigrationStatus` so it no longer lists already completed
  session and PixiJS work as future work.
- [ ] Update `web/README.md` from a planned-workspace description to current
  build, test, and architecture instructions.
- [ ] Update the root README to describe TypeScript as the sole implementation.
- [ ] Remove C# build, test, runner, and MonoGame instructions from README.
- [ ] Review `docs/Spec.md` against the completed TypeScript behavior.
- [ ] Mark obsolete MonoGame/C# design documents as historical or remove them.
- [ ] Decide whether the `web/` workspace remains nested or moves to the
  repository root. This layout decision does not otherwise block C# deletion.
- [ ] Ensure every maintained TypeScript package participates in root
  typecheck/test/build commands.

## 7. C# removal gate — required before deletion

- [ ] All required items above are completed or explicitly rejected in the
  decision log.
- [ ] `pnpm test` passes from the TypeScript workspace.
- [ ] `pnpm typecheck` passes from the TypeScript workspace.
- [ ] `pnpm build` passes from the TypeScript workspace.
- [ ] Hamster scenario tests pass.
- [ ] Banana 4 scenario and comprehensive tests pass.
- [ ] A manual browser smoke test can load a local quest, display its transcript,
  and complete at least one choice transition.
- [ ] No maintained script, document, or CI configuration references a C#
  project that is about to be removed.
- [ ] Review the deletion diff before committing it.

## 8. C# removal

- [ ] Remove `src/Urql.Core`.
- [ ] Remove `src/Urql.Player.Compat`.
- [ ] Remove `src/Urql.Runner`.
- [ ] Remove `src/Urql.Runner.MonoGame`.
- [ ] Remove `tests/Urql.Core.Tests` after all retained cases exist in TS.
- [ ] Remove `FireURQ3.sln` and `FireURQ3.sln.DotSettings`.
- [ ] Remove `Directory.Build.props` if no .NET project remains.
- [ ] Remove obsolete .NET/macOS packaging scripts.
- [ ] Search the repository for `.cs`, `.csproj`, `.sln`, `dotnet`, `MonoGame`,
  and old project paths; resolve every maintained reference.
- [ ] Run the complete TypeScript verification suite after deletion.
- [ ] Commit C# removal separately from semantic implementation changes so the
  deletion remains easy to audit.

## 9. Decision log

Record deliberate scope decisions here before checking off a decision item.

| Date | Area | Decision | Reason |
| --- | --- | --- | --- |
| 2026-08-12 | Runtime | Interpolation may assemble any one supported command; it may not synthesize structural `if` / `then` / `else`, `&` chains, or labels. | Required language compatibility rule. |
| 2026-08-12 | Runtime pipeline | Merge DOS `_` continuations and identify literal `&` and `if` / `then` / `else` structure first; then expand the complete selected leaf command, including nested interpolations, before parsing and executing it. | Defines the exact command execution unit and expansion order. |
