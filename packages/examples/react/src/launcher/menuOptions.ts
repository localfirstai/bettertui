import type { RawKeyEvent } from "@bettertui/core";
import { CATEGORY_LABELS, EXAMPLES_BOX_TITLE, EXAMPLES_INDENT } from "../constants";
import type { ExampleDefinition, MenuOptionValue } from "../types/exampleList.types";
import type { RegisteredExample } from "./exampleRegistry";

export interface MenuOption {
  name: string;
  description: string;
  value: MenuOptionValue;
}

/**
 * Builds the flattened Select option list: category headers, spacers and the
 * (filtered) example rows.
 */
export function createMenuOptions(filteredExamples: readonly RegisteredExample[]): MenuOption[] {
  if (filteredExamples.length === 0) {
    return [
      {
        name: "No matching examples",
        description: "Try a broader filter or press Escape to clear it.",
        value: { kind: "message" },
      },
    ];
  }

  const options: MenuOption[] = [];
  const sections = new Map<string, RegisteredExample[]>();
  for (const example of filteredExamples) {
    const bucket = sections.get(example.category) ?? [];
    bucket.push(example);
    sections.set(example.category, bucket);
  }

  let shouldInsertSectionGap = false;
  for (const [category, sectionExamples] of sections) {
    if (sectionExamples.length === 0) {
      continue;
    }

    if (shouldInsertSectionGap) {
      options.push({ name: "", description: "", value: { kind: "spacer" } });
    }
    shouldInsertSectionGap = true;

    options.push({
      name: (CATEGORY_LABELS[category] ?? category).toUpperCase(),
      description: "",
      value: { kind: "category", category },
    });
    options.push({ name: "", description: "", value: { kind: "spacer" } });

    for (const example of sectionExamples) {
      options.push({
        name: example.name,
        description: `${EXAMPLES_INDENT}${example.description}`,
        value: { kind: "example", example },
      });
    }
  }

  return options;
}

export function matchesExample(example: RegisteredExample, filterText: string): boolean {
  const searchableText =
    `${example.category}\n${CATEGORY_LABELS[example.category] ?? example.category}\n${example.name}\n${example.description}`.toLowerCase();
  return searchableText.includes(filterText);
}

export function isExampleMenuValue(
  value: MenuOptionValue | undefined,
): value is { kind: "example"; example: ExampleDefinition } {
  return value?.kind === "example";
}

export function getExampleFromOption(option: MenuOption | null): ExampleDefinition | null {
  return isExampleMenuValue(option?.value) ? option.value.example : null;
}

export function getFirstExampleOptionIndex(options: readonly MenuOption[]): number {
  for (let index = 0; index < options.length; index += 1) {
    if (isExampleMenuValue(options[index]?.value)) {
      return index;
    }
  }
  return -1;
}

export function getExampleOptionIndexByName(
  options: readonly MenuOption[],
  name: string | null,
): number {
  if (!name) {
    return -1;
  }
  for (let index = 0; index < options.length; index += 1) {
    const optionValue = options[index]?.value;
    if (isExampleMenuValue(optionValue) && optionValue.example.name === name) {
      return index;
    }
  }
  return -1;
}

export function getExamplesBoxTitle(filteredCount: number, isFiltered: boolean): string {
  if (!isFiltered || filteredCount > 0) {
    return EXAMPLES_BOX_TITLE;
  }
  return `${EXAMPLES_BOX_TITLE} (No Matches)`;
}

export function findNearestExampleOptionIndex(
  options: readonly MenuOption[],
  startIndex: number,
  direction: -1 | 1,
  wrap: boolean,
): number {
  if (options.length === 0) {
    return -1;
  }

  let index = startIndex;
  for (let attempts = 0; attempts < options.length; attempts += 1) {
    if (index < 0 || index >= options.length) {
      if (!wrap) {
        return -1;
      }
      index = index < 0 ? options.length - 1 : 0;
    }
    if (isExampleMenuValue(options[index]?.value)) {
      return index;
    }
    index += direction;
  }
  return -1;
}

/**
 * Returns the printable single character a key press types, or null for
 * control/escape sequences.
 */
export function getPrintableKeyText(key: RawKeyEvent): string | null {
  if (key.ctrl || key.meta) {
    return null;
  }
  if (key.name === "space") {
    return " ";
  }
  if (!key.sequence || Array.from(key.sequence).length !== 1) {
    return null;
  }
  const firstCharCode = key.sequence.charCodeAt(0);
  if (firstCharCode < 32 || firstCharCode === 127) {
    return null;
  }
  return key.sequence;
}
