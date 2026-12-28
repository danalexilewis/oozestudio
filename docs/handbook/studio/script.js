// The words in each film. The handbook shows them as a transcript.
// Change a line, then run make.mjs. Each film times itself to fit its words.
window.filmScript = {
  print: {
    title: 'From idea to print',
    lines: [
      'Every print starts as an idea. A name is enough.',
      'Add what you have, when you have it: a model, a size, a photo.',
      'When it’s ready, it goes in the queue as an order slip.',
      'The slip says which filament, and how many copies.',
      'You slice it and print it. Oozestudio never touches the printer.',
      'Say how it went, and next time you’ll know what worked.',
    ],
  },
  places: {
    title: 'Where everything lives',
    lines: [
      'Oozestudio lives in two places: your PC and your phone.',
      'On the PC, a window shows the app. Behind it, a small server does the work.',
      'Tailscale is a private tunnel between your phone and your PC.',
      'Your phone fetches the app through the tunnel, then keeps a copy.',
      'So it still opens on the phone when the PC is off.',
      'Each one keeps its own library. An idea saved on the phone isn’t on the PC.',
      'Syncing sends the PC a summary. It doesn’t join the two libraries.',
    ],
  },
  layers: {
    title: 'The layers inside',
    lines: [
      'A print is built in layers. So is the app.',
      'At the bottom are the records: your projects, slips and prints.',
      'Next, the rules. They know what a slip is, and what makes sense.',
      'Then the requests: the few things a screen is allowed to ask for.',
      'On top, the screens. That’s everything you see and tap.',
      'Save something, and it travels down through every layer.',
      'If it breaks a rule, it stops there. Nothing you saved is touched.',
    ],
  },
  helper: {
    title: 'What the chat helper can do',
    lines: [
      'In Chat, Claude or Codex helps with one project at a time.',
      'The app hands it three tools: read the project, preview a model, draft a hook.',
      'It isn’t handed your other projects, your files or your keys.',
      'What it makes is a draft. The design you chose stays as it was.',
      'You look at the draft, and you decide.',
      'Want it to do more? Give it another tool.',
    ],
  },
  change: {
    title: 'How a change gets made',
    lines: [
      'You don’t have to write code. You describe what you want.',
      'Your agent makes the change on a copy, called a branch.',
      'Tests check that the old things still work.',
      'Then you try it. Does it feel right?',
      'If you like it, keep it. If you don’t, throw the copy away.',
      'The real one doesn’t change until you say so.',
    ],
  },
  see: {
    title: 'Start from what you see',
    lines: [
      'You only need to know the top layer: what’s on the screen.',
      'Find the place you want to change.',
      'Say what should happen there instead.',
      'Your agent works down from the screen, to each layer that has to change.',
      'The app is laid out so every part has one obvious place to go.',
      'Then it brings you back to the screen, to see if it’s right.',
    ],
  },
  pull: {
    title: 'Your first pull request',
    lines: [
      'You’ve tried your change, and you like it.',
      'A pull request says: here’s my change, please have a look.',
      'It has a name, a few words, and a short video of it working.',
      'GitHub builds the app and runs the tests by itself.',
      'Anyone on the project can look, and leave a comment.',
      'Press Merge, and your change is part of Oozestudio.',
    ],
  },
}
