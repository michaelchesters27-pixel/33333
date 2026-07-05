# Ducky's Garden Pond Adventure

A polished mobile-friendly web app game for Netlify.

## Game rules

- Ducky is in a garden pond.
- The player drags Ducky with a finger or mouse.
- Ducky finds eggs around the pond.
- Ducky can only carry one egg at a time.
- Each egg must be brought back to the basket before collecting another.
- The reward message says: **Well done, you found an egg Ducky!**

## Included features

- Full-screen app-style game.
- Garden pond setting with water, flowers, lily pads, reeds and basket.
- Finger dragging on phone/tablet.
- Gentle generated music using Web Audio, so there are no copyrighted music files.
- Sound effects for pickup, basket delivery, wrong egg, splashes and level completion.
- 5 levels with increasing challenge.
- Colour matching levels.
- Hidden eggs in later levels.
- PWA manifest and service worker for app-style install/offline caching after first load.
- No build step required.

## GitHub setup

1. Create a new GitHub repository.
2. Name it something like `ducky-garden-pond-adventure`.
3. Upload all files from this folder.
4. Commit to the main branch.

## Netlify setup

1. Go to Netlify.
2. Click **Add new site**.
3. Click **Import an existing project**.
4. Choose GitHub.
5. Select the Ducky repository.
6. Build command: leave blank.
7. Publish directory: `.`
8. Deploy.

## Files

```text
index.html              Main app page
styles.css              App styling
app.js                  Full game logic
manifest.webmanifest    Installable app metadata
sw.js                   Offline cache/service worker
netlify.toml            Netlify publish/settings
assets/ducky-icon.svg   App icon
```

## Notes

Music starts only after the player taps **Start Ducky's Game**. This is required by phone browsers.

## Basket/dock fix

The basket sits on a little wooden dock at the pond edge. Ducky stays in the water and delivers eggs by swimming to the glowing drop zone at the dock.
