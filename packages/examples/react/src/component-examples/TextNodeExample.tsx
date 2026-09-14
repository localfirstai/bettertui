import { Box, bold, fg, Text, TextNode, t } from "@bettertui/core";
import { useRuntime } from "@bettertui/react";
import { useEffect } from "react";
import { useCommonDemoKeys } from "../lib/useCommonDemoKeys";

const APP_BG = "#1a1b26";
const SEPARATOR_FG = "#414868";
const HEADER_FG = "#7aa2f7";
const BODY_FG = "#c0caf5";
const MUTED_FG = "#a9b1d6";
const DIM_FG = "#565f89";
const GREEN_FG = "#9ece6a";
const YELLOW_FG = "#e0af68";
const PURPLE_FG = "#bb9af7";

/**
 * React port of the vanilla `textNode.example.ts` — rich styled-text trees:
 * basic composition, nested style inheritance, every text attribute, a live
 * per-frame counter and the fromNodes factory. TextNode has no JSX bridge,
 * so the tree is built with core objects inside an effect and destroyed on
 * cleanup, mirroring the vanilla lifecycle.
 */
export function TextNodeExample() {
  const renderer = useRuntime();
  useCommonDemoKeys();

  useEffect(() => {
    renderer.setBackgroundColor(APP_BG);
  }, [renderer]);

  useEffect(() => {
    const root = new Box(renderer, {
      id: "textnode-example-root",
      flexDirection: "column",
      width: "100%",
      height: "100%",
      padding: 1,
      gap: 1,
    });
    renderer.root.add(root);

    root.add(
      new Text(renderer, {
        content: t`${bold(fg(HEADER_FG)("TextNode Component Example"))}`,
        height: 1,
        flexShrink: 0,
      }),
    );
    root.add(
      new Text(renderer, {
        content: "─".repeat(70),
        fg: SEPARATOR_FG,
        height: 1,
        flexShrink: 0,
      }),
    );

    const addSectionLabel = (label: string): void => {
      root.add(
        new Text(renderer, {
          content: t`${fg(DIM_FG)(label)}`,
          height: 1,
          flexShrink: 0,
        }),
      );
    };

    addSectionLabel("1. Basic composition");
    const compText = new Text(renderer, { width: 70, flexShrink: 0 });
    const label = new TextNode({ fg: MUTED_FG });
    label.add("Status: ");
    const statusNode = new TextNode({ fg: GREEN_FG, bold: true });
    statusNode.add("OK");
    compText.rootTextNode.add(label);
    compText.rootTextNode.add(statusNode);
    root.add(compText);

    addSectionLabel("2. Nested style inheritance");
    const nestText = new Text(renderer, { width: 70, flexShrink: 0 });
    const outerNode = new TextNode({ fg: BODY_FG });
    outerNode.add("Plain → ");

    const boldNode = new TextNode({ bold: true, fg: HEADER_FG });
    boldNode.add("Bold Blue");

    const italicNode = new TextNode({ italic: true, fg: YELLOW_FG });
    italicNode.add(" → Italic Yellow");

    const ulNode = new TextNode({ underline: true, fg: PURPLE_FG });
    ulNode.add(" → Underline Purple");

    outerNode.add(boldNode);
    outerNode.add(italicNode);
    outerNode.add(ulNode);
    nestText.rootTextNode.add(outerNode);
    root.add(nestText);

    addSectionLabel("3. All text attributes");
    const attrText = new Text(renderer, { width: 70, flexShrink: 0 });
    const attrDefs: Array<[string, TextNode]> = [
      ["bold", new TextNode({ bold: true, fg: BODY_FG })],
      ["italic", new TextNode({ italic: true, fg: BODY_FG })],
      ["underline", new TextNode({ underline: true, fg: BODY_FG })],
      ["dim", new TextNode({ dim: true, fg: BODY_FG })],
      ["strikethrough", new TextNode({ strikethrough: true, fg: BODY_FG })],
    ];
    for (const [name, node] of attrDefs) {
      node.add(name);
      attrText.rootTextNode.add(node);
      attrText.rootTextNode.add("  ");
    }
    root.add(attrText);

    addSectionLabel("4. Live update (mutate children each frame)");
    const liveText = new Text(renderer, { width: 70, flexShrink: 0 });
    const liveLabel = new TextNode({ fg: MUTED_FG });
    liveLabel.add("Tick: ");

    const liveNode = new TextNode({ fg: YELLOW_FG, bold: true });
    liveNode.add("0");

    const liveSuffix = new TextNode({ fg: DIM_FG });
    liveSuffix.add("  (updates every frame)");

    liveText.rootTextNode.add(liveLabel);
    liveText.rootTextNode.add(liveNode);
    liveText.rootTextNode.add(liveSuffix);
    root.add(liveText);

    addSectionLabel("5. TextNode.fromNodes()");
    const factoryText = new Text(renderer, { width: 70, flexShrink: 0 });

    const fn1 = new TextNode({ bold: true, fg: HEADER_FG });
    fn1.add("BetterTUI");
    const fn2 = TextNode.fromString(" — ");
    const fn3 = new TextNode({ italic: true, fg: GREEN_FG });
    fn3.add("fast");
    const fn4 = TextNode.fromString(", ");
    const fn5 = new TextNode({ underline: true, fg: PURPLE_FG });
    fn5.add("typed");
    const fn6 = TextNode.fromString(", composable terminal UI");

    const composed = TextNode.fromNodes([fn1, fn2, fn3, fn4, fn5, fn6], {
      fg: BODY_FG,
    });
    factoryText.rootTextNode.add(composed);
    root.add(factoryText);

    let tickCount = 0;
    const onFrame = (): void => {
      tickCount++;
      liveNode.clear();
      liveNode.add(String(tickCount));
    };
    renderer.on("frame", onFrame);

    return () => {
      renderer.off("frame", onFrame);
      renderer.root.remove(root);
      root.destroyRecursively();
    };
  }, [renderer]);

  return null;
}

export default TextNodeExample;
