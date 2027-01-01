// Only the old saves of tools/smoke.mjs (every file in tests/saves loads and loses nothing), without the tour of a new player.
process.env.SMOKE = 'saves';
await import('./smoke.mjs');
