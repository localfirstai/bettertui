/** Decoded cell from an ANSI terminal output stream. */
export interface AnsiGridCell {
  ch: string;
  fg: string;
  bg: string;
}

const ESC = "\u001b";
const ANSI_RE = new RegExp(
  `${ESC}\\[[0-9;?=!><]*[A-Za-z~@^]|${ESC}][^\\u0007${ESC}]*(?:\\u0007|${ESC}\\\\)|${ESC}[^[]`,
  "g",
);

/** Strip CSI, OSC, and single-byte ANSI escape sequences from `input`. */
export function stripAnsi(input: string): string {
  return input.replace(ANSI_RE, "").replaceAll(ESC, "");
}

/**
 * Decode cursor-positioned ANSI engine output into a 2D cell grid with
 * character, foreground, and background values per cell.
 */
export function parseAnsiGrid(ansi: string, width: number, height: number): AnsiGridCell[][] {
  const grid: AnsiGridCell[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({
      ch: " ",
      fg: "default",
      bg: "default",
    })),
  );

  let cx = 0;
  let cy = 0;
  let fg = "default";
  let bg = "default";
  let i = 0;

  while (i < ansi.length) {
    if (ansi[i] !== ESC) {
      if (ansi[i] === "\n") {
        cy++;
        cx = 0;
      } else if (ansi[i] === "\r") {
        cx = 0;
      } else if (cy >= 0 && cy < height && cx >= 0 && cx < width) {
        const cell = grid[cy]?.[cx];
        if (cell) {
          cell.ch = ansi[i] ?? " ";
          cell.fg = fg;
          cell.bg = bg;
        }
        cx++;
      }
      i++;
      continue;
    }

    i++;
    if (i >= ansi.length) break;

    if (ansi[i] === "[") {
      i++;
      const paramStart = i;
      while (i < ansi.length && (ansi[i] ?? "") >= " " && (ansi[i] ?? "") < "@") i++;
      const finalByte = ansi[i];
      const params = ansi.slice(paramStart, i);
      i++;

      if (finalByte === "H" || finalByte === "f") {
        const parts = params.split(";");
        cy = Math.max(0, (Number.parseInt(parts[0] ?? "1", 10) || 1) - 1);
        cx = Math.max(0, (Number.parseInt(parts[1] ?? "1", 10) || 1) - 1);
      } else if (finalByte === "m") {
        const parts = params.split(";").map((p) => Number.parseInt(p, 10) || 0);
        let pi = 0;
        while (pi < parts.length) {
          const code = parts[pi] ?? 0;
          if (code === 0) {
            fg = "default";
            bg = "default";
          } else if (code === 38 && parts[pi + 1] === 2) {
            fg = `rgb(${parts[pi + 2]},${parts[pi + 3]},${parts[pi + 4]})`;
            pi += 4;
          } else if (code === 48 && parts[pi + 1] === 2) {
            bg = `rgb(${parts[pi + 2]},${parts[pi + 3]},${parts[pi + 4]})`;
            pi += 4;
          } else if (code === 39) {
            fg = "default";
          } else if (code === 49) {
            bg = "default";
          } else if (code >= 30 && code <= 37) {
            fg = `ansi(${code})`;
          } else if (code >= 40 && code <= 47) {
            bg = `ansi(${code})`;
          }
          pi++;
        }
      }
    } else if (ansi[i] === "]") {
      while (
        i < ansi.length &&
        ansi[i] !== "\u0007" &&
        !(ansi[i] === ESC && ansi[i + 1] === "\\")
      ) {
        i++;
      }
      if (ansi[i] === ESC) i += 2;
      else i++;
    } else {
      i++;
    }
  }

  return grid;
}

/**
 * Decode cursor-positioned ANSI engine output into an array of trimmed plain
 * text lines of dimension `width` by `height`.
 */
export function ansiToTextGrid(ansi: string, width: number, height: number): string[] {
  return parseAnsiGrid(ansi, width, height).map((row) =>
    row
      .map((cell) => cell.ch)
      .join("")
      .replace(/\s+$/, ""),
  );
}
