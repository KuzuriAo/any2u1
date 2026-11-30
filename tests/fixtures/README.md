# Test files

One small scene saved by each of the Bambu Studio family slicers the extension supports (two OrcaSlicer saves), a Bambu Studio project with nozzles of two sizes and a 2.85 mm filament, a Bambu Studio project with Polymaker filaments on seven plates, and five PrusaSlicer projects. They come from the any2orca library's test suite, which has the details of how each was made. A project from a slicer it can't convert is made in the tests, from the first PrusaSlicer file.

| File | Saved by |
|---|---|
| `bambu-studio-2.8.4.57-beta.3mf` | Bambu Studio 2.8.4.57 beta |
| `orcaslicer-2.5.3-reset.3mf` | OrcaSlicer 2.5.3, saved again from a Bambu Studio file: its presets are named after that file and mark none of the creator's print settings as changed, though the file holds them (3 wall loops, concentric top surface, gyroid infill) |
| `orcaslicer-2.5.3-fresh-reset.3mf` | OrcaSlicer 2.5.3 on an empty settings folder: the same scene, with the creator's changes still marked |
| `bambu-studio-2.9.1.70-h3c-mixed.3mf` | Bambu Studio 2.9.1.70: the Bambu Lab H3C with nozzles of two sizes, filament 1 on a 0.2 mm nozzle and the others on 0.4 mm, and filament 3 a 2.85 mm TPU |
| `bambu-studio-2.9.1.70-polymaker-prime-tower.3mf` | Bambu Studio 2.9.1.70: seven plates and six filaments, five of them Polymaker's (two PLAs, a PETG, an ABS and an ASA); plate 6 prints five filaments at the same height |
| `creality-print-7.3.0.6157-scene.3mf` | Creality Print 7.3.0.6157 |
| `anycubic-slicer-next-2.0.0.3-scene.3mf` | Anycubic Slicer Next 2.0.0.3 |
| `elegoo-slicer-1.5.3.5-scene.3mf` | ElegooSlicer 1.5.3.5 |
| `flash-studio-1.7.20-scene.3mf` | Flash Studio 1.7.20 |
| `qidi-studio-2.7.2.73-scene.3mf` | QIDI Studio 2.7.2.73 |
| `prusaslicer-2.9.6.3mf` | PrusaSlicer 2.9.6: one box |
| `prusaslicer-2.9.6-fuzzy-skin.3mf` | PrusaSlicer 2.9.6: a box with fuzzy skin painted on two faces |
| `prusaslicer-2.9.6-scene.3mf` | PrusaSlicer 2.9.6: four filaments (colors from the extruders), a multi-part object, painting, layer heights, a pause and a color change |
| `prusaslicer-2.9.6-beds.3mf` | PrusaSlicer 2.9.6: the scene's four objects on four beds, one object each, the pause and the color change on the first |
| `prusaslicer-2.9.7-beds-pauses.3mf` | PrusaSlicer 2.9.7: the four beds, each with its own known pauses (made from a 2.9.7 save with its pause list written as 2.9.7 writes it). Plate 1: a pause at 10.2 mm and a color change at 20.2 mm. Plate 2: a pause at 15.2 mm. Plate 3: none. Plate 4: a color change at 6.2 mm. Each color change becomes a pause at its height. |
