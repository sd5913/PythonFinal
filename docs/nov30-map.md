# Approved paper-map coordinates

The approved November 30 preview is now the game's `app/static/assets/player-map.png` (2000 × 1890). Its SHA-256 is `44cd1c542f2720021e8f149c1335b5ceb6f554a9bc6de26c57069c0ae7854c28`.

Sector 1 is immediately left of the top boundary. Labels increase counterclockwise to 24, immediately right of that boundary. Each sector spans 15 degrees. The shared client helper computes the angle from north as `-(column - 0.5) * 15` degrees. The A/B/C hit paths use the same geometry, with reversed SVG arc sweep flags.

`direction = +1` continues to mean physical clockwise for ships and droplets. With the new numbering, clockwise motion follows `1 → 24 → 23`; counterclockwise follows `24 → 1 → 2`. Server ship steps and droplet trajectories use the same `advance_column` helper. Token headings, draft previews, ship interpolation, hit/scan/energy effects and continuous droplet paths share the client coordinate helper. Opposite fragment coordinates and circular range checks remain valid.

Nebula coordinate labels were transformed with `new_column = 25 - old_column`, preserving their original physical positions and orientation. Random coordinate rolls refer directly to the new printed labels.

Validation: 90 Python tests passed; three independent browser/WebSocket clients checked all 72 A/B/C hit regions and real pointer deployment. The browser suite also rechecked public dice, attack sparks, audio, continuous droplet presentation, turn notices and independent result return. The isolated Wrangler/workerd suite checks authenticated rooms, V3 setup and clockwise motion under the new numbering.

Original increasing-coordinate regression scenarios now deploy their ships counterclockwise; separate new tests explicitly verify physical clockwise/counterclockwise motion, wrapping and collisions under paper numbering. No active cloud rooms existed at the pre-deployment check. Local game services are not restarted automatically.
