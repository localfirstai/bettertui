import { type RawKeyEvent, resolveRenderLib } from "@bettertui/core";
import { useKeyboard, useRuntime } from "@bettertui/react";

/**
 * React port of the vanilla `setupCommonDemoKeys` helper — registers the
 * shared debugging hotkeys (console toggle, debug overlay, hit-grid dump,
 * render loop controls, arena stats) for an example screen.
 */
export function useCommonDemoKeys(): void {
  const renderer = useRuntime();

  useKeyboard((key: RawKeyEvent) => {
    if ((key.ctrl && key.name === "`") || (key.ctrl && key.name === "f12")) {
      renderer.console.toggle();
    } else if (key.name === "f12" || (key.ctrl && key.shift && key.name === "d")) {
      renderer.toggleDebugOverlay();
    } else if (key.name === "g" && key.ctrl) {
      console.log("dumping hit grid");
      renderer.dumpHitGrid();
    } else if (key.ctrl && key.shift && key.name === "l") {
      renderer.start();
    } else if (key.ctrl && key.shift && key.name === "s") {
      renderer.stop();
    } else if (key.ctrl && key.shift && key.name === "a") {
      renderer.auto();
    } else if (key.name === "a" && key.ctrl) {
      const lib = resolveRenderLib();
      const rawBytes = lib.getArenaAllocatedBytes();
      const formattedBytes = `${(rawBytes / 1024 / 1024).toFixed(2)} MB`;
      console.log("arena allocated bytes:", formattedBytes);
    }
  });
}
