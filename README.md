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

1. Download **Oozestudio-Setup.exe** for Windows, or **Oozestudio-Mac.dmg** for a Mac with an Apple chip, from the [latest release](https://github.com/danalexilewis/oozestudio/releases/latest).
2. Open it. The program isn't signed yet, so your computer will warn you. On Windows, choose **More info → Run anyway**. On a Mac, open it once, then choose **Open Anyway** under **System Settings → Privacy & Security**.
3. Your library starts empty. Tap **New idea**, or **See examples** to look around first.

<img src="docs/images/desktop.png" alt="The This PC page, showing that Oozestudio is running, with buttons to stop and restart it and a QR code for a phone" width="560">

**This PC** (**This Mac** on a Mac) starts and stops the server your phone uses. **Logs** shows what happened. Closing the window leaves Oozestudio running by the clock, or in the menu bar on a Mac. Choose **Quit** there to stop it.

Coming from the browser version? [Bring your library with you](docs/guide.md#move-from-the-browser-version).

## Your files stay yours

There's no account, tracking or cloud. Your library is saved in the desktop app or the browser you use, so a phone and a PC each have their own. Make a backup under **Settings → Export backup**.

Once a day, the desktop app asks GitHub whether there's a newer version. Logs stay on your PC for 30 days, and leave out your keys and what you type.

Chat is optional. It uses Codex or Claude on your PC, and sends what you type and the project details it needs to that provider.

## Status

This is an early version. It hasn't had much time on real phones yet.

## More

- [How it works](docs/tour/index.html): a tour with short films, for people who don't write code. Download the repository to watch it
- [Guide](docs/guide.md): phones, chat, the 3D viewer and other settings
- [Releases](RELEASES.md): what changed
- [Working on the code](CONTRIBUTING.md), and the [brief for agents](AGENTS.md)

[Apache 2.0](LICENSE). Not connected with any printer maker.
