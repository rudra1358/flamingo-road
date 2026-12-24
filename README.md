<div align="center">

<a href="https://rudra1358.github.io/flamingo-road/"><img src="screenshots/banner.jpg" alt="Flamingo Road: a flamingo rides a bicycle, two street dogs run behind it" width="100%"></a>

**An endless 3D ride in the browser. One flamingo, one old bicycle, two street dogs behind you.**

### [▶ Play now](https://rudra1358.github.io/flamingo-road/) &nbsp;·&nbsp; [⬇ Android app](https://github.com/rudra1358/flamingo-road/releases/latest/download/flamingo-road.apk)

Phone or computer · works without internet · nothing to sign up for

<img src="screenshots/ride.webp" alt="Three short rides: salt desert, tea hills, city at night" width="640">

</div>

## The game

* **Six places**, one after the other: salt desert, old town, tea hills, palm coast, festival night, snowy pass
* **It gets faster the farther you ride**, from 50 km/h to more than 130
* **Tools on the road:** rocket, bungee, springs, magnet, double points and a flying carpet
* **Missions, a word to collect every day, and a shop** with coats for the bird and paints for the bicycle
* **It adapts to your phone** and lowers the sharpness before the ride begins to judder

![The six places on a phone](screenshots/phone.jpg)

## Controls

| | Phone | Computer |
|---|---|---|
| Change lane | swipe left or right | ← → or A D |
| Jump | swipe up | ↑, W or space |
| Slide, or land at once | swipe down | ↓ or S |
| Flying carpet | tap twice | C |
| Pause | the button at the top | P or Esc |

## Play without internet

