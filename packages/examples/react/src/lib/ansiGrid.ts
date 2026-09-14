/**
 * Minimal ANSI screen emulator for tests and probes.
 *
 * Turns cursor-positioned engine output (`\x1b[r;cH...`) into a plain text
 * grid so assertions can target visible content at a row/column.
 */
export function toGrid(raw: string, width: number, height: number): string[] {
  const grid: string[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => " "),
  );
  let row = 0;
  let col = 0;
  const ESC = "\u001b";
  let i = 0;
  const n = raw.length;
  while (i < n) {
    const ch = raw[i];
    if (ch === ESC) {
      if (raw[i + 1] === "[") {
        let j = i + 2;
        let params = "";
        while (j < n && !/[A-Za-z]/.test(raw[j])) {
          params += raw[j];
          j++;
        }
        const final = raw[j];
        if (final === "H" || final === "f") {
          const parts = params.split(";");
          row = (parts[0] ? Number.parseInt(parts[0], 10) : 1) - 1;
          col = (parts[1] ? Number.parseInt(parts[1], 10) : 1) - 1;
        }
        i = j + 1;
        continue;
      }
      if (raw[i + 1] === "]") {
        let j = i + 2;
        while (j < n && raw[j] !== "\u0007" && !(raw[j] === ESC && raw[j + 1] === "\\")) j++;
        i = raw[j] === ESC ? j + 2 : j + 1;
        continue;
      }
      i += 2;
      continue;
    }
    if (ch === "\n") {
      row++;
      col = 0;
      i++;
      continue;
    }
    if (ch === "\r") {
      col = 0;
      i++;
      continue;
    }
    if (row >= 0 && row < height && col >= 0 && col < width) {
      grid[row][col] = ch;
      col++;
    }
    i++;
  }
  return grid.map((r) => r.join("").replace(/\s+$/, ""));
}
