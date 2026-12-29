<img src="public/icons/icon-192.png" width="96" alt="App icon: a corgi with a crown of shampoo foam">

# Jane's Playground

A cozy 3D pet grooming game made with [three.js](https://threejs.org). Brush, bathe, rinse, dry, clip, dye and dress up dogs, cats, small pets and fantasy creatures on a playground roundabout. It works with touch, mouse and keyboard, installs as an app and plays offline.

<img src="public/screenshots/phone-home.jpg" width="240" alt="Pets waiting in the playground"> <img src="public/screenshots/phone-wash.jpg" width="240" alt="Shampooing a corgi">

## Run it

You need Node 20.12 or newer. There is nothing to install.

```sh
npm run dev     # serves public/ at http://localhost:3000, no caching, for editing
npm start       # builds, then serves the real thing with offline support
```

## Deploy to Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import this repository.
2. Press **Deploy**. `vercel.json` already holds every setting.

Every push to `main` then deploys by itself. Players get the new version the next time they open the game.

## Install it as an app

- **Android, Windows, Mac, ChromeOS (Chrome or Edge):** press **Install the app** on the title screen or in Settings.
- **iPhone and iPad:** tap Share, then **Add to Home Screen**.

Progress is saved on the device, separately for each browser. On iPhone and iPad the installed app keeps its own progress, apart from Safari's.

## Where things are

| Path | What it holds |
| --- | --- |
| `public/js/data.js` | Pets, prices, levels, haircuts and all the lists. Start here to change the game. |
| `public/js/pets.js` | Builds the pets and their fur, and fits the accessories |
| `public/js/groom.js` | Customer requests, what each tool does, scoring |
| `public/js/world.js` | Playground, Jane, tools and particles |
| `public/js/main.js` | Game loop, touch input and screens |
| `public/js/pwa.js` | Install button, updates and sharing |
| `scripts/build.mjs` | Copies `public/` to `dist/` and writes the offline worker from `sw.template.js` |
| `design/icon.html` | Draws the app icon from the game's own 3D corgi |

## Third-party work

three.js (MIT) is in `public/vendor`. Grandstander and Nunito (SIL Open Font License) are in `public/fonts`. Their licenses sit next to the files.
