// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * The converter, in a Web Worker on the extension's page (a service worker can't start one). The
 * profile catalog is inside the extension, so converting makes no request beyond the extension's own files.
 */
import { createConverterWorker, type ConverterWorker, type WorkerConvertOptions, type WorkerProject } from "any2orca/worker";
import type { ReportFilament } from "any2orca";
import ConverterWorkerScript from "any2orca/worker-entry?worker";
import { MAX_FILES_IN_ZIP, MAX_INPUT_BYTES } from "../core/limits";
import { noteGroups, type NoteGroup } from "../core/notes";
import { is3mfName, outputName } from "../core/names";
import { stageText } from "../core/progress";
import { activeRelease } from "../core/releases";
import { convertOptions, describePrinter, layerHeightsBySize, polymakerSizesFrom, type ConvertSettings, type OptionChoices } from "../core/settings";

export type Converted = {
  source: string;
  name: string;
  output: Uint8Array;
  profile: string;
  /** The nozzle size the file is made for, e.g. "0.4". */
  nozzle: string;
  orcaVersion: string | undefined;
  /** Every filament, in the file's order, as the converted file has it. Never reordered, merged or dropped. */
  filaments: ReportFilament[];
  /** The printer options that applied to this file, e.g. "high-flow on T1". */
  printer: string[];
  /** A file that was set up for the U1 before it got here: said first, so nobody thinks nothing happened. */
  alreadyU1: boolean;
  /** Every note the library gives, once, in its order, under a heading for each topic. */
  notes: NoteGroup[];
  /** For a project saved again with its print settings unmarked, converted without them: the same file with them kept. */
  again?: ConvertAgain;
};

/**
 * Converts a result's file again, keeping its print settings, from the project still open in the worker: nothing is
 * fetched or read again. `onClosed` is told when the project closes and this can't run any more, at once if it has.
 */
export type ConvertAgain = { run: (onStep: Step) => Promise<Outcome>; onClosed: (listener: () => void) => void };
/** `code` is the library's error code, or this extension's own for a failure it found itself. `slicer` goes with `unsupported_slicer`. `convert`: the options it was converted with. */
export type Failed = { source: string; error: string; code?: string; slicer?: string; size?: number; convert?: ConvertSettings };
export type Outcome = Converted | Failed;

const CRASHED = "The conversion stopped, most likely because the browser ran out of memory for this file.";
const STOPPED = "Stopped before it finished. Nothing was saved for this file.";
const CLOSED = "This file is no longer open here, so it can't be converted again from its result. Turn on \"Keep this file's print settings\" in the options, and convert the file again.";

let worker: ConverterWorker | null = null;
let crashed: ((error: Error) => void) | null = null;
let crash: Promise<never> = new Promise(() => {});

function start(): ConverterWorker {
  if (worker) return worker;
  const script = new ConverterWorkerScript();
  crash = new Promise((_, reject) => {
    crashed = reject;
  });
  crash.catch(() => {});
  const fail = () => end(CRASHED);
  script.addEventListener("error", fail);
  script.addEventListener("messageerror", fail);
  worker = createConverterWorker(script, { profilesUrl: new URL("profiles/", window.location.href) });
  return worker;
}

/**
 * The one project left open after converting, for its result to convert again. One at most, so the worker holds no more
 * than a conversion needs: it closes when the next conversion starts, when the results are cleared, and with the worker.
 */
let kept: { project: WorkerProject; closed: Array<() => void> } | null = null;

/** Closes the project kept for converting again, if there is one, and its result stops offering it. */
export function closeKept(): void {
  const entry = kept;
  if (!entry) return;
  kept = null;
  for (const listener of entry.closed) listener();
  // An ended worker took the project with it, and refuses the call at once.
  void entry.project.close().catch(() => {});
}

