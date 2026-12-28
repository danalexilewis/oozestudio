# Working on the code

```sh
npm install
npm run desktop  # the desktop app. Quit and run it again to see a change
npm start        # only the server, at http://127.0.0.1:4178
npm run check    # types and formatting
npm test         # needs Google Chrome
npm run installer # builds the installer for this computer, in desktop/dist/release
npm run package  # builds pc/dist/Oozestudio.zip, which needs Node
```

- `app/` is what you see: a React app that saves to the browser.
- `pc/` is the program that serves it, reads model files and hosts chat.
- `desktop/` is the Electron window around both. It runs `pc/` in a separate process, so the window still works if the server stops.

The library page in the desktop app is ordinary web content with no special access. Only the panel in `desktop/panel/` can start, stop or read logs, through `desktop/preload.cjs`. Don't use `prompt()` in `app/`: it doesn't exist in Electron. Use `AskSheet`.

The app is in layers, and each calls only the ones below it:

| Folder in `app/` | What goes there |
| --- | --- |
| `pages/` | The layout of a screen |
| `components/` | Forms, lists and controls. Parts that several share are in `internal/` |
| `services/`, `operations/` | The requests a screen can make, and their steps |
| `domains/` | Rules, as plain functions |
| `data-access/`, `models/` | Saving records, and their shape |

Only `client.ts` uses browser storage or the network.

Please keep these true:

- **It never controls a printer.**
- **Old libraries and backups still open.** Add a field as optional.
- **It works offline**, apart from chat and the PC jobs.
- Write code a beginner can follow. Use `if` instead of `condition ? a : b`.
