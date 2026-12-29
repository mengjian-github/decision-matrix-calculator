"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import {
  ALL_ZERO_MESSAGE,
  computeMatrix,
  exportCsv,
  flipPoints,
  flipSentence,
  fmt2,
  parseCsv,
  type MatrixInput,
} from "@/lib/matrix";
import type { ToolStrings } from "@/lib/ui-strings";

// ---------------------------------------------------------------------------
// The decision matrix tool. Options down the side, criteria across the top,
// one weight per criterion, one score per cell. The ranking recomputes from
// the grid the visitor actually typed, never from a stored sample.
// ---------------------------------------------------------------------------

type Grid = {
  options: string[];
  criteria: { name: string; weight: string }[];
  scores: string[][];
};

function cleanName(raw: string, fallback: string): string {
  const t = raw.trim();
  return t.length ? t : fallback;
}

function toNumber(raw: string): number | null {
  if (raw.trim() === "") return null;
  const v = Number(raw);
  return Number.isNaN(v) ? null : v;
}

const EMPTY_GRID: Grid = {
  options: ["", "", ""],
  criteria: [
    { name: "", weight: "" },
    { name: "", weight: "" },
    { name: "", weight: "" },
  ],
  scores: [
    ["", "", ""],
    ["", "", ""],
    ["", "", ""],
  ],
};

const VENDOR_SAMPLE: MatrixInput = {
  options: ["Vendor A", "Vendor B", "Vendor C"],
  criteria: [
    { name: "Price", weight: 4 },
    { name: "Support", weight: 3 },
    { name: "Reliability", weight: 2 },
    { name: "Onboarding", weight: 1 },
  ],
  scores: [
    [8, 7, 9, 8],
    [8, 8, 8, 8],
    [9, 8, 7, 7],
  ],
};

const JOB_SAMPLE: MatrixInput = {
  options: ["Offer A", "Offer B", "Offer C"],
  criteria: [
    { name: "Salary", weight: 5 },
    { name: "Commute", weight: 3 },
    { name: "Growth", weight: 4 },
    { name: "Team", weight: 2 },
  ],
  scores: [
    [8, 6, 9, 7],
    [9, 4, 6, 8],
    [7, 9, 8, 6],
  ],
};

function gridFrom(m: MatrixInput): Grid {
  return {
    options: [...m.options],
    criteria: m.criteria.map((c) => ({ name: c.name, weight: String(c.weight) })),
    scores: m.scores.map((row) => row.map((s) => (s === null ? "" : String(s)))),
  };
}

function gridToMatrix(g: Grid): MatrixInput {
  return {
    options: g.options,
    criteria: g.criteria.map((c) => ({ name: c.name, weight: toNumber(c.weight) ?? 0 })),
    scores: g.scores.map((row) => row.map(toNumber)),
  };
}