/** Keeps `project` open for one more conversion, `convertKept`, which closes it. Any project kept before is closed. */
function keepOpen(source: string, size: number, convert: ConvertSettings, project: WorkerProject, convertKept: (onStep: Step) => Promise<Converted>): ConvertAgain {
  closeKept();
  const entry: NonNullable<typeof kept> = { project, closed: [] };
  kept = entry;
  return {
    run: async (onStep) => {
      if (kept !== entry) return { source, error: CLOSED, code: "closed", size };
      // This conversion has it now: nothing else closes it in the meantime.
      kept = null;
      try {
        return await convertKept(onStep);
      } catch (error) {
        return failure(source, error, size, convert);
      } finally {
        await guarded(project.close()).catch(() => {});
      }
    },
    onClosed: (listener) => {
      if (kept === entry) entry.closed.push(listener);
      else listener();
    },
  };
}

/** Ends the worker: the call in progress fails with `message`, and the next call starts a new worker. */
function end(message: string): void {
  closeKept();
  crashed?.(new Error(message));
  crashed = null;
  worker?.terminate();
  worker = null;
}

/** Stops the conversion in progress. Its file gets a message, and the next file converts in a new worker. */
export function stopConverting(): void {
  if (worker) end(STOPPED);
}

/**
 * The library settles its calls when the worker fails, but that worker stays dead. Starting a new one here means
 * a file too large for memory doesn't leave every other waiting download needing a page reload.
 */
function guarded<T>(work: Promise<T>): Promise<T> {
  return Promise.race([work, crash]);
}

export async function listReleases(): Promise<string[]> {
  const listing = await guarded(start().listProfiles());
  return listing.releases.map((release) => release.version);
}

const choicesByRelease = new Map<string, Promise<OptionChoices | undefined>>();

/**
 * What one release's catalog offers the options: its layer heights for each nozzle size, and where Polymaker has
 * presets, both from the converter's own listing of that release. Read when that release is the one chosen, and kept.
 * Undefined when it can't be read: the options then offer no layer height, and a later ask tries again.
 */
export function optionChoices(release: string): Promise<OptionChoices | undefined> {
  let pending = choicesByRelease.get(release);
  if (!pending) {
    pending = guarded(start().listProfiles({ snapmakerOrcaVersion: release })).then(
      ({ profiles, filamentModes }): OptionChoices => ({ layerHeights: layerHeightsBySize(profiles), polymakerSizes: polymakerSizesFrom(filamentModes) }),
      () => {
        choicesByRelease.delete(release);
        return undefined;
      },
    );
    choicesByRelease.set(release, pending);
  }
  return pending;
}

function failure(source: string, error: unknown, size: number, convert: ConvertSettings): Failed {
  const { code, slicer } = (error ?? {}) as { code?: unknown; slicer?: unknown };
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return {
    source,
    error: message,
    size,
    code: typeof code === "string" ? code : message === CRASHED ? "worker_stopped" : message === STOPPED ? "stopped" : "unknown",
    ...(typeof slicer === "string" ? { slicer } : {}),
    convert,
  };
}

const isU1File = (printerModel: string | null, sourceVendor: string) => sourceVendor === "snapmaker" && /\bU1\b/.test(printerModel ?? "");

/** Told what a conversion is doing, in words: the library reports four stages, and the page adds its own. */
export type Step = (text: string) => void;

