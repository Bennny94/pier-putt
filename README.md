# Pier Putt
45 holes of 3D mini golf for a phone browser. Plain HTML, CSS and JavaScript with no build step: serve the `src` folder.

Play alone, pass one phone between up to six players, or join from separate phones with a four letter code or a QR code.

## Holes
Front nine: Slipway, The ferry, Buoy bounce, Sandcastle, Low tide, Fish leap, Old cannon, Rolling deck, Lighthouse.
Back nine: The windmill, Loading dock, Fish market, Drawbridge, The capstan, Smugglers, Whirlpool, Powder store, The Kraken.

Island nine: Drum leap, Seesaw, Turtle crossing, The big swing, Blowholes, The rapids, The lift, Volcano, Stone rings.
Frost nine: Frozen pond, Penguin parade, Ski jump, Blizzard, Curling, Ice floes, Gondola, Bobsleigh, Ice palace.
Cloud nine: Cloud hop, Rainbow bridge, Balloon ride, Portals, Moon jump, Comet crossing, Planets, Satellite, Cloud nine.

Also: Today's three (the same three holes for everyone each day), weather to pick (breeze, rain, after dark), stars that unlock balls, trophies, a replay of your last putt, and short cheers to send friends between holes.

## Where things are
- `src/js/holes.js` every hole's layout: change a hole here
- `src/js/physics.js` the ball and all moving parts
- `src/js/view.js` the 3D view, with `kit.js` (shapes and textures), `props.js` (models) and `looks.js` (light and scenery for each hole)
- `src/js/flat.js` a plain top-down drawing, used when a phone can't do 3D (add `?flat` to the address to see it)
- `src/js/game.js` screens, touch, scoring; `src/js/net.js` shared games; `src/js/sound.js` sounds and music
- `src/js/balls.js` the balls to unlock
- `src/thumbs.webp` the hole pictures: remake with `test/thumbs.js`, then `test/jointhumbs.py`
- `test/build.sh` makes `claude/`, the copy of the game for the Claude page (made from `src`, so it isn't kept here)
- `src/index.html` loads its files with `?v=2`: raise the number with each update, so phones fetch the new files instead of old saved ones
- `src/js/config.js` relay addresses and the multiplayer switch
- `test/` automated play with real touch events: `solo3.js`, `feat.js`, `edges.js`, `pass.js`, `multi.js` (needs a local mosquitto), `wx.js` (weather), `tro.js` (trophies), `room.js` (joining on the Claude page), `knock.js`, `knock2.js` and `passknock.js` (balls colliding), `oldnew.js` (an older copy in the same game), `watch.js` (the replay), `close.js` (each hole seen up close), `bots.js`

## Playing together
There is no server of our own. Each phone keeps a card (nickname, scores, ball position) under a topic made from the game code on two free public relays, and cards expire after six hours. Anyone who guesses a code could join, so nicknames shouldn't be private.

## Balls
Anyone can choose their ball in the lobby, from the pause menu or on the card after a hole. In a game with others the classic takes the player's colour, and any other ball gets a ring in it.

Whoever sets up a game picks whether balls pass through each other (the default) or collide. Each phone looks after its own ball: the phone whose ball is rolling sees the knock, bounces its own ball and tells the other phone, which moves the ball that was hit. A knock costs its owner nothing, a ball knocked into the water goes back, and one knocked in counts with the strokes so far but wins no stars. A ball still on the tee can't be hit.

## Made with
three.js 0.187.0 (MIT), MQTT.js 5.18.1 (MIT) and qrcode-generator 2.0.4 (MIT), all in `src/vendor` with their licences. The lettering is Figtree and Sansita from Google Fonts (SIL Open Font Licence). Every model, texture, sound and tune is made in code, so there are no picture or sound files.
