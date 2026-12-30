"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/components/useReducedMotion";
import { recordRun, type RankedMode, type RunResult, type Settings } from "../core/save";
import { GameController, type Status } from "../engine/controller";
import {
  PauseDialog,
  ResultDialog,
  SettingsDialog,
  TutorialDoneDialog,
  UpgradeDialog,
  type FinishedRun,
} from "./dialogs";
import { Hud } from "./Hud";
import { TitleScreen } from "./TitleScreen";
import styles from "./neon-dodge.module.css";
import { getSaveStore, useSave } from "./useSave";

/** Folds a run into the save and keeps the comparison for the results dialog. */
function commitRun(result: RunResult): FinishedRun {
  const saves = getSaveStore();
  const recorded = recordRun(saves.getSnapshot().data, result);
  saves.update(() => recorded.save);
  return { result, recorded };
}

export function NeonDodge() {
  const save = useSave();
  const { settings } = save.data;
  const systemReducedMotion = useReducedMotion();
  const reducedMotion =
    settings.motion === "reduced" || (settings.motion === "system" && systemReducedMotion);

  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stickBase = useRef<HTMLDivElement>(null);
  const stickKnob = useRef<HTMLDivElement>(null);

  const [controller, setController] = useState<GameController | null>(null);
  const [status, setStatus] = useState<Status>({ name: "menu" });
  const [activity, setActivity] = useState<RankedMode | "training">("classic");
  const [finished, setFinished] = useState<FinishedRun | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    let instance: GameController;
    try {
      instance = new GameController(
        {
          canvas: canvas.current!,
          stage: stage.current!,
          stickBase: stickBase.current!,
          stickKnob: stickKnob.current!,
        },
        (next) => {
          if (next.name === "ended") setFinished(commitRun(next.result));
          if (next.name === "tutorialDone") {
            getSaveStore().update((data) => ({ ...data, tutorialDone: true }));
          }
          setStatus(next);
        },
      );
    } catch {
      setUnsupported(true);
      return;
    }
    setController(instance);
    return () => {
      instance.destroy();
      setController(null);
    };
  }, []);

  useEffect(() => {
    controller?.applySettings(settings, reducedMotion);
  }, [controller, settings, reducedMotion]);

  // Keep focus off the menu buttons during play so Space and Enter cannot trigger them.
  const live = status.name === "running";
  useEffect(() => {
    if (live) stage.current?.focus({ preventScroll: true });
  }, [live]);

  const start = (next: RankedMode | "training") => {
    if (!controller) return;
    controller.unlockSound();
    // A run abandoned from the pause menu still counts.
    const abandoned = status.name === "paused" ? controller.currentResult() : null;
    if (abandoned) commitRun(abandoned);
    setActivity(next);
    if (next === "training") controller.startTutorial();
    else controller.startRun(next);
  };

  const showMenu = () => {
    const abandoned = status.name === "paused" ? controller?.currentResult() : null;
    if (abandoned) commitRun(abandoned);
    controller?.showMenu();
  };

  const changeSettings = (next: Settings) =>
    getSaveStore().update((data) => ({ ...data, settings: next }));

  const toggleSound = () => {
    controller?.unlockSound();
    changeSettings({ ...settings, sound: !settings.sound });
    if (live) stage.current?.focus({ preventScroll: true });
  };

  if (unsupported) {
    return (
      <main className={styles.unsupported}>
        <h1>Neon Dodge can’t start</h1>
        <p>This browser doesn’t support canvas graphics. Try a current version of Chrome, Edge, Firefox or Safari.</p>
      </main>
    );
  }

  return (
    <main className={styles.game} data-live={live} data-reduced={reducedMotion}>
      {!controller || status.name === "menu" ? (
        <div className={styles.hudSpace} />
      ) : (
        <Hud
          controller={controller}
          endless={activity === "endless"}
          soundOn={settings.sound}
          onToggleSound={toggleSound}
          onSkipTutorial={showMenu}
        />
      )}
      <div
        ref={stage}
        className={styles.stage}
        aria-hidden={status.name === "menu"}
        tabIndex={-1}
        onContextMenu={(event) => live && event.preventDefault()}
      >
        <canvas ref={canvas} className={styles.canvas} role="img" aria-label="Game arena" />
        <div ref={stickBase} className={styles.stick} aria-hidden="true">
          <div ref={stickKnob} />
        </div>
      </div>

      {status.name === "menu" && (
        <TitleScreen
          save={save}
          reducedMotion={reducedMotion}
          onToggleSound={toggleSound}
          onPlay={() => start("classic")}
          onEndless={() => start("endless")}
          onTutorial={() => start("training")}
          onSettings={() => setSettingsOpen(true)}
        />
      )}
      {status.name === "paused" && (
        <PauseDialog
          training={activity === "training"}
          onResume={() => controller?.resume()}
          onRestart={() => start(activity)}
          onSettings={() => setSettingsOpen(true)}
          onQuit={showMenu}
        />
      )}
      {status.name === "upgrade" && (
        <UpgradeDialog
          offers={status.offers}
          levels={status.levels}
          onChoose={(id) => controller?.chooseUpgrade(id)}
        />
      )}
      {status.name === "ended" && finished && (
        <ResultDialog
          run={finished}
          issue={save.issue}
          onRetry={() => start(finished.result.mode)}
          onEndless={() => start("endless")}
          onMenu={showMenu}
        />
      )}
      {status.name === "tutorialDone" && (
        <TutorialDoneDialog onPlay={() => start("classic")} onMenu={showMenu} />
      )}
      {settingsOpen && (
        <SettingsDialog
          settings={settings}
          issue={save.issue}
          onChange={changeSettings}
          onPreviewSound={() => controller?.previewSound()}
          onReset={() => getSaveStore().reset()}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </main>
  );
}
