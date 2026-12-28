# Working on the code

```sh
npm install
npm start        # http://127.0.0.1:4178. Restart it to see a change
npm run check    # types and formatting
npm test         # needs Google Chrome
npm run package  # builds pc/dist/Oozestudio.zip
```

- `app/` is what you see: a React app that saves to the browser.
- `pc/` is the program that serves it, reads model files and hosts chat.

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