export default function MatrixTool({ strings }: { strings: ToolStrings }) {
  const [grid, setGrid] = useState<Grid>(EMPTY_GRID);
  const [started, setStarted] = useState(false);
  const [undo, setUndo] = useState<Grid | null>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const firstEmpty = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const namedOptions = grid.options.some((o) => o.trim().length > 0);
  const namedCriteria = grid.criteria.some((c) => c.name.trim().length > 0);
  const anyWeight = grid.criteria.some((c) => (toNumber(c.weight) ?? 0) > 0);
  const ready = namedOptions && namedCriteria && anyWeight;

  const matrix = useMemo(() => gridToMatrix(grid), [grid]);
  const result = useMemo(() => (started ? computeMatrix(matrix) : null), [matrix, started]);
  const flips = useMemo(
    () => (result && result.ok ? flipPoints(matrix, result) : []),
    [matrix, result],
  );

  const state: "idle" | "success" | "error" = !result
    ? "idle"
    : result.ok
      ? "success"
      : "error";

  const setCell = (i: number, j: number, v: string) =>
    setGrid((g) => ({
      ...g,
      scores: g.scores.map((row, ri) => (ri === i ? row.map((c, ci) => (ci === j ? v : c)) : row)),
    }));

  const addCriterion = () =>
    setGrid((g) => ({
      ...g,
      criteria: [...g.criteria, { name: "", weight: "" }],
      scores: g.scores.map((row) => [...row, ""]),
    }));

  const removeCriterion = (j: number) =>
    setGrid((g) => ({
      ...g,
      criteria: g.criteria.filter((_, cj) => cj !== j),
      scores: g.scores.map((row) => row.filter((_, cj) => cj !== j)),
    }));

  const addOption = () =>
    setGrid((g) => ({
      ...g,
      options: [...g.options, ""],
      scores: [...g.scores, g.criteria.map(() => "")],
    }));

  const removeOption = (i: number) =>
    setGrid((g) => ({
      ...g,
      options: g.options.filter((_, oi) => oi !== i),
      scores: g.scores.filter((_, oi) => oi !== i),
    }));

  const applySample = (m: MatrixInput) => {
    setUndo(grid);
    setGrid(gridFrom(m));
    setFileError(null);
    setStatus({ tone: "ok", text: strings.csvSampleNote });
    setStarted(true);
  };

  const undoSample = () => {
    if (undo) {
      setGrid(undo);
      setUndo(null);
      setStatus(null);
    }
  };

  const onRank = useCallback(() => {
    if (!ready) {
      firstEmpty.current?.focus();
      setStatus({ tone: "error", text: strings.rankActionWaiting });
      return;
    }
    setStarted(true);
    setStatus(null);
  }, [ready, strings]);

  const downloadCsv = () => {
    try {
      const blob = new Blob([exportCsv(matrix)], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "decision-matrix.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      // Revoke later: revoking synchronously cancels the download in Chromium.
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setStatus({ tone: "ok", text: "decision-matrix.csv saved." });
    } catch {
      setStatus({ tone: "error", text: strings.exportFailed });
    }
  };

  const copyCsv = async () => {
    try {
      await navigator.clipboard.writeText(exportCsv(matrix));
      setStatus({ tone: "ok", text: strings.csvCopied });
    } catch {
      setStatus({ tone: "error", text: strings.exportFailed });
    }
  };

  const importCsv = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      if (parsed.error || !parsed.matrix) {
        setFileError(`${strings.fileErrorPrefix} ${parsed.error ?? ""}`.trim());
        return;
      }
      setUndo(grid);
      setGrid(gridFrom(parsed.matrix));
      setFileError(null);
      setStatus({ tone: "ok", text: "CSV loaded." });
      setStarted(true);
    } catch {
      setFileError(`${strings.fileErrorPrefix} Check the connection and try again.`);
    }
  };

  const totalWeight = grid.criteria.reduce((s, c) => s + (toNumber(c.weight) ?? 0), 0);
  const maxTotal = result && result.ranked ? Math.max(...result.ranked.map((r) => r.total), 1) : 1;

  return (
    <div
      className="ss-tool"
      id="tool"
      data-capability="weighted-matrix-editor"
      data-operation="rank"
      data-state={state}
    >
      <p className="ss-tool-hint">{strings.matrixHint}</p>

      <div className="mx-gridwrap">
        <table className="mx-table">
          <thead>
            <tr>
              <th scope="col" className="mx-corner">{strings.optionsColumnLabel}</th>
              {grid.criteria.map((c, j) => {
                const shown = cleanName(c.name, `Criterion ${j + 1}`);
                const norm =
                  totalWeight > 0 && (toNumber(c.weight) ?? 0) > 0
                    ? Math.round(((toNumber(c.weight) ?? 0) / totalWeight) * 100)
                    : 0;
                return (
                  <th scope="col" key={j} className="mx-crit">
                    <input
                      className="mx-name"
                      value={c.name}
                      placeholder={`${strings.criterionName} ${j + 1}`}
                      aria-label={`${strings.criterionName} ${j + 1}`}
                      onChange={(e) =>
                        setGrid((g) => ({
                          ...g,
                          criteria: g.criteria.map((x, ci) => (ci === j ? { ...x, name: e.target.value } : x)),
                        }))
                      }
                    />
                    <div className="mx-weight">
                      <input
                        className="mx-weightinput"
                        type="number"
                        min={0}
                        step={1}
                        value={c.weight}
                        placeholder="0"
                        aria-label={`${strings.weightForPrefix} ${shown}`}
                        data-weight-for={shown}
                        onChange={(e) =>
                          setGrid((g) => ({
                            ...g,
                            criteria: g.criteria.map((x, ci) => (ci === j ? { ...x, weight: e.target.value } : x)),
                          }))
                        }
                      />
                      <span className="mx-norm">{norm}{strings.normalizedLabel === "of total" ? `% ${strings.normalizedLabel}` : strings.normalizedLabel}</span>
                    </div>
                    <button
                      type="button"
                      className="mx-remove"
                      aria-label={`${strings.removeCriterion} ${shown}`}
                      onClick={() => removeCriterion(j)}
                    >
                      ×
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {grid.options.map((o, i) => {
              const shown = cleanName(o, `Option ${i + 1}`);
              return (
                <tr key={i} data-option-index={i}>
                  <th scope="row" className="mx-opt">
                    <input
                      className="mx-name"
                      value={o}
                      placeholder={`${strings.optionName} ${i + 1}`}
                      aria-label={`${strings.optionName} ${i + 1}`}
                      ref={i === 0 ? firstEmpty : undefined}
                      onChange={(e) =>
                        setGrid((g) => ({
                          ...g,
                          options: g.options.map((x, oi) => (oi === i ? e.target.value : x)),
                        }))
                      }
                    />
                  </th>
                  {grid.criteria.map((c, j) => {
                    const cShown = cleanName(c.name, `Criterion ${j + 1}`);
                    return (
                      <td key={j}>
                        <input
                          className="mx-score"
                          type="number"
                          min={1}
                          max={10}
                          step={1}
                          value={grid.scores[i]?.[j] ?? ""}
                          aria-label={`${strings.scoreForPrefix} ${shown} × ${cShown}`}
                          data-score-for={`${shown}:${cShown}`}
                          onChange={(e) => setCell(i, j, e.target.value)}
                        />
                      </td>
                    );
                  })}
                  <td className="mx-rowremove">
                    <button
                      type="button"
                      className="mx-remove"
                      aria-label={`${strings.removeOption} ${shown}`}
                      onClick={() => removeOption(i)}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {result && !result.ok && result.error ? (
        result.error.message === ALL_ZERO_MESSAGE ? (
          <p className="alert-error" role="alert">{result.error.message}</p>
        ) : (
          <p className="alert-error" role="alert">{result.error.message}</p>
        )
      ) : null}
      {fileError ? <p className="alert-error" role="alert">{fileError}</p> : null}

      <div className="mx-actions">
        <button type="button" className="ss-secondary" onClick={addCriterion}>{strings.addCriterion}</button>
        <button type="button" className="ss-secondary" onClick={addOption}>{strings.addOption}</button>
      </div>

      <div className="capability-actions">
        <button
          type="button"
          className="button primary ss-primary"
          data-jtbd-action="rank"
          aria-label="Calculate"
          aria-disabled={ready ? undefined : "true"}
          onClick={onRank}
        >
          {ready ? strings.rankAction : strings.rankActionWaiting}
        </button>
      </div>

      <div className="mx-samples" data-shipsite-sample="">
        <button type="button" className="ss-secondary" onClick={() => applySample(VENDOR_SAMPLE)}>
          {strings.tryVendorExample}
        </button>
        <button type="button" className="ss-secondary" onClick={() => applySample(JOB_SAMPLE)}>
          {strings.tryJobExample}
        </button>
        {undo ? (
          <button type="button" className="ss-secondary" onClick={undoSample}>
            {strings.resetSample}
          </button>
        ) : null}
        <button type="button" className="ss-secondary" onClick={() => fileRef.current?.click()}>
          {strings.importLabel}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          data-tool-input="csv-file"
          aria-label={strings.importLabel}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importCsv(f);
            e.target.value = "";
          }}
        />
      </div>

      <div className="mx-result" data-tool-output="" data-state={state}>
        {!result ? (
          <p className="mx-empty">{strings.emptyStateLine}</p>
        ) : result.ok && result.ranked ? (
          <>
            {result.winner ? (
              <p className="winner-banner">
                {strings.winnerPrefix}: {result.winner.name} — {fmt2(result.winner.total)}
              </p>
            ) : null}
            {result.tie ? (
              <p className="winner-banner winner-banner-tie">
                {strings.tieAtPrefix} {fmt2(result.tie.total)}: {result.tie.names.join(" and ")}
              </p>
            ) : null}

            <h3 className="mx-subhead">{strings.rankHeading}</h3>
            <ol className="mx-ranked">
              {result.ranked.map((r) => (
                <li key={r.name} className="rank-row">
                  <span className="rank-name">{r.name}</span>
                  <span className="bar-track">
                    <span
                      className="bar-fill"
                      style={{ width: `${Math.max((r.total / maxTotal) * 100, 4)}%` }}
                    />
                  </span>
                  <span className="rank-total">{fmt2(r.total)}</span>
                </li>
              ))}
            </ol>

            {result.winner ? (
              <>
                <h3 className="mx-subhead">{strings.formulaHeading}</h3>
                <p className="formula-strip">
                  {result.ranked[0].contributions
                    .filter((c) => c.weight > 0)
                    .map((c) => `${c.weight.toFixed(2)}×${c.score}`)
                    .join(" + ")}
                  {" = "}
                  {fmt2(result.ranked[0].total)}
                </p>
              </>
            ) : null}

            <h3 className="mx-subhead">{strings.contributionsHeading}</h3>
            <div className="mx-well">
              {result.ranked.map((r) => (
                <p key={r.name} className="mx-contrib">
                  <strong>{r.name}</strong>{" "}
                  {r.contributions
                    .filter((c) => c.weight > 0)
                    .map((c) => `${c.weight.toFixed(2)}×${c.score}`)
                    .join(" + ")}
                  {" = "}
                  {fmt2(r.total)}
                </p>
              ))}
            </div>

            {flips.length > 0 ? (
              <>
                <h3 className="mx-subhead">{strings.sensitivityHeading}</h3>
                <ul className="mx-flips">
                  {flips.map((f) => (
                    <li key={f.criterion}>{flipSentence(f)}</li>
                  ))}
                </ul>
              </>
            ) : null}

            <div className="export-actions">
              <button type="button" className="ss-secondary" onClick={downloadCsv}>{strings.downloadCsv}</button>
              <button type="button" className="ss-secondary" onClick={copyCsv}>{strings.copyCsv}</button>
              <button type="button" className="ss-secondary" onClick={() => window.print()}>{strings.printPdf}</button>
              <button
                type="button"
                className="ss-secondary"
                onClick={() => { setGrid(EMPTY_GRID); setUndo(null); setStarted(false); setStatus(null); }}
              >
                {strings.clearGrid}
              </button>
            </div>
            <p className="export-status" role="status" aria-live="polite">
              {status ? (
                <span className="status-line" data-tone={status.tone}>{status.text}</span>
              ) : null}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
