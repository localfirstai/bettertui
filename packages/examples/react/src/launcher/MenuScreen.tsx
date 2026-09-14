import type { ASCIIFont, Input, Select, SelectOption } from "@bettertui/core";
import { useKeyboard, useRuntime, useTerminalDimensions } from "@bettertui/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { EXAMPLES_BOX_TITLE, MENU_TERMINAL_TITLE, MENU_THEMES, type ThemeMode } from "../constants";
import type { ExampleDefinition, MenuFocusArea } from "../types/exampleList.types";
import { CoreASCIIFont } from "../widgets/CoreASCIIFont";
import { CoreInput } from "../widgets/CoreInput";
import { CoreSelect } from "../widgets/CoreSelect";
import { CoreTimeToFirstDraw } from "../widgets/CoreTimeToFirstDraw";
import type { RegisteredExample } from "./exampleRegistry";
import { examples as allExamples } from "./exampleRegistry";
import {
  createMenuOptions,
  findNearestExampleOptionIndex,
  getExampleFromOption,
  getExampleOptionIndexByName,
  getExamplesBoxTitle,
  getFirstExampleOptionIndex,
  getPrintableKeyText,
  type MenuOption,
  matchesExample,
} from "./menuOptions";

const INSTRUCTIONS =
  "Tab/Esc switch focus | Type in filter | \u2191\u2193/j/k list | Enter run | / filter | ctrl+c quit";

export interface MenuScreenProps {
  themeMode: ThemeMode;
  onSelectExample: (example: ExampleDefinition) => void;
}

/**
 * React port of the vanilla `ExampleSelector` menu — ASCII banner, filter
 * input, categorised Select list and navigation hints, mirroring the vanilla
 * launcher layout and keyboard model.
 */
