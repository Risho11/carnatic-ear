# Carnatic Ear

Swara ear training against a tanpura, in four tabs: Ear (hear and name), Phrase, Aalap (free practice) and Flight (game).
Sing Flight is a side game: your voice steers a bird through gates labelled with swaras.

    npm install
    npm run dev      # mic needs localhost or HTTPS
    npm test
    npm run build

## Layout
- `src/theory/` swaras, tuning, `ragas.json`, melakarta generator, gamaka contours (no React or Web Audio)
- `src/audio/` mic capture, pitch detection (implement `PitchDetector` to swap), drone and playback
- `src/exercises/` question picking and scoring
- `src/adapters/` interfaces for external data and trackers (stubs)
- `src/styles/tokens.css` all colours and type

## Needs a musician's check
Prayogas, jeeva/nyasa swaras and gamaka tags in `ragas.json` are starter values, and synthesized
gamakas are approximations.
