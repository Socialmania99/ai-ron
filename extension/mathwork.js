import { canvas, blob } from "./visual.js";
function precision(n) {
  return Math.abs(n) < 1e-10 ? "0" : Number(n.toPrecision(10)).toString();
}
function expression(raw) {
  const s = raw
    .replaceAll("×", "*")
    .replaceAll("÷", "/")
    .replaceAll("−", "-")
    .replaceAll("²", "^2")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  if (!s || s.length > 260)
    throw Error("Use a short expression, e.g. 2x + 4 = 10.");
  const node = math.parse(s);
  node.traverse((n) => {
    if (
      ![
        "OperatorNode",
        "ConstantNode",
        "ParenthesisNode",
        "SymbolNode",
        "FunctionNode",
      ].includes(n.type) ||
      (n.isSymbolNode &&
        !/^(x|pi|e|sin|cos|tan|log|sqrt|abs|exp|ceil|floor|round|asin|acos|atan)$/.test(
          n.name,
        )) ||
      (n.isOperatorNode && !["+", "-", "*", "/", "^", "%"].includes(n.op)) ||
      (n.isConstantNode && typeof n.value !== "number")
    )
      throw Error(
        "Use numbers, x, pi, arithmetic and standard functions only.",
      );
  });
  const compiled = node.compile();
  return {
    node,
    fn: (x) => {
      const y = compiled.evaluate({ x });
      return typeof y === "number" ? y : NaN;
    },
  };
}
export async function solve(raw) {
  await import("./vendor/math.js");
  const s = raw.trim().replace(/=$/, "");
  const [left, right, ...extra] = s.split("=");
  if (extra.length) throw Error("Enter one equation.");
  const a = expression(left),
    b = expression(right ?? "0");
  const f = (x) => a.fn(x) - b.fn(x);
  const hasX = /(^|[^a-z])x\b/i.test(s);
  if (!hasX) {
    let lines = [s];
    a.node.traverse((n) => {
      if (
        (n.isOperatorNode || n.isFunctionNode) &&
        !n.args.some((m) => m.isOperatorNode)
      )
        lines.push(n.toString() + " = " + precision(n.evaluate()));
    });
    const v = a.fn(0);
    if (!Number.isFinite(v))
      throw Error("No finite real result. Check the expression.");
    lines.push(
      right
        ? "Equality is " + (Math.abs(f(0)) < 1e-9 ? "true" : "false")
        : "Result = " + precision(v),
    );
    return [...new Set(lines)].join("\n");
  }
  let c = f(0),
    d = (f(1) - f(-1)) / 2,
    k = f(1) - d - c;
  if (
    ![0.3, 2, 4, -7].every(
      (v) => Math.abs(f(v) - (k * v * v + d * v + c)) < 1e-7,
    )
  )
    throw Error(
      "Use a linear or quadratic equation. For other functions, use Graphing calculator.",
    );
  let lines = [s, "Move all terms to the left."];
  if (Math.abs(k) < 1e-9) {
    if (!d) return c ? "No solution." : "All real numbers are solutions.";
    lines.push(
      precision(d) + "x = " + precision(-c),
      "Divide both sides by " + precision(d) + ".",
      "x = " + precision(-c / d),
    );
  } else {
    const D = d * d - 4 * k * c;
    lines.push(
      "a = " + precision(k) + ", b = " + precision(d) + ", c = " + precision(c),
      "b² − 4ac = " + precision(D),
      "x = (−b ± √D) / (2a)",
      D < 0
        ? "No real roots."
        : "x = " +
            [
              ...new Set(
                [1, -1].map((sign) =>
                  precision((-d + sign * Math.sqrt(D)) / (2 * k)),
                ),
              ),
            ].join(" or "),
    );
  }
  return lines.join("\n");
}
function chemistry(t) {
  const side = t.replace(/→|=>|=/, "->").split("->");
  if (side.length !== 2) throw Error("Use an equation such as H2 + O2 -> H2O.");
  const left = side[0].split("+"),
    compounds = [...left, ...side[1].split("+")].map((s) =>
      s.trim().replace(/^\d+\s*/, ""),
    ),
    elements = new Set();
  if (compounds.length > 18 || t.length > 350)
    throw Error("Enter a smaller equation.");
  const matrix = compounds.map((s, i) => {
    let stack = [{}],
      tokens = s.match(/[A-Z][a-z]?|\d+|[()]/g) || [];
    if (!s || tokens.join("") !== s)
      throw Error("Use simple formulas without ionic charge notation.");
    for (let j = 0; j < tokens.length; j++) {
      const token = tokens[j];
      if (token === "(") {
        stack.push({});
        continue;
      }
      if (/^\d/.test(token) || (token === ")" && stack.length < 2))
        throw Error("Check parentheses and subscripts.");
      const block = token === ")" ? stack.pop() : { [token]: 1 },
        cnt = /^\d/.test(tokens[j + 1]) ? Number(tokens[++j]) : 1;
      for (const [el, n] of Object.entries(block)) {
        elements.add(el);
        let obj = stack.at(-1);
        obj[el] = (obj[el] || 0) + n * cnt;
      }
    }
    if (stack.length > 1) throw Error("Unclosed group.");
    return stack[0];
  });
  const A = [...elements].map((el) =>
    matrix.map((o, j) => (o[el] || 0) * (j < left.length ? 1 : -1)),
  );
  let r = 0,
    piv = [];
  for (let j = 0; j < compounds.length && r < A.length; j++) {
    let row = A.findIndex((a, k) => k >= r && Math.abs(a[j]) > 1e-8);
    if (row < 0) continue;
    [A[r], A[row]] = [A[row], A[r]];
    const q = A[r][j];
    A[r] = A[r].map((v) => v / q);
    A.forEach((a, k) => {
      if (k !== r) A[k] = a.map((v, h) => v - A[r][h] * a[j]);
    });
    piv.push(j);
    r++;
  }
  const x = compounds.map(() => 1);
  piv.forEach(
    (p, i) =>
      (x[p] = -A[i].reduce((sum, v, j) => sum + (piv.includes(j) ? 0 : v), 0)),
  );
  for (let n = 1; n <= 10000; n++) {
    if (x.every((v) => v > 0 && Math.abs(v * n - Math.round(v * n)) < 1e-6)) {
      const coeff = x.map((v) => Math.round(v * n)),
        out = compounds.map((c, i) => (coeff[i] === 1 ? "" : coeff[i]) + c);
      return (
        out.slice(0, left.length).join(" + ") +
        " → " +
        out.slice(left.length).join(" + ") +
        "\n\nAtoms per side\n" +
        [...elements]
          .map(
            (el) =>
              el +
              "   " +
              left.reduce((a, _, i) => a + (matrix[i][el] || 0) * coeff[i], 0),
          )
          .join("\n")
      );
    }
  }
  throw Error(
    "No single positive balance found. Check the formulas on both sides.",
  );
}
export async function maths(id, o) {
  if (id === 19) return { text: chemistry(o.text) };
  if (id === 20) {
    const a = Number(o.a),
      b = Number(o.b),
      [name, op, unit, p] = [
        ["F = ma", "×", "N", a * b],
        ["v = d/t", "÷", "m/s", a / b],
        ["E = ½mv²", "×", "J", (a * b * b) / 2],
        ["P = W/t", "÷", "W", a / b],
      ][Number(o.phys)];
    if (!Number.isFinite(p)) throw Error("Time must be greater than zero.");
    return {
      text:
        name +
        "\n" +
        (o.phys == "2"
          ? "0.5 × " + a + " × " + b + "²"
          : a + " " + op + " " + b) +
        " = " +
        precision(p) +
        " " +
        unit,
    };
  }
  if (id === 58) {
    await import("./vendor/math.js");
    const { fn } = expression(o.text.replace(/^\s*y\s*=/i, "")),
      c = canvas(1000, 700),
      g = c.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 1000, 700);
    g.font = "16px Manrope, AiRonDeva, sans-serif";
    g.fillStyle = "#626688";
    for (let k = 0; k <= 1000; k += 50) {
      g.fillStyle = k === 500 ? "#606278" : "#ececf5";
      g.fillRect(k, 0, 2, 700);
      g.fillStyle = "#626688";
      if (k % 100 === 0) g.fillText(String(k / 50 - 10), k + 4, 371);
    }
    for (let k = 0; k <= 700; k += 50) {
      g.fillStyle = k === 350 ? "#606278" : "#ececf5";
      g.fillRect(0, k, 1000, 2);
      g.fillStyle = "#626688";
      if (k !== 350) g.fillText(String(7 - k / 50), 505, k - 4);
    }
    g.strokeStyle = "#6b49eb";
    g.lineWidth = 4;
    g.beginPath();
    let last = NaN,
      roots = [];
    for (let i = 0; i <= 2000; i++) {
      let x = i / 100 - 10,
        y = fn(x);
      if (!Number.isFinite(y) || Math.abs(y) > 100) {
        last = NaN;
        continue;
      }
      if (y === 0 || (last * y < 0 && Math.abs(last - y) < 2))
        roots.push(precision(y === 0 ? x : x - (0.01 * y) / (y - last)));
      if (Number.isFinite(last) && Math.abs(last - y) < 14)
        g.lineTo(i / 2, 350 - 50 * y);
      else g.moveTo(i / 2, 350 - 50 * y);
      last = y;
    }
    g.stroke();
    return {
      text:
        "y-intercept  " +
        (Number.isFinite(fn(0)) ? precision(fn(0)) : "undefined") +
        "\nApproximate zeros in view  " +
        (roots.slice(0, 18).join(", ") || "None sampled"),
      files: [await blob(c, "plot.png")],
    };
  }
  const text = await solve(o.text);
  if (id !== 74) return { text };
  const { GIFEncoder, quantize, applyPalette } = (
    await import("./vendor/gifenc.js")
  ).default;
  const gif = GIFEncoder(),
    lines = text.split("\n"),
    c = canvas(860, 400),
    g = c.getContext("2d");
  for (let i = 0; i < lines.length; i++) {
    g.fillStyle = "#17172b";
    g.fillRect(0, 0, 860, 400);
    g.fillStyle = "#b9a5ff";
    g.font = "22px Manrope, AiRonDeva, sans-serif";
    g.fillText("AiRon    /    " + (i + 1) + " of " + lines.length, 50, 58);
    g.fillStyle = "white";
    g.font = "bold 44px Manrope, AiRonDeva, sans-serif";
    g.fillText(lines[i], 50, 210, 755);
    g.fillStyle = "#8776ff";
    g.fillRect(0, 390, (860 * (i + 1)) / lines.length, 10);
    const data = g.getImageData(0, 0, 860, 400).data,
      p = quantize(data, 64);
    gif.writeFrame(applyPalette(data, p), 860, 400, {
      palette: p,
      delay: 1650,
    });
  }
  gif.finish();
  return {
    text,
    files: [
      {
        name: "solution.gif",
        blob: new Blob([gif.bytes()], { type: "image/gif" }),
      },
    ],
  };
}
