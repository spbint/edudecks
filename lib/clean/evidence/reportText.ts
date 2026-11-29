/** Exclude technical attachment fields while retaining the family's surrounding words. */
export function evidenceTextForSharing(value: string) {
  return value.split(/\r?\n/).map(line => line.trim()).filter(line =>
    !/^(?:worksheet\s*(?:href|url|link|id|resource)|source\s*:\s*(?:worksheet_evidence|my_pathways|my-capture|my_capture|learning moment)|photo\s*:\s*(?:attached|evidence\/|worksheet-evidence\/))/i.test(line) &&
    !(/^attachment/i.test(line) && /(?:evidence\/|worksheet-evidence\/|storage)/i.test(line)) &&
    !/^(?:worksheet-evidence\/|storage\/v1\/)/i.test(line)
  ).map(line => line.replace(/https?:\/\/[^\s]+\/storage\/v1\/[^\s]+/gi, "[private attachment]")).join("\n").trim();
}
