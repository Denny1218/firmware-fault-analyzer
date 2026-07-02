/**
 * 규칙 기반 장애 유형 분류
 */
const FaultClassifier = (() => {
  let keywordMap = null;
  let faultTypes = [];

  function init(keywordsData) {
    keywordMap = keywordsData.keywords || {};
    faultTypes = keywordsData.faultTypes || Object.keys(keywordMap);
  }

  function scoreByKeywords(text, errorCodes) {
    const haystack = `${text} ${errorCodes.join(" ")}`.toLowerCase();
    const scores = {};

    for (const type of faultTypes) {
      const keywords = keywordMap[type] || [];
      let score = 0;
      const matched = [];

      for (const keyword of keywords) {
        const kw = keyword.toLowerCase();
        if (haystack.includes(kw)) {
          score += kw.length >= 6 ? 2 : 1;
          matched.push(keyword);
        }
      }

      if (score > 0) {
        scores[type] = { score, matched };
      }
    }

    return scores;
  }

  function scoreBySimilarCases(similarCases) {
    const scores = {};
    if (!similarCases?.length) return scores;

    similarCases.slice(0, 5).forEach((item, index) => {
      const weight = 5 - index;
      const type = item.record.fault_type;
      if (!type) return;
      scores[type] = (scores[type] || 0) + weight * item.similarity;
    });

    return scores;
  }

  function toRankedList(keywordScores, caseScores, similarCases) {
    const combined = {};

    for (const [type, data] of Object.entries(keywordScores)) {
      combined[type] = (combined[type] || 0) + data.score * 10;
    }

    for (const [type, score] of Object.entries(caseScores)) {
      combined[type] = (combined[type] || 0) + score * 0.4;
    }

    const ranked = Object.entries(combined)
      .map(([type, score]) => ({ type, score }))
      .sort((a, b) => b.score - a.score);

    if (!ranked.length) {
      return {
        primary: "기타 / 미분류",
        confidence: 30,
        candidates: [{ type: "기타 / 미분류", score: 0, reason: "매칭된 키워드 없음" }],
        reasons: ["분류 키워드와 유사 사례가 충분하지 않습니다."],
      };
    }

    const top = ranked[0];
    const total = ranked.reduce((sum, r) => sum + r.score, 0);
    const confidence = Math.min(98, Math.round((top.score / total) * 100) || 50);

    const keywordTop = keywordScores[top.type];
    const reasons = [];
    if (keywordTop?.matched?.length) {
      reasons.push(`키워드 매칭: ${keywordTop.matched.slice(0, 5).join(", ")}`);
    }
    const caseHits = similarCases?.filter((c) => c.record.fault_type === top.type).length || 0;
    if (caseHits > 0) {
      reasons.push(`유사 사례 ${caseHits}건에서 동일 유형 확인`);
    }

    return {
      primary: top.type,
      confidence,
      candidates: ranked.slice(0, 3).map((r) => ({
        type: r.type,
        score: Math.round(r.score),
        reason: keywordScores[r.type]?.matched?.slice(0, 3).join(", ") || "유사 사례 기반",
      })),
      reasons,
    };
  }

  function classify(input, similarCases = []) {
    const keywordScores = scoreByKeywords(input.combinedText, input.errorCodes);
    const caseScores = scoreBySimilarCases(similarCases);
    return toRankedList(keywordScores, caseScores, similarCases);
  }

  return { init, classify };
})();
