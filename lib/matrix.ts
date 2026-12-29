// The decision-matrix engine: pure functions, no React, no DOM.
// Shared by the tool component, the verify scripts and any server code, so the
// numbers the page shows are exactly the numbers tests recompute.

export type Criterion = { name: string; weight: number };
export type MatrixInput = {
  options: string[];
  criteria: Criterion[];
  // scores[optionIndex][criterionIndex]; null = blank cell.
  scores: (number | null)[][];
};

export type Contribution = { criterion: string; weight: number; score: number; part: number };

export type RankedOption = {
  name: string;
  total: number;
  contributions: Contribution[];
};

export type MatrixError = { message: string; option?: string; criterion?: string };

export type MatrixResult = {
  ok: boolean;
  error?: MatrixError;
  ranked?: RankedOption[];
  // Normalized weight per criterion (w_i / W), in criterion order.
  normalized?: number[];
  totalWeight?: number;
  winner?: { name: string; total: number } | null;
  tie?: { names: string[]; total: number } | null;
};

export const ALL_ZERO_MESSAGE =
  "All weights are zero. Set at least one weight above 0 to rank.";

export function fmt2(x: number): string {
  return x.toFixed(2);
}

// 8.10 -> "8.1", 8.00 -> "8", 8.993 -> "8.99": for headline lines.
export function trim2(x: number): string {
  return fmt2(x).replace(/\.?0+$/, "");
}

function cleanName(raw: string, fallback: string): string {
  const t = raw.trim();
  return t.length ? t : fallback;
}

export function computeMatrix(input: MatrixInput): MatrixResult {
  const options = input.options.map((o, i) => cleanName(o, `Option ${i + 1}`));
  const criteria = input.criteria.map((c, i) => ({
    name: cleanName(c.name, `Criterion ${i + 1}`),
    weight: c.weight,
  }));

  if (options.length === 0 || criteria.length === 0) {
    return {
      ok: false,
      error: {
        message:
          "Add at least one option and one criterion, then rank again.",
      },
    };
  }

  const totalWeight = criteria.reduce((s, c) => s + c.weight, 0);
  if (!(totalWeight > 0)) {
    return { ok: false, error: { message: ALL_ZERO_MESSAGE } };
  }

  const normalized = criteria.map((c) => c.weight / totalWeight);

  // Validate only criteria that carry weight; zero-weight columns are ignored.
  for (let j = 0; j < criteria.length; j++) {
    const c = criteria[j];
    if (!(c.weight > 0)) continue;
    for (let i = 0; i < options.length; i++) {
      const s = input.scores[i]?.[j];
      if (s === null || s === undefined || Number.isNaN(s) || s < 1 || s > 10) {
        return {
          ok: false,
          error: {
            message: `Enter a score from 1 to 10 for ${options[i]} on ${c.name}.`,
            option: options[i],
            criterion: c.name,
          },
        };
      }
    }
  }

  const ranked: RankedOption[] = options.map((name, i) => {
    const contributions: Contribution[] = criteria.map((c, j) => {
      const score = input.scores[i][j] ?? 0;
      const weight = c.weight > 0 ? normalized[j] : 0;
      return { criterion: c.name, weight, score, part: weight * score };
    });
    const total = contributions.reduce((s, x) => s + x.part, 0);
    return { name, total, contributions };
  });

  ranked.sort((a, b) => b.total - a.total);

  const top = ranked[0];
  const tied = ranked.filter((r) => r.total === top.total).map((r) => r.name);

  return {
    ok: true,
    ranked,
    normalized,
    totalWeight,
    winner: tied.length === 1 ? { name: top.name, total: top.total } : null,
    tie:
      tied.length > 1
        ? { names: tied, total: top.total }
        : null,
  };
}

// ---------------------------------------------------------------------------
// CSV import. Documented layout: header row is criterion,<weight>,<options...>;
// each row is <criterion name>,<weight>,<scores...>. The weight column is read
// positionally (the header's second label is not relied on), blank weight
// cells are skipped so a shifted row still reads weight-then-scores, extra
// score cells are ignored, and scores outside 1-10 are clamped on import.
// ---------------------------------------------------------------------------

function clampScore(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.min(10, Math.max(1, v));
}

