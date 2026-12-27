// Small, deterministic helpers for requests that can be handled exactly.
export function arithmetic(s) {
  const raw = s
    .toLowerCase()
    .replace(
      /^(what is|what's|calculate|evaluate|solve|compute|how much is)\s+/,
      "",
    )
    .replace(/[?.!]$/, "")
    .replace(/plus/g, "+")
    .replace(/minus/g, "-")
    .replace(/times|multiplied by/g, "*")
    .replace(/divided by/g, "/");
  return /\d/.test(raw) &&
    /[+*/^=\-]/.test(raw) &&
    /^[\d\sx+()*/^=.\-]+$/.test(raw)
    ? raw
    : null;
}
export function snippet(s) {
  const isPy = /python/i.test(s),
    js = /javascript|\bjs\b|typescript/i.test(s);
  if (!isPy && !js) return null;
  const rules = [
    [/add|sum/, "add", "a, b", "a + b", "a + b"],
    [/multiply|product/, "multiply", "a, b", "a * b", "a * b"],
    [/subtract/, "subtract", "a, b", "a - b", "a - b"],
    [
      /reverse/,
      "reverse",
      "text",
      "text[::-1]",
      'Array.from(text).reverse().join("")',
    ],
    [
      /palindrome/,
      "isPalindrome",
      "text",
      "text == text[::-1]",
      'text === Array.from(text).reverse().join("")',
    ],
    [
      /duplicate|unique/,
      "unique",
      "items",
      "list(dict.fromkeys(items))",
      "Array.from(new Set(items))",
    ],
    [
      /sort/,
      "sortNumbers",
      "items",
      "sorted(items)",
      "[...items].sort((a, b) => a - b)",
    ],
    [
      /average|mean/,
      "average",
      "items",
      "sum(items) / len(items) if items else None",
      "items.length ? items.reduce((a,b) => a+b, 0) / items.length : null",
    ],
  ];
  for (const [pattern, name, params, py, j] of rules) {
    if (!pattern.test(s.toLowerCase())) continue;
    if (
      ["add", "multiply", "subtract"].includes(name) &&
      !/(two|2) (numbers|integers|values|digits|floats)/i.test(s)
    )
      continue;
    return isPy
      ? "def " + name + "(" + params + "):\n    return " + py
      : "function " + name + "(" + params + ") {\n  return " + j + ";\n}";
  }
  return null;
}
export function reviewCode(s) {
  const findings = [];
  if (
    /(?:function|def)\s+(?:sum|add)\w*\(.*\)[^]*return\s+\w+\s*-\s*\w+/i.test(s)
  )
    findings.push(
      "The function name suggests addition, but the return statement subtracts. Check the operator. A test using 8 and 3 should give 11 for addition.",
    );
  if (/\bvar\s/.test(s))
    findings.push(
      "Prefer const for fixed bindings and let for reassignment to avoid function-scoped variables.",
    );
  if (/[^=!]=\=[^=]/.test(s) && /function|const|let|var/.test(s))
    findings.push("Use === when a comparison needs to preserve types.");
  if (/\.map\(.*=>\s*{[^}]*}/.test(s) && !s.includes("return"))
    findings.push("A block inside map needs a return value.");
  if (/\.innerHTML\s*=/.test(s))
    findings.push(
      "For plain text, assign textContent so markup is treated as text.",
    );
  return findings.join("\n\n");
}
export function verse(s, random) {
  const lines = s
      .toLowerCase()
      .split(/[,.;\n]/)
      .filter(Boolean),
    title = lines[0].trim().slice(0, 52);
  const rng = random(s),
    pick = (a) => a[Math.floor(rng() * a.length)];
  const place = pick([
    "platform",
    "rooftop",
    "side street",
    "corner shop",
    "hallway",
  ]);
  const hook = title + ", let the window shake\nOne more breath, one more take";
  return (
    "Verse 1\n" +
    pick(["Six on the clock", "Streetlights flicker", "Rain on the glass"]) +
    ", a pen in my hand\nI wrote “" +
    title +
    "” where the day began\nTwo taps on the table, a shoe on the floor\nThe " +
    place +
    " keeps time when I push through the door\n\nHook\n" +
    hook +
    "\n\nVerse 2\n" +
    pick(["I saved one line", "I found a rhyme", "I kept the beat"]) +
    " for the last train home\nCarved it in the air with the light from my phone\n" +
    (lines[1]?.trim().slice(0, 45) || title) +
    ", that sound in my chest\nI leave room for the silence to finish the rest\n\nHook\n" +
    hook
  );
}
