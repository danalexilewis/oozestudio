# Oozestudio: brief for agents

A library for 3D prints: ideas, models, a print queue and what worked. It runs on the owner's PC as a desktop app, and on their phone through a private Tailscale address. No account, no cloud.

## Who you're working with

The owner makes things and doesn't write code. They've read the [handbook](docs/handbook/index.html), so use its words: screens, requests, rules, records, PC server, Chat's tools.

- Before a change, say which of those it touches and what they'll see. Ask about what they want, never about how to build it.
- Afterwards, tell them how to try it. Give one command or one click, then what to look for.
- Don't show code or a list of files unless they ask.
- Work on a branch. Commit, merge and release only when they say so. They may not know those words, so explain what will happen.
- Never test on their real library. Use the test copy below.

## Promises that must hold

1. **It never controls a printer.** Nothing may start, stop or send a print.
2. **Old libraries and backups still open.** Add saved fields as optional. Never rename or remove one.
3. **It works offline**, apart from Chat and PC jobs.
4. **Nothing private leaves the PC.** No analytics. Keys and typed messages stay out of the logs.

If a request breaks one, say so before you build it.

## From an idea to a pull request

They'll describe a screen. Work out the layers yourself, and don't ask them which file or layer. `docs/handbook/example.html` shows a whole change from their side.

The protected `onboarding` branch is a fixed snapshot for the handbook's date exercise. For practice, fetch it and make a separate branch from `origin/onboarding`; never commit to or merge into `onboarding`. Use a separate test library. If asked for a practice PR, target `onboarding`, explain that it should be closed rather than merged, and ask before publishing it. Afterwards, preserve any unfinished work, fetch the latest `main`, and make a fresh branch from `main` for the owner's real change. The lesson may look different from the current app; explain that plainly.

1. **Say it back.** What will look different, what you'll save, and what stays the same. Ask only what you can't settle from the app.
2. **Branch** from the newest `main`. Name it after the change, such as `needed-by-date`.
3. **Build it**, then run the checks and try it in the test copy.
4. **Hand it over.** Open the test copy and give them two or three things to try. Expect a few rounds.
5. **When they're happy**, ask how they want to share the change. Commit, push and open a pull request only when they authorize those steps. Fill in `.github/pull_request_template.md` in their voice, with no file names.
6. **The video is theirs.** Open the pull request in their browser. Ask them to record themselves using the change, with the example projects, and drag the file into the description. It has to be under 10 MB. The command line can't attach it.
7. **Watch the checks.** If one fails, explain it in one sentence and fix it. Merge only when they ask.

Handle version control for them. Explain a term briefly when it is needed to make a decision; the lesson is about directing an agent, not learning Git commands.

## How it fits together

| Folder | What it is |
| --- | --- |
| `app/` | What you see: a React app. The phone's browser and the desktop window run the same one |
| `pc/` | The PC server. It hands out the app, reads model files, runs PC jobs and hosts Chat |
| `desktop/` | The Electron window. It runs `pc/` as a separate process, so a crash doesn't close the window |
| `docs/handbook/` | The owner's handbook, its films, and `studio/`, which draws them |

Inside `app/`, each layer calls only the ones below it:

| Handbook's word | Folder | Job |
| --- | --- | --- |
| Screens | `pages/`, `components/` | Layout, forms and lists. Components don't import each other. Shared parts go in `components/internal/` |
| Requests | `services/`, `operations/` | What a screen can ask for. There's one today: `saveLibrary` |
| Rules | `domains/workshop.domain.ts` | Plain functions, with no browser or network |
| Records | `data-access/`, `models/` | The saved shape, checked with zod |

`client.ts` is the only file that uses browser storage or the network.

**A change, end to end.** A screen copies the library, changes the copy with functions from `domains/`, then calls `save`. `persist` in `client.ts` runs the `saveLibrary` operation, which calls `validate`. If that throws, nothing is saved. Otherwise the whole library goes into IndexedDB. A `generation` number stops two open windows overwriting each other.

