/**
 * 메인 애플리케이션
 */
(() => {
  const els = {
    reportText: document.getElementById("reportText"),
    equipmentType: document.getElementById("equipmentType"),
    equipmentNo: document.getElementById("equipmentNo"),
    location: document.getElementById("location"),
    firmwareVersion: document.getElementById("firmwareVersion"),
    symptom: document.getElementById("symptom"),
    logMessage: document.getElementById("logMessage"),
    priorActions: document.getElementById("priorActions"),
    historyFile: document.getElementById("historyFile"),
    historyInfo: document.getElementById("historyInfo"),
    errorChips: document.getElementById("errorChips"),
    btnAnalyze: document.getElementById("btnAnalyze"),
    btnLoadSample: document.getElementById("btnLoadSample"),
    btnClear: document.getElementById("btnClear"),
    btnReloadData: document.getElementById("btnReloadData"),
    resultEmpty: document.getElementById("resultEmpty"),
    resultContent: document.getElementById("resultContent"),
    primaryType: document.getElementById("primaryType"),
    confidenceText: document.getElementById("confidenceText"),
    confidenceFill: document.getElementById("confidenceFill"),
    classificationReasons: document.getElementById("classificationReasons"),
    candidateList: document.getElementById("candidateList"),
    causeList: document.getElementById("causeList"),
    actionList: document.getElementById("actionList"),
    similarTableBody: document.getElementById("similarTableBody"),
    reportPreview: document.getElementById("reportPreview"),
    btnDownloadTxt: document.getElementById("btnDownloadTxt"),
    btnDownloadHtml: document.getElementById("btnDownloadHtml"),
    toast: document.getElementById("toast"),
  };

  let history = [];
  let lastAnalysis = null;

  const SAMPLE_INPUT = {
    reportText:
      "강남역 3번 출구 카드리더기 EQ-10001 결제 시 통신 오류 발생. 고객 결제 실패 다수 접수.",
    equipmentType: "카드리더기 A형",
    equipmentNo: "EQ-10001",
    location: "강남역 3번 출구",
    firmwareVersion: "v2.3.1",
    symptom: "결제 시 통신 타임아웃, 호스트 응답 없음",
    logMessage: "ERR_COMM_TIMEOUT 0x0A3F | host no response after 5s",
    priorActions: "단말 재시작 1회 시도, 증상 동일",
  };

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    setTimeout(() => els.toast.classList.remove("show"), 2400);
  }

  function updateHistoryInfo(source, count) {
    els.historyInfo.innerHTML = `데이터 출처: <strong>${source}</strong> · 로드된 이력: <strong>${count}건</strong>`;
  }

  async function initData() {
    try {
      const [historyRows, keywords] = await Promise.all([
        FaultDataLoader.loadFromUrl("data/fault_history.csv"),
        FaultDataLoader.loadKeywords("data/fault_keywords.json"),
      ]);
      history = historyRows;
      FaultClassifier.init(keywords);
      updateHistoryInfo("data/fault_history.csv", history.length);
    } catch {
      history = FaultDataLoader.getDefaultHistory();
      FaultClassifier.init(FaultDataLoader.getDefaultKeywords());
      updateHistoryInfo("내장 샘플 데이터", history.length);
      showToast("로컬 파일 로드 실패 — 내장 샘플 데이터를 사용합니다.");
    }
  }

  async function reloadDefaultData() {
    try {
      history = await FaultDataLoader.loadFromUrl("data/fault_history.csv");
      const keywords = await FaultDataLoader.loadKeywords("data/fault_keywords.json");
      FaultClassifier.init(keywords);
      updateHistoryInfo("data/fault_history.csv", history.length);
      showToast("기본 이력 데이터를 다시 불러왔습니다.");
    } catch {
      history = FaultDataLoader.getDefaultHistory();
      FaultClassifier.init(FaultDataLoader.getDefaultKeywords());
      updateHistoryInfo("내장 샘플 데이터", history.length);
      showToast("기본 CSV를 불러올 수 없어 내장 데이터를 사용합니다.");
    }
  }

  function getFormData() {
    return {
      reportText: els.reportText.value,
      equipmentType: els.equipmentType.value,
      equipmentNo: els.equipmentNo.value,
      location: els.location.value,
      firmwareVersion: els.firmwareVersion.value,
      symptom: els.symptom.value,
      logMessage: els.logMessage.value,
      priorActions: els.priorActions.value,
    };
  }

  function fillForm(data) {
    els.reportText.value = data.reportText || "";
    els.equipmentType.value = data.equipmentType || "";
    els.equipmentNo.value = data.equipmentNo || "";
    els.location.value = data.location || "";
    els.firmwareVersion.value = data.firmwareVersion || "";
    els.symptom.value = data.symptom || "";
    els.logMessage.value = data.logMessage || "";
    els.priorActions.value = data.priorActions || "";
    updateErrorChips();
  }

  function updateErrorChips() {
    const input = FaultParser.collectInput(getFormData());
    els.errorChips.innerHTML = input.errorCodes.length
      ? input.errorCodes.map((code) => `<span class="chip">${FaultReport.escapeHtml(code)}</span>`).join("")
      : '<span class="hint">로그에서 에러 코드가 추출되면 여기에 표시됩니다.</span>';
  }

  function scoreBadgeClass(score) {
    if (score >= 70) return "badge-score-high";
    if (score >= 40) return "badge-score-mid";
    return "badge-score-low";
  }

  function renderResults(input, classification, similarCases, causes, actions) {
    els.resultEmpty.style.display = "none";
    els.resultContent.style.display = "block";

    els.primaryType.textContent = classification.primary;
    els.confidenceText.textContent = `${classification.confidence}%`;
    els.confidenceFill.style.width = `${classification.confidence}%`;

    els.classificationReasons.textContent = classification.reasons.length
      ? classification.reasons.join(" · ")
      : "분류 근거 정보 없음";

    els.candidateList.innerHTML = classification.candidates
      .map(
        (c) =>
          `<li><span class="badge badge-type">${FaultReport.escapeHtml(c.type)}</span> 점수 ${c.score} — ${FaultReport.escapeHtml(c.reason)}</li>`
      )
      .join("");

    els.causeList.innerHTML = causes.length
      ? causes
          .slice(0, 5)
          .map(
            (c, i) =>
              `<li>${i + 1}. ${FaultReport.escapeHtml(c.value)} <span class="hint">(${c.count}건 · ${c.ratio}%)</span></li>`
          )
          .join("")
      : "<li class='hint'>유사 사례가 부족하여 원인 후보를 산출하지 못했습니다.</li>";

    els.actionList.innerHTML = actions.length
      ? actions
          .slice(0, 5)
          .map((a, i) => `<li>${i + 1}. ${FaultReport.escapeHtml(a.value)}</li>`)
          .join("")
      : "<li class='hint'>유사 사례가 부족하여 조치를 추천하지 못했습니다.</li>";

    els.similarTableBody.innerHTML = similarCases.length
      ? similarCases
          .map(
            (item) => `
        <tr>
          <td>${FaultReport.escapeHtml(item.record.case_id)}</td>
          <td><span class="badge ${scoreBadgeClass(item.similarity)}">${item.similarity}%</span></td>
          <td>${FaultReport.escapeHtml(item.record.occurred_at || "-")}</td>
          <td>${FaultReport.escapeHtml(item.record.equipment_type)}</td>
          <td>${FaultReport.escapeHtml(item.record.symptom)}</td>
          <td><span class="badge badge-type">${FaultReport.escapeHtml(item.record.fault_type)}</span></td>
          <td>${FaultReport.escapeHtml(item.record.root_cause)}</td>
          <td>${FaultReport.escapeHtml(item.record.action_taken)}</td>
        </tr>`
          )
          .join("")
      : `<tr><td colspan="8" class="empty">유사 사례를 찾지 못했습니다.</td></tr>`;

    const reportText = FaultReport.buildSummary(input, classification, similarCases, causes, actions);
    els.reportPreview.textContent = reportText;

    lastAnalysis = { input, classification, similarCases, causes, actions };
    els.btnDownloadTxt.disabled = false;
    els.btnDownloadHtml.disabled = false;
  }

  function runAnalysis() {
    if (!history.length) {
      showToast("장애 이력 데이터가 없습니다. CSV 파일을 먼저 로드하세요.");
      return;
    }

    const form = getFormData();
    if (!form.logMessage.trim() && !form.symptom.trim() && !form.reportText.trim()) {
      showToast("장애 접수 내용, 증상, 로그 중 하나 이상을 입력하세요.");
      return;
    }

    const input = FaultParser.collectInput(form);

    const prelimCases = FaultSimilarity.search(input, history, { topN: 5 });
    const classification = FaultClassifier.classify(input, prelimCases);
    const similarCases = FaultSimilarity.search(input, history, {
      topN: 5,
      faultTypeHint: classification.primary,
    });
    const refinedClassification = FaultClassifier.classify(input, similarCases);
    const causes = FaultSimilarity.aggregateField(similarCases, "root_cause");
    const actions = FaultSimilarity.aggregateField(similarCases, "action_taken");

    renderResults(input, refinedClassification, similarCases, causes, actions);
    showToast("분석이 완료되었습니다.");
  }

  function clearForm() {
    fillForm({
      reportText: "",
      equipmentType: "",
      equipmentNo: "",
      location: "",
      firmwareVersion: "",
      symptom: "",
      logMessage: "",
      priorActions: "",
    });
  }

  els.btnAnalyze.addEventListener("click", runAnalysis);
  els.btnLoadSample.addEventListener("click", () => {
    fillForm(SAMPLE_INPUT);
    showToast("샘플 장애 데이터를 불러왔습니다.");
  });
  els.btnClear.addEventListener("click", clearForm);
  els.btnReloadData.addEventListener("click", reloadDefaultData);

  els.historyFile.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      history = await FaultDataLoader.loadFromFile(file);
      updateHistoryInfo(file.name, history.length);
      showToast(`${file.name}에서 ${history.length}건을 로드했습니다.`);
    } catch (err) {
      showToast(err.message || "CSV 로드 실패");
    }
    e.target.value = "";
  });

  ["reportText", "logMessage", "symptom"].forEach((id) => {
    els[id].addEventListener("input", updateErrorChips);
  });

  els.btnDownloadTxt.addEventListener("click", () => {
    if (!lastAnalysis) return;
    const { input, classification, similarCases, causes, actions } = lastAnalysis;
    FaultReport.downloadTextReport(input, classification, similarCases, causes, actions);
    showToast("TXT 보고서를 저장했습니다.");
  });

  els.btnDownloadHtml.addEventListener("click", () => {
    if (!lastAnalysis) return;
    const { input, classification, similarCases, causes, actions } = lastAnalysis;
    FaultReport.downloadHtmlReport(input, classification, similarCases, causes, actions);
    showToast("HTML 보고서를 저장했습니다.");
  });

  initData();
})();
