import type { ComponentType } from "react";

export type {
  AppTheme,
  ComponentTheme,
  ThemeMode,
  ThemeTokens,
} from "../constants/theme";

/**
 * A single example entry in the launcher registry.
 *
 * The React port mirrors the vanilla registry shape, but instead of
 * `run`/`destroy` callbacks each example is a React component rendered via
 * `createRoot` inside the shared renderer.
 */
export interface ExampleDefinition {
  name: string;
  description: string;
  Component?: ComponentType;
  unavailableMessage?: string;
}

export interface ExampleSection {
  category: string;
  examples: readonly ExampleDefinition[];
}

export type MenuOptionValue =
  | { kind: "category"; category: string }
  | { kind: "spacer" }
  | { kind: "message" }
  | { kind: "example"; example: ExampleDefinition };

export type MenuFocusArea = "filter" | "list";