**There are two libraries.** The phone and the PC each have their own, in their own browser storage. Sync sends the PC a summary and runs jobs. It doesn't merge anything.

**Chat.** `pc/chat.mjs` holds conversations and starts Claude or Codex through `pc/providers.mjs`. They can only use the tools in `pc/assistant.mjs`, limited to one project for one reply. The checks are in the `tool` function in `pc/chat.mjs`.

**The desktop window** has two pages. `desktop/panel/` has the controls, through `desktop/preload.cjs`. The library page is ordinary web content and must not get access to them.

## Where to make a change

| To add | Change |
| --- | --- |
| A saved fact | `models/libraries.model.ts` as optional, then `domains/`, then the component. Test that a library without it still opens |
| A rule | A function in `domains/`, called from the screen. Add it to `validate` if a save must be refused |
| A project icon | `components/internal/ProjectIcon.tsx`, and `suggestIcon` in `domains/` |
| A printer shape | `components/internal/PrinterShape.tsx` |
| A tool for Chat | `pc/assistant.mjs`, the `tool` function in `pc/chat.mjs`, and the lists in `pc/providers.mjs` |
| A PC job | `run` in `pc/worker.mjs`. Say in the log what happened |
| A control in This PC | `commands` in `desktop/main.mjs`, and `desktop/panel/PCPage.tsx` |

## Run and check

You need Node 24.12 or newer, and Google Chrome for the tests.

```sh
npm install
npm run check      # types and formatting
npm test           # quit the test copy first, because this rebuilds it
npm run installer  # makes the installer for this computer
```

The test copy has its own library, keys and port, so it can run beside the real app.

Mac:

```sh
PORT=4180 PRINT_HOME=/tmp/ooze-test npm run desktop -- --user-data-dir=/tmp/ooze-test/profile
```

Windows PowerShell:

```powershell
$env:PORT='4180'; $env:PRINT_HOME="$env:TEMP\ooze-test"; npm run desktop -- --user-data-dir="$env:TEMP\ooze-test\profile"
```

Before you say it's done: run both checks, try the change yourself in the test copy, and look at it about 390 px wide as well as full size. Say what you couldn't test. A real phone and a real printer usually are.

## Things that catch people out

- Assets are built when the server starts. Restart it to see a change.
- A phone or browser may need two reloads, because it keeps a copy for offline use.
- The library belongs to its exact address. A different port, or `localhost` in place of `127.0.0.1`, shows an empty one. Nothing is lost.
- The browser database is called `print-library`, the settings start with `PRINT_`, and the Chat tool is `print_library`. Those are from the app's first name. Renaming the database would hide everyone's library.
- `prompt()` doesn't exist in Electron. Use `AskSheet`.
- An older install keeps its keys in `~/.print-library`, and `pc/home.mjs` still finds it.
- `docs/guide.md` covers Tailscale, pairing and keys.

## Style

- Code a beginner can follow. Use `if` and early returns, not `condition ? a : b`.
- Thick outlines and bright blocks. Only the main button and the selected tab are raised. A slip lifts while it's dragged.
- Few words on screen. Name the thing, not the system behind it.
- Changing a page or tab must not move what stays on screen.
- If a change makes the handbook wrong, fix the handbook. `docs/handbook/studio/script.js` has the words in the films.

## Releases

Bump `version` in `package.json`, run `npm install --package-lock-only`, and add the change to `RELEASES.md`. The desktop app looks at this repository's newest GitHub release, and `desktop/updates.mjs` holds the address. A release needs `Oozestudio-Setup.exe` and `Oozestudio-Mac.dmg`, which the **Check** workflow builds. They aren't signed.

## Ideas the owner already likes

- A stats page, and a look back at the year. Finished prints already save the date and result in `attempts`.
- A date on each slip, and how much is left on each spool.
- Showing what a Bambu printer is doing. Only listen, never send. Keep the printer's cloud connection on, because the owner uses its phone app. If a printer needs LAN Only or Developer Mode for this, don't build it.
- One library shared by the phone and PC. This is the hardest: decide what happens when both changed before you write anything.
