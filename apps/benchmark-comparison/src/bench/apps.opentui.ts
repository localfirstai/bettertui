import type { CliRenderer } from "@opentui/core";
import { BoxRenderable, ScrollBoxRenderable, TextRenderable } from "@opentui/core";
import { cellText, markdownLine, rowText, statText } from "./content";
import type { AppHandle } from "./harness";

interface Ctx {
  renderer: CliRenderer;
  onKey(fn: () => void): void;
}

function columnOpts(extra: Record<string, unknown> = {}) {
  return { flexDirection: "column", width: "100%", ...extra };
}

export function buildOpenTuiApp(appId: string, ctx: Ctx): AppHandle {
  const { renderer } = ctx;
  let created = 0;

  const box = (parent: { add: (c: unknown) => number }, opts: Record<string, unknown>) => {
    const b = new BoxRenderable(renderer, opts as never);
    created++;
    parent.add(b);
    return b;
  };
  const text = (parent: { add: (c: unknown) => number }, content: string) => {
    const t = new TextRenderable(renderer, { content });
    created++;
    parent.add(t);
    return t;
  };

  switch (appId) {
    case "hello-world": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const t = text(root, "Hello, World!");
      let n = 0;
      return {
        nodeCount: 1,
        supportsInput: false,
        supportsScroll: false,
        mutateOne: () => {
          n++;
          t.content = `Hello, World! (${n})`;
        },
        mutateMany: () => {
          n++;
          t.content = `Hello, World! (${n})`;
        },
        handleKey: () => {},
        scroll: () => {},
        dispose: () => {},
      };
    }
    case "counter": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const panel = box(root, columnOpts({ border: true, borderStyle: "rounded", padding: 1 }));
      const label = text(panel, "Count: 0");
      text(panel, "press any key to increment");
      let count = 0;
      const bump = () => {
        count++;
        label.content = `Count: ${count}`;
      };
      ctx.onKey(bump);
      return {
        nodeCount: created,
        supportsInput: true,
        supportsScroll: false,
        mutateOne: bump,
        mutateMany: bump,
        handleKey: bump,
        scroll: () => {},
        dispose: () => {},
      };
    }
    case "large-list": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const list = box(root, columnOpts({ overflow: "hidden" }));
      const rows: TextRenderable[] = [];
      let cycle = 0;
      for (let i = 0; i < 10000; i++) rows.push(text(list, rowText(i)));
      return {
        nodeCount: created,
        supportsInput: false,
        supportsScroll: false,
        mutateOne: () => {
          cycle++;
          rows[0].content = `${rowText(0)} *${cycle % 10}`;
        },
        mutateMany: () => {
          cycle++;
          for (let i = 0; i < 10000; i += 100) rows[i].content = `${rowText(i)} *${cycle % 10}`;
        },
        handleKey: () => {},
        scroll: () => {},
        dispose: () => {},
      };
    }
    case "large-table": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const table = box(root, columnOpts());
      const firstCells: TextRenderable[] = [];
      let cycle = 0;
      for (let r = 0; r < 1000; r++) {
        const row = box(table, { flexDirection: "row", width: "100%" });
        for (let c = 0; c < 20; c++) {
          const cell = text(row, cellText(r, c));
          if (c === 0) firstCells.push(cell);
        }
      }
      return {
        nodeCount: created,
        supportsInput: false,
        supportsScroll: false,
        mutateOne: () => {
          cycle++;
          firstCells[0].content = `${cellText(0, 0)} *${cycle % 10}`;
        },
        mutateMany: () => {
          cycle++;
          for (let r = 0; r < 1000; r += 10)
            firstCells[r].content = `${cellText(r, 0)} *${cycle % 10}`;
        },
        handleKey: () => {},
        scroll: () => {},
        dispose: () => {},
      };
    }
    case "large-tree": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const leaves: TextRenderable[][] = [];
      let cycle = 0;
      const build = (parent: { add: (c: unknown) => number }, level: number) => {
        const node = box(parent, {
          flexDirection: level % 2 === 0 ? "row" : "column",
          flexGrow: 1,
        });
        if (level === 8) {
          const group: TextRenderable[] = [];
          for (let i = 0; i < 18; i++) group.push(text(node, rowText(level * 100 + i)));
          leaves.push(group);
          return;
        }
        build(node, level + 1);
        build(node, level + 1);
      };
      build(root, 0);
      return {
        nodeCount: created,
        supportsInput: false,
        supportsScroll: false,
        mutateOne: () => {
          cycle++;
          leaves[0][0].content = `${rowText(0)} *${cycle % 10}`;
        },
        mutateMany: () => {
          cycle++;
          for (let g = 0; g < leaves.length; g++) {
            leaves[g][0].content = `${rowText(g)} *${cycle % 10}`;
          }
        },
        handleKey: () => {},
        scroll: () => {},
        dispose: () => {},
      };
    }
    case "dashboard": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const page = box(root, columnOpts({ height: "100%" }));
      const header = box(page, {
        flexDirection: "row",
        width: "100%",
        border: true,
        paddingX: 1,
      });
      text(header, " BetterTUI Dashboard ");
      const keyStatus = text(header, " keys: 0 ");
      const body = box(page, {
        flexDirection: "row",
        width: "100%",
        flexGrow: 1,
      });
      const left = box(body, columnOpts({ flexGrow: 1, border: true, padding: 1 }));
      text(left, "Stats");
      const stats: TextRenderable[] = [];
      for (let i = 0; i < 20; i++) stats.push(text(left, statText(i)));
      const right = box(body, columnOpts({ flexGrow: 1, border: true, padding: 1 }));
      text(right, "Activity");
      for (let i = 0; i < 30; i++) text(right, rowText(i + 500));
      const inputLine = box(right, { flexDirection: "row", width: "100%" });
      text(inputLine, "> ");
      const inputEcho = text(inputLine, "");
      const footer = text(page, " footer — ready ");
      let keys = 0;
      let tick = 0;
      ctx.onKey(() => {
        keys++;
        keyStatus.content = ` keys: ${keys} `;
        inputEcho.content = "x".repeat(keys % 20);
      });
      return {
        nodeCount: created,
        supportsInput: true,
        supportsScroll: false,
        mutateOne: () => {
          tick++;
          footer.content = ` footer — tick ${tick % 100000} `;
        },
        mutateMany: () => {
          tick++;
          for (let i = 0; i < 20; i++) stats[i].content = statText(i + keys + (tick % 97));
        },
        handleKey: () => {},
        scroll: () => {},
        dispose: () => {},
      };
    }
    case "markdown-viewer": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const page = box(root, columnOpts());
      const lines: TextRenderable[] = [];
      let cycle = 0;
      for (let i = 0; i < 600; i++) lines.push(text(page, markdownLine(i)));
      return {
        nodeCount: created,
        supportsInput: false,
        supportsScroll: false,
        mutateOne: () => {
          cycle++;
          lines[0].content = `${markdownLine(cycle % 600)} *`;
        },
        mutateMany: () => {
          cycle++;
          for (let i = 0; i < 600; i += 10)
            lines[i].content = `${markdownLine((i + cycle) % 600)} *`;
        },
        handleKey: () => {},
        scroll: () => {},
        dispose: () => {},
      };
    }
    case "animation": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const page = box(root, columnOpts({ height: "100%" }));
      const label = text(page, "t=0");
      const animBox = box(page, {
        width: "100%",
        height: 3,
        border: true,
        borderStyle: "single",
      });
      let t = 0;
      const step = () => {
        t++;
        label.content = `t=${t}`;
        (animBox as unknown as { height: number }).height = 3 + (t % 10);
      };
      return {
        nodeCount: created,
        supportsInput: false,
        supportsScroll: false,
        mutateOne: step,
        mutateMany: step,
        handleKey: () => {},
        scroll: () => {},
        dispose: () => {},
      };
    }
    case "scrolling": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const sb = new ScrollBoxRenderable(renderer, {
        width: "100%",
        height: "100%",
      });
      created++;
      root.add(sb);
      for (let i = 0; i < 2000; i++)
        text(sb.content as unknown as { add: (c: unknown) => number }, rowText(i));
      let offset = 0;
      return {
        nodeCount: created,
        supportsInput: false,
        supportsScroll: true,
        mutateOne: () => {
          offset = (offset + 1) % 990;
          (sb as unknown as { scrollTop: number }).scrollTop = offset;
        },
        mutateMany: () => {
          offset = (offset + 3) % 990;
          (sb as unknown as { scrollTop: number }).scrollTop = offset;
        },
        handleKey: () => {},
        scroll: (step: number) => {
          offset = (offset + step + 990) % 990;
          (sb as unknown as { scrollTop: number }).scrollTop = offset;
        },
        dispose: () => {},
      };
    }
    case "stress-test": {
      const root = renderer.root as unknown as { add: (c: unknown) => number };
      const page = box(root, columnOpts());
      const groups: TextRenderable[][] = [];
      let cycle = 0;
      for (let g = 0; g < 1000; g++) {
        const grp = box(page, { flexDirection: "row", width: "100%" });
        const cells: TextRenderable[] = [];
        for (let i = 0; i < 50; i++) cells.push(text(grp, cellText(g, i)));
        groups.push(cells);
      }
      return {
        nodeCount: created,
        supportsInput: false,
        supportsScroll: false,
        mutateOne: () => {
          cycle++;
          groups[0][0].content = `${cellText(0, 0)} *${cycle % 10}`;
        },
        mutateMany: () => {
          cycle++;
          for (let g = 0; g < 1000; g += 10)
            groups[g][0].content = `${cellText(g, 0)} *${cycle % 10}`;
        },
        handleKey: () => {},
        scroll: () => {},
        dispose: () => {},
      };
    }
    default:
      throw new Error(`unknown app: ${appId}`);
  }
}
