# How the music is made

Every tune is a Python file with its parts written out note by note (`swing` = `diner.py`). `band.py` adds the timing and dynamics of players, renders each part with a sampled instrument or a small synth, and mixes.

1. `apt-get install fluidsynth musescore-general-soundfont-lossless ffmpeg`, `pip install scipy mido soundfile pyloudnorm`
2. `python3 tools/music/check.py boss` renders a loop to `/tmp/chk_boss.wav` and prints pitch, balance, loudness and loop seam.
3. `python3 tools/music/export.py /tmp music` writes all eleven game files. If a length changes, change `LOOP` in `feedback.js`; if a tune changes, raise `MUSIC_CACHE` in `sw.js`, or players keep the old one.

Tunes: diner choices swing, heal, fresh, lofi, latin; explore, fight, boss, farm, prep (setting the moves of a knife duel), duel (its show) by scene. The credits in `music/CREDITS.md` must stay with the game.
