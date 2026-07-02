/**
 * 유사도 검색 엔진
 */
const FaultSimilarity = (() => {
  const WEIGHTS = {
    log: 0.4,
    symptom: 0.25,
    equipment: 0.15,
    firmware: 0.1,
    faultTypeHint: 0.1,
  };

  function uniqueTokens(tokens) {
    return [...new Set(tokens)];
  }

  function overlapRatio(aTokens, bTokens) {
    const a = uniqueTokens(aTokens);
    const b = uniqueTokens(bTokens);
    if (!a.length || !b.length) return 0;
    const bSet = new Set(b);
    const intersection = a.filter((t) => bSet.has(t)).length;
    return intersection / Math.sqrt(a.length * b.length);
  }

  function logKeywordScore(input, record) {
    const inputCodes = input.errorCodes.map((c) => c.toUpperCase());
    const recordLog = `${record.log_message || ""}`.toUpperCase();
    if (!inputCodes.length) {
      return overlapRatio(
        FaultParser.tokenize(input.logMessage),
        FaultParser.tokenize(record.log_message)
      );
    }

    let hits = 0;
    for (const code of inputCodes) {
      if (recordLog.includes(code)) hits += 1;
    }
    const codeScore = hits / inputCodes.length;

    const tokenScore = overlapRatio(
      FaultParser.tokenize(input.logMessage),
      FaultParser.tokenize(record.log_message)
    );

    return Math.max(codeScore, tokenScore * 0.8);
  }

  function firmwareProximity(inputVersion, recordVersion) {
    const a = FaultParser.parseVersion(inputVersion);
    const b = FaultParser.parseVersion(recordVersion);
    if (!a || !b) return 0;

    if (a.major === b.major && a.minor === b.minor && a.patch === b.patch) return 1;
    if (a.major === b.major && a.minor === b.minor) return 0.85;
    if (a.major === b.major) return 0.6;
    return 0.2;
  }

  function equipmentMatch(inputType, recordType) {
    if (!inputType || !recordType) return 0;
    const a = inputType.toLowerCase().trim();
    const b = recordType.toLowerCase().trim();
    if (a === b) return 1;
    if (a.includes(b) || b.includes(a)) return 0.7;
    return 0;
  }

  function compute(input, record, faultTypeHint) {
    const logScore = logKeywordScore(input, record);
    const symptomScore = overlapRatio(
      FaultParser.tokenize(`${input.symptom} ${input.reportText}`),
      FaultParser.tokenize(record.symptom)
    );
    const equipScore = equipmentMatch(input.equipmentType, record.equipment_type);
    const fwScore = firmwareProximity(input.firmwareVersion, record.firmware_version);
    const typeScore =
      faultTypeHint && record.fault_type === faultTypeHint ? 1 : record.fault_type ? 0.3 : 0;

    const total =
      WEIGHTS.log * logScore +
      WEIGHTS.symptom * symptomScore +
      WEIGHTS.equipment * equipScore +
      WEIGHTS.firmware * fwScore +
      WEIGHTS.faultTypeHint * typeScore;

    return {
      similarity: Math.round(total * 100),
      breakdown: {
        log: Math.round(logScore * 100),
        symptom: Math.round(symptomScore * 100),
        equipment: Math.round(equipScore * 100),
        firmware: Math.round(fwScore * 100),
        faultType: Math.round(typeScore * 100),
      },
    };
  }

  function search(input, history, options = {}) {
    const topN = options.topN ?? 5;
    const faultTypeHint = options.faultTypeHint;

    const scored = history
      .map((record) => {
        const result = compute(input, record, faultTypeHint);
        return { record, ...result };
      })
      .filter((item) => item.similarity > 0)
      .sort((a, b) => b.similarity - a.similarity);

    return scored.slice(0, topN);
  }

  function aggregateField(similarCases, field) {
    const counts = new Map();
    for (const item of similarCases) {
      const value = FaultParser.normalizeText(item.record[field]);
      if (!value) continue;
      const prev = counts.get(value) || { count: 0, cases: [] };
      prev.count += 1;
      prev.cases.push(item.record.case_id);
      counts.set(value, prev);
    }

    return [...counts.entries()]
      .map(([value, data]) => ({
        value,
        count: data.count,
        caseIds: data.cases,
        ratio: similarCases.length ? Math.round((data.count / similarCases.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }

  return { search, aggregateField, compute };
})();
