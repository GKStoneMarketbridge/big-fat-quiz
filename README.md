# The Big Fat Quiz of the Year 2026

A quiz for the office: you host on the laptop (connected to the big screen), everyone else plays on their phone by scanning the QR code. No server, no build step: it is just static files, so it works on GitHub Pages.

## 1. Put it on GitHub Pages

1. Create a new GitHub repository (public is simplest, e.g. `big-fat-quiz`).
2. Upload **all the files in this folder** to the root of the repo (Add file > Upload files).
3. Repo **Settings > Pages**. Under *Build and deployment* choose *Deploy from a branch*, branch `main`, folder `/ (root)`, and Save.
4. After a minute your quiz is at `https://YOUR-NAME.github.io/big-fat-quiz/`.

## 2. Running the night

1. On the laptop, open that address (the front page) and press **F** for fullscreen.
2. People scan the QR code (it is generated from whatever address you opened, so it always points at your copy), then tap their team. Each team lights up on the front page when someone joins. Several phones per team are fine.
3. Press **Space** to move through: rules > round intro > questions > reveal > scoreboard > ... > the big finale.

**Do a test run first**, with a couple of phones on mobile data and then on the office Wi-Fi. Phones connect to the laptop directly (peer-to-peer using the free PeerJS service). Some strict corporate Wi-Fi networks block that. If phones will not connect on Wi-Fi, ask people to use mobile data, or put the laptop on a phone hotspot.

**Keep the host tab open.** Refreshing it is safe: the quiz resumes where it was and the QR code stays the same, and phones reconnect by themselves.

### Host keys

| Key | Does |
|---|---|
| Space / Enter / Right arrow | Next screen (during a question: end it early) |
| F | Fullscreen |
| M | Sound on/off |
| R | Restart the whole quiz (asks first) |
| ? | Help |

On a **typed-answer reveal**, click any team's answer to overrule the computer (accept or reject it). The change is applied to the scores straight away.

## 3. How scoring works

- Correct answer: up to **1,000 points**, dropping steadily to **500** at the buzzer. Wrong or no answer: 0.
- Time is measured to the millisecond, so ties are very unlikely. If it happens, the team with the lower total answer time wins.
- A team's **first** answer locks in; later answers from teammates are ignored.
- Typed answers forgive spelling mistakes, accents, "the", and extra words. Near misses that must not count (e.g. the wrong footballer) are listed per question.
- Want a round worth double? In `questions.js` set that round's `multiplier: 2`.

## 4. Editing

- **Teams and names:** `teams.js`. Optionally add `name: "Team Name"` to a team and it shows everywhere instead of "Team 7".
- **Questions, timings, colours:** `questions.js`. Each question is either multiple choice (`type: 'mc'`, `options`, `correct` = index 0 to 3) or typed (`type: 'type'`, `answer`, optional `accept: [...]` alternatives and `reject: [...]`). `fact` is the "Did you know?" line.

## 5. Optional: make it more robust

The connection library (PeerJS) is loaded from the internet. If you want to remove that dependency, download
`https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js` and save it next to `index.html` as `peerjs.min.js`; it is picked up automatically. (Phones still need internet to reach the free PeerJS signalling server.)

## Troubleshooting

- **Online chip says "Offline":** the laptop cannot reach the PeerJS server. Check its internet.
- **Phone says "Reconnecting...":** it lost the laptop. It retries itself; if it stays stuck, refresh the phone page.
- **Wrong QR address (e.g. a file path):** open the quiz from your GitHub Pages address, not by double-clicking `index.html`.
- **Phone cannot scan:** type the address and the 6-character code shown under the QR code.
