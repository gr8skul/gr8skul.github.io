# GR8SKUL 43 Action Files

Open `game.html` in a browser after extracting the entire ZIP. Keep `game.html`, the JavaScript files, and the `actions/` folder together. The game runs from the folder with no install or build step.

| To change | Open | Look for |
|---|---|---|
| Player walking, aiming, and the shot origin | `actions/player.js` | `move`, `aim`, `setFacing`, `muzzlePoint`, `facePoint` |
| Contact damage, death, and restart | `actions/player.js` | `checkEnemyContact`, `killPlayer`, `consumePlayer`, `updatePlayerDeath`, `restartGame` |
| Keyboard, mouse, and touch bindings | `actions/input.js` | `arrow`, `pointerWorld`, `beginMouseFire`, `endMouseFire` |
| Note sizes, firing intervals, initial health and creativity | `state.js` | `noteTypes`, `MAX_LIFE`, `MAX_CREATIVITY` |
| Note damage, firing speed, and autofire | `actions/notes.js` | `allowedNoteIndex`, `noteDamageForEnemy`, `fire`, `startFire`, `stopFire`, `syncFireCadence` |
| Note travel and hits on enemies or the staff | `actions/notes.js` | `updateAndDrawNotes` |
| Spider chase, swarm spacing, spawn, and burst | `actions/spider.js` | `updateSpider`, `spawnSpider`, `burstSpider` |
| Robot approach, lightning, damage, and respawn | `actions/robot.js` | `updateRobot`, `applyRobotBoltHit`, `spawnRobot`, `hitRobot` |
| Goblin patrol, note theft, spider spawn, and chasing clouds | `actions/goblin.js` | `goblinPatrolPoint`, `goblinEatInterval`, `eatGoblinNote`, `updateGoblin`, `updateGoblinEffects`, `boomGoblin` |
| Staff pitch positions, whole-note placement, and page turns | `actions/staff.js` | `sheetPitch`, `sheetSlotX`, `sheetSlotY`, `restoreSheetNote`, `updateSheetPage` |
| Round prompts, clear conditions, and advancement | `actions/rounds.js` | `roundGoal`, `startRound`, `recordWrittenNote`, `checkRoundProgress`, `completeRound`, `continueRound` |
| Trophy flight, collection, and tally | `actions/trophies.js` | `trophyPosition`, `addRoundClearEffect`, `updateRoundClearEffects` |
| Field colors, fullscreen, HUD, and letter drawing | `view.js` | `paintField`, `syncFullscreenLayout`, `drawLetter`, `updateLifeDisplay` |
| Order of operations each frame | `main.js` | `frame` |

To tune the spider chase, open `actions/spider.js` and find `updateSpider`. The current chase speed is 62, the desired gap between spiders is 92, and the combined movement is capped at 118.

## GitHub and a local copy

Put the entire folder in the game repository together. The browser loads the scripts in the order listed in `game.html`, and the files share the state in `state.js`. Keep the script paths and their order when moving the folder. In GitHub Desktop, clone the repository to your PC, add this folder to the clone, then commit and push. The clone is your local working copy, and GitHub keeps the pushed history.
