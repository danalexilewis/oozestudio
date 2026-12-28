<img src="pc/icon.svg" alt="" width="96">

# Oozestudio

Keep your 3D print ideas, models and print queue in one cheerful place. It runs on your own PC, and works on your phone too.

<img src="docs/images/library.png" alt="My library, with four pinned icons above a list of projects" width="250"> <img src="docs/images/queue.png" alt="The queue, with two printers and a stack of order slips" width="250"> <img src="docs/images/idea.png" alt="A new idea, with a hook icon suggested from its name" width="250">

- **Save an idea with only a name.** Add the model, size, photo or link when you have them.
- **Queue prints as order slips.** Drag one to move it, or tap to send it to the top.
- **Say what's in each printer.** Oozestudio marks the slips that need a filament change, and can group the queue to save some.
- **Look at STL, OBJ and 3MF models in 3D**, even offline.
- **Remember what worked.** Every print keeps its settings, result and photo.

It never controls your printer. You slice and start prints the way you do now.

## Get started

You need [Node.js](https://nodejs.org) 24.12 or newer.

```sh
git clone https://github.com/danalexilewis/oozestudio.git
cd oozestudio
npm install
npm start
```

Open http://127.0.0.1:4178. Your library starts empty. Tap **New idea**, or **See examples** to look around first.

To use your own folder of models, run `npm start -- "C:\Models"`. To use it from your phone, see [Start on the PC](docs/guide.md#start-on-the-pc).

## Your files stay yours

There's no account, tracking or cloud. Your library is saved in the browser you use, so a phone and a PC each have their own. Make a backup under **Settings → Export backup** before you clear your browser.

Chat is optional. It uses Codex or Claude on your PC, and sends what you type and the project details it needs to that provider.

## Status

This is an early version, tested mostly in Chrome. It hasn't had much time on real phones yet. A desktop app with a start button, so you don't need a terminal, is planned.

## More

- [Guide](docs/guide.md): phones, chat, the 3D viewer and other settings
- [Releases](RELEASES.md): what changed
- [Working on the code](CONTRIBUTING.md)

[Apache 2.0](LICENSE). Not connected with any printer maker.
