/**
 * 입력 정규화 및 로그 파싱
 */
const FaultParser = (() => {
  const ERROR_PATTERNS = [
    /\bERR_[A-Z0-9_]+\b/gi,
    /\b0x[0-9A-Fa-f]+\b/g,
    /\b[A-Z]{2,}_(?:FAIL|ERR|TIMEOUT|HANG|DOWN|WARN)\b/g,
  ];

  function normalizeText(text) {
    return String(text || "")
      .replace(/\r\n/g, "\n")
      .replace(/\t/g, " ")
      .replace(/[ ]{2,}/g, " ")
      .trim();
  }

  function extractErrorCodes(...texts) {
    const codes = new Set();
    for (const text of texts) {
      const normalized = normalizeText(text);
      for (const pattern of ERROR_PATTERNS) {
        const matches = normalized.match(pattern);
        if (matches) {
          matches.forEach((m) => codes.add(m.toUpperCase()));
        }
      }
    }
    return [...codes];
  }

  function tokenize(text) {
    const normalized = normalizeText(text).toLowerCase();
    return normalized
      .split(/[\s,;|/\\()[\]{}<>:"'+=\-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
  }

  function parseVersion(version) {
    const match = String(version || "").match(/(\d+)\.(\d+)(?:\.(\d+))?/);
    if (!match) return null;
    return {
      major: Number(match[1]),
      minor: Number(match[2]),
      patch: Number(match[3] || 0),
      raw: match[0],
    };
  }

  function parseRawReport(text) {
    const normalized = normalizeText(text);
    const result = {
      equipmentType: "",
      equipmentNo: "",
      location: "",
      firmwareVersion: "",
      symptom: "",
      priorActions: "",
    };

    const versionMatch = normalized.match(/v?\d+\.\d+(?:\.\d+)?/i);
    if (versionMatch) result.firmwareVersion = versionMatch[0].replace(/^v/i, "v");

    const eqNoMatch = normalized.match(/(?:장비\s*(?:번호|No\.?)|EQ[-\s]?)(\w[\w-]*)/i);
    if (eqNoMatch) result.equipmentNo = eqNoMatch[1].startsWith("-") ? `EQ${eqNoMatch[1]}` : eqNoMatch[1];

    const lines = normalized.split("\n").filter(Boolean);
    if (lines.length) result.symptom = lines[0].slice(0, 200);

    return result;
  }

  function collectInput(form) {
    const reportText = normalizeText(form.reportText);
    const logMessage = normalizeText(form.logMessage);
    const symptom = normalizeText(form.symptom);
    const priorActions = normalizeText(form.priorActions);

    const parsed = parseRawReport(reportText);
    const combinedText = [reportText, symptom, logMessage, priorActions].filter(Boolean).join("\n");

    return {
      reportText,
      equipmentType: form.equipmentType || parsed.equipmentType,
      equipmentNo: form.equipmentNo || parsed.equipmentNo,
      location: form.location || parsed.location,
      firmwareVersion: form.firmwareVersion || parsed.firmwareVersion,
      symptom: symptom || parsed.symptom || reportText.slice(0, 200),
      logMessage,
      priorActions,
      errorCodes: extractErrorCodes(logMessage, reportText, symptom),
      tokens: tokenize(combinedText),
      combinedText,
      analyzedAt: new Date().toISOString(),
    };
  }

  return {
    normalizeText,
    extractErrorCodes,
    tokenize,
    parseVersion,
    parseRawReport,
    collectInput,
  };
})();
