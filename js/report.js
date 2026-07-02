/**
 * 분석 보고서 생성
 */
const FaultReport = (() => {
  function formatDatetime(iso) {
    try {
      return new Date(iso).toLocaleString("ko-KR", { hour12: false });
    } catch {
      return iso;
    }
  }

  function buildSummary(input, classification, similarCases, causes, actions) {
    const lines = [];
    lines.push("[펌웨어 장애 분석 요약 보고서]");
    lines.push("─".repeat(40));
    lines.push("");
    lines.push("■ 접수 정보");
    lines.push(`  - 장비: ${input.equipmentType || "-"} / ${input.equipmentNo || "-"} / ${input.location || "-"}`);
    lines.push(`  - 펌웨어: ${input.firmwareVersion || "-"}`);
    lines.push(`  - 분석 시각: ${formatDatetime(input.analyzedAt)}`);
    if (input.errorCodes.length) {
      lines.push(`  - 추출 로그 코드: ${input.errorCodes.join(", ")}`);
    }
    lines.push("");
    lines.push("■ 자동 분류 결과");
    lines.push(`  - 1차 유형: ${classification.primary} (신뢰도 ${classification.confidence}%)`);
    if (classification.reasons.length) {
      lines.push(`  - 근거: ${classification.reasons.join(" / ")}`);
    }
    lines.push("");
    lines.push("■ 유사 과거 사례");
    if (!similarCases.length) {
      lines.push("  - 유사 사례 없음");
    } else {
      similarCases.forEach((item, idx) => {
        lines.push(
          `  ${idx + 1}. [${item.record.case_id}] 유사도 ${item.similarity}% — ${item.record.symptom} → ${item.record.action_taken}`
        );
      });
    }
    lines.push("");
    lines.push("■ 예상 원인 후보");
    if (!causes.length) {
      lines.push("  - 후보 없음 (유사 사례 부족)");
    } else {
      causes.slice(0, 5).forEach((c, idx) => {
        lines.push(`  ${idx + 1}. ${c.value} (${c.count}건, ${c.ratio}%)`);
      });
    }
    lines.push("");
    lines.push("■ 추천 조치");
    if (!actions.length) {
      lines.push("  - 추천 없음 (유사 사례 부족)");
    } else {
      actions.slice(0, 5).forEach((a, idx) => {
        lines.push(`  ${idx + 1}. ${a.value}`);
      });
    }
    if (input.priorActions) {
      lines.push("");
      lines.push("■ 이미 시도한 조치");
      lines.push(`  ${input.priorActions}`);
    }
    lines.push("");
    lines.push("■ 참고");
    lines.push("  - 본 보고서는 자동 분석 결과이며, 최종 판단은 담당자 확인이 필요합니다.");

    return lines.join("\n");
  }

  function buildHtml(input, classification, similarCases, causes, actions, textReport) {
    const similarRows = similarCases
      .map(
        (item) => `
      <tr>
        <td>${escapeHtml(item.record.case_id)}</td>
        <td><strong>${item.similarity}%</strong></td>
        <td>${escapeHtml(item.record.occurred_at || "-")}</td>
        <td>${escapeHtml(item.record.equipment_type)}</td>
        <td>${escapeHtml(item.record.symptom)}</td>
        <td>${escapeHtml(item.record.fault_type)}</td>
        <td>${escapeHtml(item.record.root_cause)}</td>
        <td>${escapeHtml(item.record.action_taken)}</td>
      </tr>`
      )
      .join("");

    const causeList = causes
      .slice(0, 5)
      .map((c, i) => `<li>${i + 1}. ${escapeHtml(c.value)} <span class="muted">(${c.count}건)</span></li>`)
      .join("");

    const actionList = actions
      .slice(0, 5)
      .map((a, i) => `<li>${i + 1}. ${escapeHtml(a.value)}</li>`)
      .join("");

    return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>펌웨어 장애 분석 보고서</title>
  <style>
    body { font-family: "Malgun Gothic", sans-serif; max-width: 960px; margin: 24px auto; padding: 0 16px; color: #1a2332; line-height: 1.6; }
    h1 { font-size: 1.4rem; border-bottom: 2px solid #2563eb; padding-bottom: 8px; }
    h2 { font-size: 1.05rem; margin-top: 24px; color: #2563eb; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; margin-top: 8px; }
    th, td { border: 1px solid #dde3ea; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #f8fafc; }
    .badge { display: inline-block; background: #eff6ff; color: #1d4ed8; padding: 4px 10px; border-radius: 999px; font-weight: 700; }
    .muted { color: #5c6b7a; font-size: 0.85rem; }
    pre { background: #f8fafc; padding: 12px; border-radius: 8px; white-space: pre-wrap; font-size: 0.85rem; }
    ul { padding-left: 20px; }
  </style>
</head>
<body>
  <h1>펌웨어 장애 분석 요약 보고서</h1>
  <p class="muted">생성: ${escapeHtml(formatDatetime(input.analyzedAt))}</p>

  <h2>접수 정보</h2>
  <ul>
    <li>장비: ${escapeHtml(input.equipmentType || "-")} / ${escapeHtml(input.equipmentNo || "-")} / ${escapeHtml(input.location || "-")}</li>
    <li>펌웨어: ${escapeHtml(input.firmwareVersion || "-")}</li>
    <li>증상: ${escapeHtml(input.symptom || "-")}</li>
    ${input.errorCodes.length ? `<li>로그 코드: ${escapeHtml(input.errorCodes.join(", "))}</li>` : ""}
  </ul>

  <h2>자동 분류</h2>
  <p><span class="badge">${escapeHtml(classification.primary)} ${classification.confidence}%</span></p>
  ${classification.reasons.length ? `<p class="muted">${escapeHtml(classification.reasons.join(" / "))}</p>` : ""}

  <h2>유사 과거 사례</h2>
  ${
    similarCases.length
      ? `<table>
    <thead><tr><th>사례ID</th><th>유사도</th><th>발생일</th><th>장비</th><th>증상</th><th>유형</th><th>원인</th><th>조치</th></tr></thead>
    <tbody>${similarRows}</tbody>
  </table>`
      : "<p>유사 사례 없음</p>"
  }

  <h2>예상 원인 후보</h2>
  <ul>${causeList || "<li>후보 없음</li>"}</ul>

  <h2>추천 조치</h2>
  <ul>${actionList || "<li>추천 없음</li>"}</ul>

  <h2>텍스트 요약</h2>
  <pre>${escapeHtml(textReport)}</pre>
</body>
</html>`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function download(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadTextReport(input, classification, similarCases, causes, actions) {
    const text = buildSummary(input, classification, similarCases, causes, actions);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    download(`fault_report_${stamp}.txt`, text, "text/plain;charset=utf-8");
    return text;
  }

  function downloadHtmlReport(input, classification, similarCases, causes, actions) {
    const text = buildSummary(input, classification, similarCases, causes, actions);
    const html = buildHtml(input, classification, similarCases, causes, actions, text);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    download(`fault_report_${stamp}.html`, html, "text/html;charset=utf-8");
    return html;
  }

  return {
    buildSummary,
    buildHtml,
    downloadTextReport,
    downloadHtmlReport,
    formatDatetime,
    escapeHtml,
  };
})();