export function parseCsv(text: string): { matrix?: MatrixInput; error?: string } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { error: "The file needs a header row and at least one criterion row." };
  }
  const split = (line: string) => line.split(",").map((c) => c.trim());
  const header = split(lines[0]);
  const optionNames = header.slice(2).filter((h, i, arr) => !(h === "" && i === arr.length - 1));
  if (optionNames.length === 0) {
    return { error: "The header row needs at least one option column after criterion and weight." };
  }

  const criteria: Criterion[] = [];
  const rows: { scores: (number | null)[] }[] = optionNames.map(() => ({ scores: [] }));

  for (const line of lines.slice(1)) {
    // Split plainly, then drop a blank weight cell (position 1) only.
    const raw = split(line);
    const crit = cleanName(raw[0] ?? "", `Criterion ${criteria.length + 1}`);
    let weightCell = raw[1] ?? "";
    let scoreCells = raw.slice(2);
    if (weightCell === "" && scoreCells.length > optionNames.length) {
      // Shifted row: the weight follows the blank cell.
      weightCell = scoreCells[0];
      scoreCells = scoreCells.slice(1);
    }
    const weight = weightCell === "" ? 0 : Number(weightCell);
    criteria.push({ name: crit, weight: Number.isNaN(weight) || weight < 0 ? 0 : weight });
    for (let i = 0; i < optionNames.length; i++) {
      const cell = scoreCells[i];
      if (cell === undefined || cell === "") {
        rows[i].scores.push(null);
      } else {
        const v = Number(cell);
        rows[i].scores.push(Number.isNaN(v) ? null : clampScore(v));
      }
    }
  }

  return {
    matrix: {
      options: optionNames,
      criteria,
      scores: rows.map((r) => r.scores),
    },
  };
}

// ---------------------------------------------------------------------------
// CSV export with formula-injection-safe cells (OWASP CSV injection): values
// that begin with =, +, - or @ are quoted and prefixed with an apostrophe so a
// label like =SUM(A1:A9) cannot execute when the file is opened.
// ---------------------------------------------------------------------------

function safeCell(raw: string): string {
  const t = raw.replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(t)) return `"'${t}"`;
  if (/[",\n]/.test(t)) return `"${t}"`;
  return t;
}

export function exportCsv(input: MatrixInput): string {
  const out: string[] = [];
  out.push(
    ["criterion", "weight", ...input.options.map((o) => cleanName(o, "Option"))]
      .map(safeCell)
      .join(","),
  );
  input.criteria.forEach((c, j) => {
    const cells = [safeCell(cleanName(c.name, "Criterion")), String(c.weight)];
    input.options.forEach((_o, i) => {
      const s = input.scores[i]?.[j];
      cells.push(s === null || s === undefined ? "" : String(s));
    });
    out.push(cells.join(","));
  });
  return out.join("\n") + "\n";
}

// ---------------------------------------------------------------------------
// Sensitivity: for the leading pair, the raw weight of one criterion at which
// the lead changes hands (totals share the divisor W, so the flip point is
// linear in that weight while the others stay fixed).
// ---------------------------------------------------------------------------

export type FlipPoint = {
  criterion: string;
  leader: string;
  runner: string;
  currentWeight: number;
  flipAt: number | null; // null: no single weight change on this criterion flips the lead
  direction: "above" | "below";
};

export function flipPoints(input: MatrixInput, result: MatrixResult): FlipPoint[] {
  if (!result.ok || !result.ranked || result.ranked.length < 2) return [];
  const leader = result.ranked[0];
  const runner = result.ranked[1];
  const W = result.totalWeight ?? 0;
  const leadIdx = input.options.findIndex(
    (_o, i) => (input.options[i] ?? "").trim() === "" ? false : leader.name === (input.options[i].trim() || `Option ${i + 1}`),
  );
  const runIdx = input.options.findIndex(
    (_o, i) => (input.options[i] ?? "").trim() === "" ? false : runner.name === (input.options[i].trim() || `Option ${i + 1}`),
  );

  return input.criteria.map((c, j) => {
    const sL = input.scores[leadIdx]?.[j] ?? 0;
    const sR = input.scores[runIdx]?.[j] ?? 0;
    const diff = sL - sR;
    if (diff === 0 || !(c.weight > 0) || !(W > 0)) {
      return {
        criterion: c.name,
        leader: leader.name,
        runner: runner.name,
        currentWeight: c.weight,
        flipAt: null,
        direction: "above" as const,
      };
    }
    // f(w) = margin(w) between leader and runner with criterion j at raw weight w.
    // Margin is (numL - numR)/W; numD = Σ w_k(s_kL - s_kR). Solve numD(w) = 0.
    let numD = 0;
    input.criteria.forEach((ck, k) => {
      const skL = input.scores[leadIdx]?.[k] ?? 0;
      const skR = input.scores[runIdx]?.[k] ?? 0;
      numD += ck.weight * (skL - skR);
    });
    const numD0 = numD - c.weight * diff;
    const flipAt = -numD0 / diff;
    return {
      criterion: c.name,
      leader: leader.name,
      runner: runner.name,
      currentWeight: c.weight,
      flipAt: flipAt >= 0 ? flipAt : null,
      direction: diff > 0 ? ("above" as const) : ("below" as const),
    };
  });
}

export function flipSentence(f: FlipPoint): string {
  if (f.flipAt === null) {
    return `${f.criterion}: no single weight change moves ${f.leader} below ${f.runner}.`;
  }
  const at = trim2(f.flipAt);
  return `${f.criterion}: ${f.leader} stays ahead of ${f.runner} while this weight stays ${
    f.direction
  } ${at}${f.direction === "above" ? "" : ""} (now ${trim2(f.currentWeight)}).`;
}