/** `keepable`: when the file converts differently with its print settings kept, its project may stay open for that. */
async function convertOne(source: string, bytes: Uint8Array, convert: ConvertSettings, releases: readonly string[], onStep: Step, keepable = false): Promise<Converted> {
  const converter = start();
  // Read before the worker takes the bytes over.
  const size = bytes.byteLength;
  onStep("Opening the project");
  const { project, inspection } = await guarded(converter.open(bytes, { transfer: true }));
  let stayOpen = false;
  try {
    const release = activeRelease(convert.snapmakerOrcaVersion, releases);
    const releaseOption = release ? { snapmakerOrcaVersion: release } : {};
    // Whether high-flow applies depends on the profile the file will be made with, for the size chosen, not the creator's:
    // the library matches it the same way the conversion does, given the same size and release, and the catalog says
    // whether it has a high-flow option. The same check the web app makes.
    const choice = await guarded(project.matchProfile({ nozzle: convert.nozzle, ...releaseOption }));
    const { profiles } = await guarded(converter.listProfiles(releaseOption));
    const matched = profiles.find((profile) => profile.id === choice.profileId);
    const highFlowSupported = matched?.highFlowSupported ?? false;
    // The layer heights of the size this file is made for: a chosen height is sent only if that size has it.
    const layerHeights = matched ? (layerHeightsBySize(profiles)[matched.nozzleDiameter] ?? []) : [];
    const make = async (options: WorkerConvertOptions, step: Step): Promise<Converted> => {
      const { output, report } = await guarded(project.convert({ ...options, onProgress: (stage) => step(stageText(stage)) }));
      // What the library made it for, which is what the result says.
      const nozzle = report.nozzle?.size ?? report.profile.nozzleDiameter;
      return {
        source,
        name: outputName(source),
        output,
        profile: report.profile.displayName,
        nozzle,
        filaments: report.filaments,
        orcaVersion: release,
        printer: describePrinter(convert, nozzle, highFlowSupported),
        alreadyU1: isU1File(inspection.printerModel, inspection.sourceVendor),
        notes: noteGroups(report.notes),
      };
    };
    const options = convertOptions(convert, releases, highFlowSupported, layerHeights);
    const result = await make(options, onStep);
    // Only a project saved again with its print settings unmarked converts differently with them kept, and opening it says so.
    if (!keepable || inspection.printSettingsUnmarked !== true || options.printSettings === "file") return result;
    stayOpen = true;
    return { ...result, again: keepOpen(source, size, { ...convert, printSettings: "file" }, project, (step) => make({ ...options, printSettings: "file" }, step)) };
  } finally {
    if (!stayOpen) await guarded(project.close()).catch(() => {});
  }
}

/** A 3MF, or a zip of them: one outcome per 3MF. One bad file doesn't stop the rest of a zip. */
export async function convertFile(name: string, bytes: Uint8Array, convert: ConvertSettings, onStep: Step = () => {}): Promise<Outcome[]> {
  // The worker takes over a file's memory, which leaves its length at 0, so sizes are read before the hand-over.
  const size = bytes.byteLength;
  if (size > MAX_INPUT_BYTES) return [{ source: name, error: "This file is too large to convert in a browser: the limit is 1 GB.", code: "input_too_large", size }];
  closeKept();
  try {
    const releases = await listReleases();
    // Unpacking twice is wasted work on a large 3MF, so only a file that may be a zip is checked for one. The bytes are
    // copied to the worker, not moved: when the file isn't a bundle (null), the same bytes are opened next.
    if (!is3mfName(name)) onStep("Looking inside the file");
    const nested = is3mfName(name) ? null : await guarded(start().unwrapBundle(bytes));
    // One project at a time stays open to convert again, so only a single file's result offers it.
    if (nested === null) return [await convertOne(name, bytes, convert, releases, onStep, true)];
    const projects = nested.filter((entry) => !entry.name.startsWith("._"));
    if (projects.length > MAX_FILES_IN_ZIP) return [{ source: name, error: `This zip holds ${projects.length} 3MF files; the limit is ${MAX_FILES_IN_ZIP}.`, code: "zip_too_many_files", size }];
    const outcomes: Outcome[] = [];
    for (const [index, entry] of projects.entries()) {
      const entrySize = entry.bytes.byteLength;
      const which = projects.length > 1 ? `File ${index + 1} of ${projects.length} · ` : "";
      try {
        outcomes.push(await convertOne(entry.name, entry.bytes, convert, releases, (text) => onStep(which + text), projects.length === 1));
      } catch (error) {
        outcomes.push(failure(entry.name, error, entrySize, convert));
        if (error instanceof Error && (error.message === CRASHED || error.message === STOPPED)) break;
      }
    }
    return outcomes;
  } catch (error) {
    return [failure(name, error, size, convert)];
  }
}
