# Film studio

Draws the films in the handbook. The words are in `script.js` and the pictures in `scenes.js`.

```sh
FFMPEG=/path/to/ffmpeg node docs/handbook/studio/make.mjs          # every film
FFMPEG=/path/to/ffmpeg node docs/handbook/studio/make.mjs layers   # one film
```

You need Google Chrome and [ffmpeg](https://ffmpeg.org).

## Add a voice

Make one WAV file for each line in `script.js`. Name it with the film and the line number, such as `voice/print-1.wav`, and run `make.mjs` again. Each film stretches to fit the voice. It needs every line, or none.

Only use a voice whose owner has said yes. `voice/` isn't kept in the repository.

The handbook has music. If the films get voices, make `radio.js` pause while a film plays.
