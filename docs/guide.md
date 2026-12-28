# Oozestudio guide

How to set up each part, and what it does with your files. For a quick start, see the [README](../README.md).

## Start on the PC

1. Install and open Oozestudio. It opens in **My library**, which starts empty. **See examples** there, or **Try sample** under **Settings**, opens four example projects. **Settings → Reset sample** replaces only the local sample workspace.
2. To browse a folder of models, choose it under **This PC → Models folder**.
3. For phone access, use an authorised private tailnet on both devices. On the PC run `tailscale serve --bg http://127.0.0.1:4178`. Paste the private HTTPS address it gives you into **This PC → Your phone**, then scan the code with your phone. Restrict access to your devices. See [Tailscale Serve](https://tailscale.com/docs/reference/tailscale-cli/serve). Do not expose the service publicly.
4. Use the same phone browser and address each time. Load once online, then reopen offline to verify the cached app. **Settings → Pair & sync** asks for a key. Get it from **This PC → Copy pairing key**, and keep it private. Pairing is separate for each workspace. The PC holds the catalogue snapshot, job results, logs and keys under `~/.oozestudio`. Disconnect clears the browser key. To revoke it on all devices, stop the server, move the `pairing-key` file aside and start again.

Tick **Start when I sign in** so your phone can always reach it. If the server can't start, **This PC** says why. **Logs** has the details.

The phone is the primary library. Each browser origin has its own IndexedDB. Localhost and the private HTTPS address have separate storage. Sync sends project metadata, notes and thumbnails to the PC, returns assistant previews and runs explicit requests. **Import PC folder** puts the scanned files in the selected project. Separate phone and desktop edits do not merge. Use **Settings → Export backup** before clearing browser data or moving devices. Restore replaces the current workspace. Keep PC originals and online sources separately.

## Chat from the phone or PC

The companion runs Codex and Claude on your PC. Install and authenticate the provider clients you want to use there. The companion checks for `codex` and `claude` on PATH. Set `PRINT_CODEX` or `PRINT_CLAUDE` to an absolute executable path if needed. Chat setup on the PC controls which workspace a device can see.

1. To stay on one machine, open http://127.0.0.1:4178. For a phone, turn on Tailscale Serve as above. Save the resulting address under **This PC → Your phone**. Open that address on both devices. The companion listens on IPv4 and IPv6 loopback. The phone reaches it through the private tailnet.
2. Start with the sample workspace. Under **Chat**, paste the key from **This PC → Copy chat key**. This is separate from the catalogue sync key. **Connect this workspace** shares its projects and selected metadata. Keep the owner key on the PC.
3. Open **Connected devices → Create phone pairing link**. Open the copyable link on the phone within five minutes and name the device. Pairing links work once. Use **Paired devices** to revoke a phone. To share newly edited project facts later, use **Share current workspace**.
4. Open the Headrest hat hook in Chat and choose Codex. Type “Read the hook project, then prepare a 16 mm opening.” Wait until the PC has it, close the phone and open the same chat on the PC. Ask for 17 mm in a linked Claude chat. On the phone, compare each measured result, download the STL or review and choose the new revision. The geometry tool edits the two supplied sample templates. Other models can be read or previewed if available to the PC.
5. With a chat open, disconnect the phone and send a draft. Reconnect to retry the same message ID. Check the chat before manually re-asking about an uncertain result. Closing the companion during a reply can yield an interrupted run. Check the saved outputs before submitting another instruction.

Both screens read the PC's chat history. Each still has its own local project records. To choose a chat result in the phone's library, open the matching workspace with the original model. The bundled example copies match by checksum. Devices with different personal libraries can download the result and add it manually. This build supports handover inside Oozestudio. Official Codex or Claude desktop session visibility remains a separate verification item.

Provider requests send the typed message and selected tool context to the relevant provider. Template changes create drafts for review. Originals and print attempts keep their revision IDs. A PC that is asleep or off cannot take new work, but the open phone app keeps the draft or queued message. Returning to the chat after reopening resumes its connection.

## Inspect a model

Select **View in 3D** on a project model, queue entry or chat result. On a phone, the viewer opens as a full-screen page. **Back** returns to the same scroll position. Drag the blue ring to spin the model in place. Drag anywhere else to orbit. The square shows the saved build volume or a labelled 256 × 256 mm example bed. STL and OBJ file units are treated as millimetres for the bed comparison. Cached PC previews are labelled as approximate. You can also tap **Spin left**, **Spin right**, **Front** or **Top**. Pinch or use **+** and **−** in the frame. **Reset view** restores the starting angle and zoom.

Scroll down or select **See drawings** inside the frame for front, right and top elevations and three cross-sections. **Cut position** moves each cut through the model along its file axis. Saved STL, OBJ and supported 3MF models work offline. The viewer displays the geometry in one colour and reports dimensions in the file’s own units.

A PC-only model requires the older catalogue pairing key under **Settings** to fetch the full revision. A cached PC preview can rotate offline at reduced detail. A chat result can use the full model through its paired chat connection. When graphics acceleration is unavailable, a simplified preview preserves the orientation controls. Open STEP and unsupported 3MF variants in a desktop viewer.

## Try it in ten minutes

1. Tap **New** offline and save an idea with only a name. Open it and tap **Model** to attach two STL files at once. Reload and open it again. Tap **Size** to add a measurement.
2. Open the sample hook. Tap **Choose** on the other design, then **Add to queue**. Pick the copies and filament. In **Queue**, tap the arrow to send a slip to the top, or drag it by its number. The up and down arrow keys work too.
3. Tap **What’s loaded?** and add a filament. Slips that need another one say **Load**. **Save swaps** appears when grouping the queue would avoid some changes. Tap **Printer** to add yours, with a name and a silhouette. Each printer keeps its own list of loaded filament.
4. Open a slip and tap **File** to download the model for Bambu Studio. Slice and print it there. Tap **I’ve started it**, or the printer it's on if you have several, then **Worked** or **Failed** when it is done. The result is in the project's **Print history**. The app never contacts the printer.
5. From a model's **Options**, request a PC **Preview** while offline. Reopen, reconnect and check **Settings**. Pending work retries every 30 seconds while open or on **Sync now**. A changed or missing source pauses that request.
6. Set the bed size, nozzle and plate under **Settings → Usual print settings**. New slips and the 3D view use them.

Each project has an icon, suggested from its name. Tap it on the project's page to pick another, or use a photo. The pin beside it puts the project at the top of **My library**, where there's room for four.

Models remain linked to their projects and can still be shared between projects. Archive and reopen projects under **More** on the project.

## Optional integrations

- For an offline catalogue run `node catalogue.mjs "C:\Models" > catalogue.json` from Command Prompt or a UTF-8 shell. Transfer the JSON, choose a destination under **Settings**, and import the catalogue there. Scan only a dedicated folder. The scanner skips hidden files and symlinks. It previews STL/OBJ, small images and supported embedded 3MF thumbnails. Request a local copy before moving originals. The server accepts up to 128 MiB of JSON per request. Large folders and inline files consume memory. Use modest batches.
- Copy a project summary to ChatGPT or Claude. Review pasted replies as hypotheses. For a trusted local MCP client, set the command to `node` and pass the absolute path to `assistant.mjs`. Its tools are projects, read and preview. With the PC running, previews of synced PC files can finish while the phone is closed. Reopen and sync to retrieve them. No hosted assistant account is connected.
- **Request slicing**, on older preparation jobs, only runs a locally configured slice-only adapter. Without one the job pauses. `PRINT_SLICER` must be an absolute path to a trusted executable accepting model path, profile JSON path and output G-code path, in order. No adapter for a particular printer ships here. Never point this at a program that sends to a machine. Use manual Studio slicing by default.

## Move from the browser version

The desktop app keeps its own library, so the one in your browser doesn't appear by itself.

1. In your browser, open the old version. Choose **Settings → Export backup**.
2. Close the old version's terminal window. Both use the same port, so only one can run.
3. Open the desktop app. Choose **Settings → Import PC catalogue or restore backup** and pick the file.

Your keys, chats and paired devices carry over without this.

## Run it from a terminal

This is for a PC that runs without a screen, or if you'd rather not install anything. You need Node.js 24.12 or newer.

Extract **Oozestudio.zip** from the release and run `node server.mjs`, or `node server.mjs "C:\Models"` with a models folder. Double-click **Start.cmd** on Windows. From a copy of this repository, use `npm start` and `npm start -- "C:\Models"`. Then open http://127.0.0.1:4178 and keep the terminal open. The keys are files in `~/.oozestudio`, named when it starts.

## Settings for the PC program

The desktop app sets the phone address by itself. The others work with both versions.

| Variable | What it does | Default |
| --- | --- | --- |
| `PORT` | The port it listens on, on this PC only | `4178` |
| `PRINT_HOME` | The folder for keys, chats and results | `~/.oozestudio` |
| `PRINT_PUBLIC_ORIGIN` | The private HTTPS address your phone uses | Not set |
| `PRINT_CODEX`, `PRINT_CLAUDE` | Full paths to those programs | Found on `PATH` |
| `PRINT_SLICER` | Full path to a slice-only program you trust | Not set |
