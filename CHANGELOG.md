# any2u1

## 0.2.4

A converted file keeps its name when another installed extension, such as a download manager, handles downloads too.

### Fixes

- In Chrome, Edge and Brave, a converted file could be saved under a name of random letters and numbers, with no `.3mf` at the end. The browser ignores the name an extension asks for when any other installed extension listens for file names, as download managers do ([the browser's issue](https://issues.chromium.org/issues/40706258)). The file is now saved as `<name>_U1.3mf` with such an extension installed. Firefox was never affected.
- A file saved that way before is complete: add `.3mf` to the end of its name, and Snapmaker Orca opens it.

What's inside a converted file is the same as in 0.2.3 (any2orca 0.27.0 and any2orca-profiles 0.8.0, with Snapmaker Orca 2.4.3 as the newest version).

## 0.2.3

A project printed with a high-flow nozzle converts with the speeds its creator set, and the changed speeds of every current Bambu printer are kept.

### Converted files

- Converts with any2orca 0.27.0 and any2orca-profiles 0.8.0.
- A project printed with a high-flow nozzle is set up for the U1's standard hotends, unless you tick toolheads as having the Liber High Flow Hotend in the options. A speed the creator changed for their high-flow nozzle reaches a standard toolhead where it is slower than Snapmaker's stock speed: an outer wall slowed to 50 mm/s prints at 50, not 200. A faster one goes only to the toolheads you tick, and a note says when there are some to gain. Filaments use the values the file has for a standard nozzle, such as a maximum volumetric speed of 16 mm³/s instead of the high-flow 25.
- On a toolhead you tick, the speeds the creator changed are now theirs: the ones they set for a high-flow nozzle or, from a standard nozzle, the same speed as on the other toolheads (overhang speeds went back to the source printer's default before). Speeds set for one object or a height range follow the same rule.
- Print speeds a creator changed are kept from every current Bambu printer. A project from an H3C, P3C, H2C, X2D, H2D, H2S or P2S could have its changed wall, infill, bridge, support, first layer or overhang speed set back to Snapmaker's stock value, with a note.

### Fixes

- A speed set for a height range no longer makes Snapmaker Orca 2.4.0 refuse the file.
- A speed set for one object only, on a printer's second nozzle, is kept.

## 0.2.2

Snapmaker Orca 2.4.3 is the newest version, and the notes about plates that change filament at pauses are more exact.

### Converted files

- Converts with any2orca 0.26.0 and any2orca-profiles 0.8.0, which add Snapmaker Orca 2.4.3 as the newest version. A new install starts on 2.4.3. A version you chose stays until you change it, and the extension says 2.4.3 is available.
- Snapmaker's U1 settings, print profiles and filament presets are the same in 2.4.3 as in 2.4.2, so a file made for 2.4.3 differs from one made for 2.4.2 only in the version it names.

### Fixes

- A note about a plate that changes filament at set heights counts layers the way Snapmaker Orca prints them: a filament ends on the layer before the next one starts, and a filament set for a range of heights replaces the object's own there. A plate that changes color in turn now needs one filament at the same height, not two, and its note no longer asks for more filament changes than the print needs.
- A note for a missing pause names one layer to add it on, where it gave a range, and says so when adding a pause would delete another one on Snapmaker Orca's layer slider.
- A plate whose own pauses already work is no longer asked for another one.

## 0.2.1

Linked parts and assemblies keep their places against each other when a plate is spread out.

### Converted files

- Converts with any2orca 0.21.1 and any2orca-profiles 0.7.0.
- Objects that touch or overlap on the plate keep their places against each other. Linked print-in-place parts (a chain, a coil, a hinge) and assemblies printed in one go used to be spread apart with the rest of the plate, which pushed them into each other, and Snapmaker Orca refused to slice the file ("Conflicts of G-code paths have been found"). Now each such set of objects moves together, and only the gaps between separate parts change, as before. The same holds when a plate from a larger bed is pulled together to fit the U1.
- Plates printed one object at a time are spread apart object by object, as before.
- A project with no touching objects is converted as it was in 0.2.0.
- A file whose zip directory claims more data than the file holds now gets the message that it isn't a complete zip archive and may be damaged, where it got the "too large" message before.

## 0.2.0

Snapmaker Orca 2.4.2 is the newest version, and OrcaSlicer projects convert too.

### Features

- **OrcaSlicer** projects convert, tested with OrcaSlicer 2.5. any2u1 now reads projects saved by Bambu Studio, OrcaSlicer, Creality Print, Anycubic Slicer Next, ElegooSlicer, Flash Studio, QIDI Studio and PrusaSlicer.
- **Keep this file's print settings,** a new option, off by default. A project opened in another slicer and saved again can leave the creator's print settings unmarked, as OrcaSlicer can do with a Bambu Studio project. By default the U1's tuned values are used for them, and a note names what was replaced. With the option on, the file's own walls, shells, infill, seams, supports and similar choices are kept; speeds and accelerations stay at the U1's values and limits. It changes nothing on any other file, and the result says so.
- **Convert again, keeping this file's print settings,** under the notes of such a file converted with the option off. It converts that file again without getting it a second time, and leaves the option as it is.
- **Copy a report** under a file that didn't convert also names the options it was converted with.

### Converted files

- Converts with any2orca 0.20.0 and any2orca-profiles 0.7.0, which add Snapmaker Orca 2.4.2 as the newest version. A new install starts on 2.4.2. A version you chose stays until you change it, and the extension says 2.4.2 is available.
- On the 0.4 mm nozzle, Snapmaker renamed the filament presets in 2.4.2 ("Snapmaker PLA SnapSpeed @U1" is now "Snapmaker PLA SnapSpeed @U1 0.4 nozzle"), and files made for 2.4.2 use the new names.
- With the Snapmaker or Polymaker filament option, files made for 2.4.2 use the presets Snapmaker added in it: a PETG gets Snapmaker PETG, for one, where it got Generic PETG before.

## 0.1.2

The first version on Firefox Add-ons. The extension and the files it makes are the same as 0.1.1's.

## 0.1.1

Converted files are the same as 0.1.0's.

### Fixes

- **Settings,** at the foot of the convert page and the small window, is in the accent color like the pages' links, so it's easier to find.

## 0.1.0

The first release. any2u1 is a browser extension that turns a 3MF project from any site into a Snapmaker U1 file, on your own device. It reads projects saved by Bambu Studio, Creality Print, Anycubic Slicer Next, ElegooSlicer, Flash Studio, PrusaSlicer and QIDI Studio. Nothing is uploaded.

### Features

- **An offer when a 3MF finishes downloading.** A small window asks whether to convert it. **Convert for Snapmaker U1** fetches the file again if the site's server allows it; if not, you choose between allowing access to that one host and picking the copy you saved. For a file the site built in the page, **Show where it was saved** opens the folder the browser put it in.
- **The converted file** is saved next to your other downloads as `<name>_U1.3mf`, with the profile and nozzle size it's made for, any notes worth reading, grouped by topic with what needs doing first, and **Show in folder**. Turn on **Ask where to save each converted file** to name each file and choose its folder.
- **While it converts,** the page shows the step it's on, a clock and a moving bar, and **Stop** ends a conversion that's taking too long. **Clear** empties the list of results; the files stay in your downloads.
- **The convert page,** from the toolbar button, takes a 3MF, or a zip holding 3MF files, at any time.
- **A first-run tab** after install says what happens on the next 3MF download and how to pin the button, in the words of the browser's own extensions menu, and whether it's pinned already.
- **Options:**
  - **Snapmaker Orca version:** the version the file is made for. The newest is the default, a notice says when an update adds one, and every version from 2.4.0 on stays in the picker.
  - **Your U1's nozzle size:** the size the file is made for, 0.4 mm unless you change it, or **Match the file** for the creator's size. A project made for another size is converted anyway, with a note. A filament tuned for another nozzle size takes the calibration of Snapmaker's U1 preset for its material, and a filament of another diameter takes a preset Snapmaker Orca ships, where one fits; the result says so first.
  - **Layer height:** keep the creator's layers, or convert with one layer height for every layer, from the heights the U1's profiles have for your nozzle size. When a project has layers outside the range those profiles use, the result says so.
  - **High-flow toolheads,** for each toolhead fitted with the Liber High Flow Hotend.
  - **My nozzles are hardened steel,** so Snapmaker Orca warns about abrasive filaments correctly.
  - **Filament:** Original keeps the creator's filaments exactly, names and settings. Snapmaker, Polymaker and Generic switch each filament to a preset Snapmaker Orca ships, with that preset's own settings, for uploads to Snapmaker Space; colors and order stay. Polymaker switches each PLA to a Polymaker preset, for the 0.4 mm nozzle.
- **Offers your way:** a small window, or only a number on the toolbar button. Turn offers off, or off for one site with **Not on**.
- **Settings** lists the hosts you gave access to, with **Remove**, and **Copy the versions** copies the browser, extension and library versions for a bug report, naming no file, site or address. **Report a problem**, beside it and beside a failed file's **Copy a report**, opens the bug report form on GitHub.
- **Permissions:** downloads and storage, plus access to one host only when you allow it. It never runs in private windows.

### Converted files

- Converts with any2orca 0.18.2 and any2orca-profiles 0.6.0.