Open [the game](https://rudra1358.github.io/flamingo-road/) once with internet. The settings (the gear) show when
everything is saved, about 8 MB on a phone. After that it starts anywhere, even in flight mode.

* **Android:** the button "Install" in the settings, or the menu of Chrome, "Add to Home screen". Or get the
  [Android app](https://github.com/rudra1358/flamingo-road/releases/latest/download/flamingo-road.apk)
  (APK, 19 MB). All files are inside, and it has no internet permission. Android asks once whether you allow apps from
  outside the Play Store.
* **iPhone:** Safari, "Share", "Add to Home Screen". Do this first: the app has its own storage, separate from Safari.

Your progress stays on your device. "Copy my progress" in the settings turns it into a code for another one.

---

## The code

![On a laptop, with full graphics: the rocket, above the city at night](screenshots/laptop.jpg)

There is no build step and no framework: plain JavaScript modules, plus [three.js](https://threejs.org) for the 3D
drawing. Models, animation, sounds and music are made by the code.

### Start it on your computer

A browser does not load JavaScript modules straight from the disk, so a small web server is needed. In PowerShell,
inside this folder:

```
python -m http.server 8000
```

Then open <http://localhost:8000>.

To look inside while it runs, press F12 and type `game.now().rider` into the console.

If the page stops at the loading picture, press F12 and read the red line in the console. The two usual reasons:

* The address begins with `file://`. Then `index.html` was opened with a double click, without the server.
* It says `MIME type of "text/plain"`. Some Windows computers tell Python the wrong type for `.js` files. Use the free
  VS Code extension "Live Server" instead: right click on `index.html`, "Open with Live Server".

### How it works, in one minute

```
finger or key ──> controls.js ──> play.js ──> run.js ──────> view.js ──> screen
                                  the main     the rules      the picture
                                  program      120 steps      as often as
                                     │         a second       the screen can
                                     └──> hud.js, menus.js, sound.js
```

The most important idea: **the rules know nothing about graphics.** `run.js` only has numbers: where the rider is, how
fast, what stands on the road. `view.js` looks at these numbers and paints a picture of them. That is why a robot
(`bot.js`) can play thousands of rides in a few seconds, without any picture, to check that the road is never impossible.

### More about it

<details>
<summary><b>Where to read</b></summary>

Start with `play.js`, then the first part of `run.js`, then `view.js` from top to bottom. Every file begins with a
comment that says what it is for.

| what you want to know | files |
|---|---|
| the rules: moving, jumping, tools, being chased | `run.js` |
| how the road is laid out, and how it gets harder | `world.js` |
| the flamingo | `bird.js`, `birdparts.js`, `plumage.js`, `wings.js` |
| the bicycle | `bike.js`, `bikeparts.js` |
| how bodies and camera move | `motion.js`, `skeleton.js`, `camera.js` |
| the two dogs: where they run, how they move, how they look | `dogs.js`, then `dogrun.js`, `dogmoves.js`, `dogskin.js`, `dogcoat.js`, `dogpaint.js` |
| trucks, buses, taxis ... (one file each) | `vehicles.js`, then `bodywork.js`, `paintwork.js`, `truckart.js` |
| what you jump over or slide under | `hurdles.js`, `overhead.js` |
| shrimp, and the tools that lie on the road | `things.js`, `shrimp.js`, `pickups.js`, `letters.js` |
| the tools while they work: magnet, rocket, bungee, carpet ... | `gear.js`, then the files that begin with `gear`, `toolshapes.js`, `toolpicture.js`, `glows.js` |
| dust, sparks, feathers, snow, milestones | `effects.js`, `puffs.js`, `floating.js`, `feathers.js`, `marks.js` |
| the six places, and how the next one is built while you ride | `places/`, `stages.js`, `kit.js`, `plants.js`, `far.js` |
| the mountain at the end of a place, and the tunnel through it | `ridge.js`, `reliefs.js`, `tunnel.js` |
| light, sky, haze, the look of the picture | `light.js`, `sky.js`, `air.js`, `lens.js`, `road.js` |
| how phones draw the same world with far less work | `phone.js`, `phoneroad.js`, `soft.js`, `plainer.js` |
| how the ride stays smooth, and the check in the settings | `pace.js`, `check.js` |
| what you hear, and when | `sound.js`, `stock.js`, `soundmaker.js` |
| the music: the notes, and the band that plays them | `tune.js`, `band.js`, `instruments.js` |
| how a bark or a bell is made out of numbers | `noises.js`, `wave.js` |
| playing without internet | `offline.js`, `sw.js`, `offline_files.js`, `tools/make_offline.py` |
| the Android app, and how GitHub builds it | `android/`, `.github/workflows/android.yml` |
| menus, shop, missions, what is saved | `menus.js`, `goods.js`, `missions.js`, `save.js`, `hud.js` |

</details>

<details>
<summary><b>What happens when you swipe up</b></summary>

1. `controls.js` sees the finger move and decides after a few millimetres: this is "up".
2. `play.js` passes it on: `rider.press('up')`.
3. `run.js` notes it. In the next step the rider is on the ground, so its upward speed becomes 11 m/s. Every step after
   that, gravity takes a little away. An event, `jump`, is written into a list.
4. `play.js` empties that list and tells everybody who wants to know: sound, missions, picture.
5. `motion.js` works out what the body does (crouch, stretch, land), `skeleton.js` says where every joint is, and
   `bird.js` and `bike.js` put their shapes there. `camera.js` follows without any lag, and the faster you are, the wider
   is its view. That is what makes it feel fast.

</details>

<details>
<summary><b>How it gets faster and harder</b></summary>

Two numbers grow with the distance: `speedAt` and `hardAt`, at the top of `run.js`. Both follow the same curve,
`1 - e^(-metres / soon)`. It rises quickly at first and then ever more slowly, but it never stops.

| metres | speed | time for each move | new on the road |
|---|---|---|---|
| 0 | 50 km/h | 1.5 s | single things, then a ramp, trucks to ride on, and the first ones that come towards you |
| 640, the second place | 72 km/h | 1.2 s | walls, a corridor between trucks, a slalom |
| 1,500, the third | 93 km/h | 0.9 s | one small thing right after the other |
| 1,800 | 98 km/h | 0.8 s | trucks towards you, pair after pair, and each time another lane is free |
| 3,000 | 114 km/h | 0.65 s | nothing new from here on, only less and less time |
| 6,000 | 131 km/h | 0.6 s | the same, and still a little faster |

`world.js` asks for both numbers whenever it lays out the next piece of road. The first decides how many metres a second is
worth, the second how many seconds you get and how often the difficult patterns come. The camera sees a wider view
(`camera.js`), the wind draws lines (`effects.js`) and the band plays faster (`tune.js`), so you also feel it.

</details>

<details>
<summary><b>How a real mountain gets into the game</b></summary>

Every place ends at a mountain with a tunnel. The six mountains are real ones: aeroplanes measured their heights with lasers.

1. The measured heights are made smaller, between 4 and 18 times, and get a cutting for the road and a gate.
2. Blender, a free 3D program, puts tens of thousands of stones, bushes and trees on it, and works out for minutes how the
   sun and the sky light all of them. The result is three pictures: from 260 metres before the gate, from 130, and from
   64. The mountain of the coast has two more, from 92 and from 38: one of its slopes runs along right beside the road,
   and with only three pictures it would look smeared.
3. For 4,000 spots of each picture the distance to the rock is written down (`reliefs.js`).
4. The game bends a sheet with these distances and lays the picture on it (`ridge.js`). So a phone draws 8,000 triangles
   instead of many millions, and near slopes still move past the far ones as you ride towards them.

Games do this everywhere: what never changes is worked out once, before the game begins.

</details>

<details>
<summary><b>Why it runs on a phone</b></summary>

A phone is slow at five things, and the game avoids all of them:

* **Many separate things to draw.** Every model is melted into one or two shapes, and the whole world shares a handful of
  small programs for the graphics chip (`phone.js`).
* **Many triangles.** A truck 100 metres away is as big as a fingernail. So every model has two simpler versions of
  itself for further away (`plainer.js`).
* **Many points to colour.** If the pictures come late, the game draws fewer points, a little at a time, until the ride
  is smooth again. More about this in the next section.
* **Big photographs.** Phones load small copies with the shadows of every pebble already painted in.
* **Long sums.** While the code works something out, no picture can be drawn, and 50 milliseconds are enough
  to see the game jerk. So the next place is built in hundreds of small steps, one after each picture (`stages.js`), and
  all sounds are worked out by a second program that runs beside the game (`soundmaker.js`).

The game chooses by itself: "Smooth" for phones, "Full" for computers. The gear on the title has a switch for it.

</details>

<details>
<summary><b>How the ride stays smooth</b></summary>

Most screens show 60 pictures a second. That leaves 16.7 milliseconds for each. What if a phone needs 20? Then four
pictures come in time, and the fifth comes too late, over and over. On average that is still 50 a second, but it judders.

So `pace.js` does not trust the average alone. About once a second it looks at two things: how much time the pictures
took, and how many of them came late, that is, needed 1.4 times as long as usual.

1. More than 12 of 100 late, or fewer than 54 pictures a second? One step down, and two or three at once if it is much too
   slow. On every step the game draws fewer points.
2. Everything in time for six seconds? Then it tries the step above. If that was too much, it waits twice as long before
   it tries again.
3. Still too slow on the sixth step? Then a phone gets only 30 pictures a second, on purpose (25 if the screen shows
   50). Always at the same distance they look calmer than 45 that come now early, now late. And as each of them has
   twice the time, it can have more points again.
4. Two steps down, and it is no faster? Then the points are not the problem: some screens show only 50 pictures a second,
   and sometimes the processor is slow and not the graphics chip. A blurred picture would be for nothing, so the game goes
   back to the sharp one. If the screen shows more pictures later, because you have switched off a power saver, the game
   looks at all this again.
5. On phones whose screens show 120 a second, the game draws only 60. More would make the phone hot, and hot phones get
   slow.
6. The game remembers the step (`save.js`). So the next visit begins with the one that was right today.

**How fast is your phone?** Tap the gear on the title, then "Check". A robot rides for about 20 seconds, as fast as you are
after 3,000 metres, and then you see how many pictures a second it was (`check.js`). 60 is perfect, a steady 30 is fine,
below that you feel it. No new place is built meanwhile, so a real ride can judder a little more now and then. After every
ride of your own, the settings show the same number for that ride.

</details>

<details>
<summary><b>How it plays without internet</b></summary>

How it works: `offline.js` starts `sw.js`, a **service worker**. That is a program which the browser keeps even when the
page is closed. It saves all files on the device, about 8 MB for phones. From then on, whenever the page asks for a file, it
gets the saved copy. `manifest.json` tells the phone the name and the icon.

**After every change, run this before you commit:**

```
python tools/make_offline.py
```

It writes the fingerprints of all files into `offline_files.js`. The phone compares them with the ones it has and loads only
what is new. If you forget it, players keep the old version. A new version is loaded during one visit and used from
the next one on, after the game was closed completely.

On your own computer nothing is saved, so that you always see your last change. To try it there, open
<http://localhost:8000/?offline>.

**The progress** is saved by the browser (`localStorage`, see `save.js`), on this one device. "Copy my progress" in the
settings turns it into a code that you can paste on another one.

</details>

<details>
<summary><b>Things to try</b></summary>

Change one number, reload, and ride. All of these are near the top of their file.

1. `run.js`: `G` is gravity. Make it 15. Why does the game become harder, not easier?
2. `run.js`: `START` is the speed at the start, `TOP` the highest one. Try 20 and 60. Which of the two do you feel sooner?
3. `world.js`: every pattern has `from` (metres) and `often`. Let `convoy` begin at 0.
4. `floating.js`: make `petals` ten times as many.
5. The order of the places stands in `places/index.js` and in `PLACES` in `run.js`. Begin with the snow. What happens if you
   change only one of the two?
6. `tune.js`: the first line of `hook` is the melody. Change a letter and ride again.
7. Harder: add an obstacle. It needs a line in `KINDS` in `run.js`, a place in the list of a place there, and a model in
   `hurdles.js`. Nothing else has to change. Find out why.

</details>

## What it uses

* [three.js](https://threejs.org) (MIT licence) for the 3D drawing.
* Photographs of surfaces, plants and mountains that are free to use for everybody (public domain, CC0).
* The heights of the six mountains: measured by the 3D Elevation Program of the U.S. Geological Survey (public domain).
  The plants and stones on them come from free models of [Poly Haven](https://polyhaven.com) (CC0).
* The typefaces Shrikhand, Khand and Hind Vadodara (SIL Open Font Licence).
* Everything else, from the feathers to the music, is made by the code in this folder.
