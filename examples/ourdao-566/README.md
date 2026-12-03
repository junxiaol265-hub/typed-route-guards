# OurDAO #566 — Route Guard Regression

Independent portfolio exercise based on [OurDAO issue #566](https://github.com/ourdao/ourdao-frontend/issues/566). This is a local implementation and regression suite. The upstream issue was completed separately through [PR #664](https://github.com/ourdao/ourdao-frontend/pull/664).

A membership redirect that pushes a new history entry leaves the guarded page behind it. Pressing Back revisits that page and triggers the redirect again. Replacing the history entry lets Back reach the page the visitor was on before entering the guard.

## Change

`fix.patch` changes the navigation method in both guard effects. The destinations, effect dependencies and guard decisions are preserved. The source is extracted from [the upstream pre-merge base](https://github.com/ourdao/ourdao-frontend/blob/fbb0543fc41f615de193652a42afee1fed7999bd/src/hooks/useRequireMember.ts) and carries the original MIT license.

## Reproduce the verification

From this directory, run on Node.js 24:

```sh
node --experimental-vm-modules --test guards.test.mjs
```

The suite executes the extracted TypeScript hook with React effects and Next navigation mocked. It checks replacement destinations, absence of push calls, and the previous entry in simulated browser history. It also covers loading, membership errors, allowed members, custom destinations and membership bypass. The harness validates hook behavior in isolation. Full-app CI and a real browser run are outside this verification.

| Source version | Passed | Failed |
| --- | ---: | ---: |
| Original upstream source | 7 | 4 |
| Patched source | 11 | 0 |

Both logs are included. To reproduce baseline behavior in a disposable copy, reverse the two replacements shown in `fix.patch` and run the same command again.
