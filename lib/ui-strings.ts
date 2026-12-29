// Every word the site's own code writes for a visitor (tool labels, states,
// errors, aria-labels, chrome words) lives here by key. Pages pass
// uiStringsFor(language) to client tools as props; a client component never
// imports lib/site-config.

export type ToolStrings = {
  matrixTitle: string;
  matrixHint: string;
  optionsColumnLabel: string;
  addCriterion: string;
  addOption: string;
  removeCriterion: string;
  removeOption: string;
  criterionName: string;
  weightForPrefix: string;
  normalizedLabel: string;
  optionName: string;
  scoreForPrefix: string;
  importLabel: string;
  importHint: string;
  tryVendorExample: string;
  tryJobExample: string;
  rankAction: string;
  rankActionWaiting: string;
  rankNow: string;
  winnerPrefix: string;
  tieAtPrefix: string;
  rankHeading: string;
  formulaHeading: string;
  contributionsHeading: string;
  sensitivityHeading: string;
  downloadCsv: string;
  printPdf: string;
  clearGrid: string;
  resetSample: string;
  emptyResultHint: string;
  fileErrorPrefix: string;
  csvSampleNote: string;
  emptyStateLine: string;
  exportFailed: string;
  copyCsv: string;
  csvCopied: string;
};

const en: ToolStrings = {
  matrixTitle: "Your matrix, ranked",
  matrixHint:
    "Options down the side, criteria across the top. Weights and scores recalculate the ranking as you type.",
  optionsColumnLabel: "Options",
  addCriterion: "Add criterion",
  addOption: "Add option",
  removeCriterion: "Remove",
  removeOption: "Remove",
  criterionName: "Criterion name",
  weightForPrefix: "Weight for",
  normalizedLabel: "of total",
  optionName: "Option name",
  scoreForPrefix: "Score for",
  importLabel: "Import CSV",
  importHint: "Header row: criterion, weight, then one column per option.",
  tryVendorExample: "Try vendor example",
  tryJobExample: "Try job offer example",
  rankAction: "Rank my options",
  rankActionWaiting: "Add options and criteria to rank",
  rankNow: "Rank again",
  winnerPrefix: "Winner",
  tieAtPrefix: "Tie at",
  rankHeading: "Ranking",
  formulaHeading: "The winner's formula",
  contributionsHeading: "Where each option's total comes from",
  sensitivityHeading: "Weight sensitivity",
  downloadCsv: "Download CSV",
  printPdf: "Print / PDF",
  clearGrid: "Clear",
  resetSample: "Reset example",
  emptyResultHint: "",
  fileErrorPrefix: "Could not read that file.",
  csvSampleNote: "Header row: criterion, weight, one column per option.",
  emptyStateLine: "Add options, weights and scores to see the ranking.",
  exportFailed: "Export failed — try again.",
  copyCsv: "Copy CSV",
  csvCopied: "CSV copied to the clipboard.",
};

export function uiStringsFor(language: string): ToolStrings {
  return en;
}
