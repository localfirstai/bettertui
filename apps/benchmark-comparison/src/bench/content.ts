const FILLER_WORDS = [
  "alpha",
  "bravo",
  "charlie",
  "delta",
  "echo",
  "foxtrot",
  "glass",
  "harbor",
  "iris",
  "juliet",
  "kilo",
  "lima",
  "mango",
  "november",
  "oscar",
  "papa",
  "quantum",
  "romeo",
  "sierra",
  "tango",
  "uniform",
  "victor",
  "whiskey",
  "xray",
  "yankee",
  "zulu",
];

export function filler(i: number, words: number): string {
  const parts: string[] = [];
  for (let w = 0; w < words; w++) {
    parts.push(FILLER_WORDS[(i * 7 + w * 13) % FILLER_WORDS.length]);
  }
  return parts.join(" ");
}

export function rowText(i: number): string {
  return `Row ${i}: ${filler(i, 6)}`;
}

export function cellText(row: number, col: number): string {
  return `${filler(row * 20 + col, 2)} ${((row + 1) * (col + 1)) % 9973}`;
}

export function markdownLine(i: number): string {
  if (i % 25 === 0) return `${"#".repeat((i % 3) + 1)} Section ${i} — ${filler(i, 4)}`;
  if (i % 25 === 3) return `${"- ".repeat(1)}item: ${filler(i, 5)}`;
  if (i % 25 === 7) return `> quote ${filler(i, 6)}`;
  if (i % 25 === 11) return "```";
  if (i % 25 === 12) return `const v${i} = compute(${i}, "${filler(i, 2)}");`;
  return filler(i, 9);
}

export function statText(i: number): string {
  return `metric_${i}: ${((i * 7919) % 100000) / 100} ${["ms", "req/s", "%", "MB"][i % 4]}`;
}