export function MenuScreen({ themeMode, onSelectExample }: MenuScreenProps) {
  const renderer = useRuntime();
  const theme = MENU_THEMES[themeMode].components;

  const [filterText, setFilterText] = useState("");
  const [focusArea, setFocusArea] = useState<MenuFocusArea>("filter");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const titleRef = useRef<ASCIIFont | null>(null);
  const filterInputRef = useRef<Input | null>(null);
  const selectRef = useRef<Select | null>(null);
  const selectedExampleName = useRef<string | null>(allExamples[0]?.name ?? null);
  const focusAreaRef = useRef(focusArea);
  focusAreaRef.current = focusArea;
  const selectedIndexRef = useRef(selectedIndex);
  selectedIndexRef.current = selectedIndex;

  const { height: terminalHeight } = useTerminalDimensions();

  const filteredExamples = useMemo(() => {
    const query = filterText.toLowerCase().trim();
    if (query === "") {
      return allExamples;
    }
    return allExamples.filter((example) => matchesExample(example, query));
  }, [filterText]);

  const menuOptions = useMemo(() => createMenuOptions(filteredExamples), [filteredExamples]);
  const menuOptionsRef = useRef(menuOptions);
  menuOptionsRef.current = menuOptions;

  // Re-sync the option list and selection whenever the filter changes.
  useEffect(() => {
    if (!selectRef.current) {
      return;
    }
    if (menuOptions.length === 0) {
      return;
    }
    const byName = getExampleOptionIndexByName(menuOptions, selectedExampleName.current);
    const nextIndex = byName >= 0 ? byName : getFirstExampleOptionIndex(menuOptions);
    if (nextIndex >= 0) {
      setSelectedIndex(nextIndex);
    }
  }, [menuOptions]);

  // Sync the Select row count with the available content area (see vanilla
  // syncSelectHeight: title + hero + footer + box chrome subtracted).
  const selectHeight = useMemo(() => {
    const titleH = titleRef.current?.getEstimatedHeight() ?? 4;
    return Math.max(1, terminalHeight - titleH - 4 - 4 - 3);
  }, [terminalHeight, filterText]);

  // Initial focus lands on the filter input, like the vanilla launcher.
  useEffect(() => {
    renderer.setTerminalTitle(MENU_TERMINAL_TITLE);
    renderer.setBackgroundColor(MENU_THEMES[themeMode].components.appBackground);
    setMenuFocus("filter");
  }, []);

  function setMenuFocus(area: MenuFocusArea): void {
    setFocusArea(area);
    if (area === "filter") {
      selectRef.current?.blur();
      const input = filterInputRef.current;
      if (input) {
        input.value = filterText;
        input.cursorOffset = input.plainText.length;
        input.focus();
      }
    } else {
      filterInputRef.current?.blur();
      selectRef.current?.focus();
    }
  }

  function setSelectedOptionIndex(index: number, options: readonly MenuOption[]): void {
    setSelectedIndex(index);
    const option = options[index] ?? null;
    selectedExampleName.current = getExampleFromOption(option)?.name ?? selectedExampleName.current;
  }

  function focusNearestExampleOption(startIndex: number, direction: -1 | 1): void {
    const options = menuOptionsRef.current;
    const select = selectRef.current;
    const nextIndex = findNearestExampleOptionIndex(
      options,
      startIndex + direction,
      direction,
      select?.wrapSelection ?? false,
    );
    if (nextIndex >= 0) {
      setSelectedOptionIndex(nextIndex, options);
      return;
    }
    const fallbackIndex = findNearestExampleOptionIndex(
      options,
      startIndex - direction,
      direction === 1 ? -1 : 1,
      select?.wrapSelection ?? false,
    );
    if (fallbackIndex >= 0) {
      setSelectedOptionIndex(fallbackIndex, options);
    }
  }

  function moveSelection(direction: -1 | 1, steps: number): void {
    const options = menuOptionsRef.current;
    if (options.length === 0) {
      return;
    }
    let currentIndex = selectedIndexRef.current;
    const select = selectRef.current;
    for (let step = 0; step < steps; step += 1) {
      const nextIndex = findNearestExampleOptionIndex(
        options,
        currentIndex + direction,
        direction,
        select?.wrapSelection ?? false,
      );
      if (nextIndex < 0) {
        break;
      }
      currentIndex = nextIndex;
    }
    setSelectedOptionIndex(currentIndex, options);
  }

  useKeyboard((key) => {
    if (key.name === "tab" || key.name === "escape") {
      setMenuFocus(focusAreaRef.current === "filter" ? "list" : "filter");
      return;
    }

    const printable = getPrintableKeyText(key);
    if (focusAreaRef.current === "list" && printable === "/") {
      setMenuFocus("filter");
      return;
    }

    if (focusAreaRef.current === "filter") {
      if (key.name === "up") {
        moveSelection(-1, key.shift ? 5 : 1);
        return;
      }
      if (key.name === "down") {
        moveSelection(1, key.shift ? 5 : 1);
        return;
      }
      if (key.name === "return" || key.name === "linefeed" || key.name === "enter") {
        selectRef.current?.selectCurrent();
        return;
      }
    }
  });

  const examplesBoxTitle = getExamplesBoxTitle(
    filteredExamples.length,
    filterText.trim().length > 0,
  );

  return (
    <box flexDirection="column" width="100%" height="100%" backgroundColor={theme.appBackground}>
      <CoreASCIIFont
        host={{ alignSelf: "center", flexShrink: 0, marginTop: 1, marginBottom: 1 }}
        options={{
          id: "example-index-title",
          text: "BETTERTUI EXAMPLES",
          font: "tiny",
          color: theme.title,
          backgroundColor: "transparent",
        }}
        widgetRef={titleRef}
      />

      <box
        flexDirection="column"
        marginLeft={2}
        marginRight={2}
        marginBottom={1}
        flexShrink={0}
        border
        borderStyle="single"
        borderColor={focusArea === "filter" ? theme.focusedBorder : theme.border}
      >
        <CoreInput
          options={{
            id: "example-index-filter-input",
            width: "100%",
            placeholder: "Filter examples...",
            placeholderColor: theme.inputPlaceholder,
            backgroundColor: "transparent",
            focusedBackgroundColor: "transparent",
            textColor: theme.inputText,
            focusedTextColor: theme.inputFocusedText,
            showCursor: true,
            cursorColor: theme.inputCursor,
          }}
          widgetRef={filterInputRef}
          onInput={(value) => setFilterText(value)}
          onFocused={() => setFocusArea("filter")}
        />
      </box>

      <box
        flexDirection="column"
        marginLeft={2}
        marginRight={2}
        marginBottom={1}
        flexGrow={1}
        flexShrink={1}
        flexBasis={0}
        minHeight={0}
        border
        borderStyle="single"
        borderColor={focusArea === "list" ? theme.focusedBorder : theme.border}
        title={examplesBoxTitle || EXAMPLES_BOX_TITLE}
        titleAlignment="center"
        overflow="hidden"
      >
        <CoreSelect
          options={{
            id: "example-selector",
            backgroundColor: "transparent",
            focusedBackgroundColor: "transparent",
            focusedTextColor: theme.selectText,
            selectedBackgroundColor: theme.selectSelectedBackground,
            textColor: theme.selectText,
            selectedTextColor: theme.selectSelectedText,
            descriptionColor: theme.selectDescription,
            selectedDescriptionColor: theme.selectSelectedDescription,
            showScrollIndicator: true,
            wrapSelection: false,
            showDescription: true,
            fastScrollStep: 5,
          }}
          selectOptions={menuOptions as SelectOption[]}
          selectedIndex={selectedIndex}
          height={selectHeight}
          widgetRef={selectRef}
          onSelectionChange={(index, option) => {
            const example = getExampleFromOption(option as unknown as MenuOption);
            if (!example) {
              focusNearestExampleOption(index, 1);
              return;
            }
            selectedExampleName.current = example.name;
          }}
          onSelect={(_index, option) => {
            const example = getExampleFromOption(option as unknown as MenuOption);
            if (!example) {
              return;
            }
            onSelectExample(example as RegisteredExample);
          }}
        />
      </box>

      <CoreTimeToFirstDraw host={{ height: 1, flexShrink: 0, alignSelf: "center", marginTop: 1 }} />
      <text height={1} flexShrink={0} alignSelf="center" marginBottom={1} fg={theme.instructions}>
        {INSTRUCTIONS}
      </text>
    </box>
  );
}

export default MenuScreen;
