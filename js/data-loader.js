/**
 * CSV 로드 및 기본 이력 데이터
 */
const FaultDataLoader = (() => {
  const REQUIRED_COLUMNS = [
    "case_id",
    "equipment_type",
    "symptom",
    "log_message",
    "fault_type",
    "root_cause",
    "action_taken",
  ];

  const DEFAULT_KEYWORDS = {
    faultTypes: [
      "통신 장애",
      "결제·인증 장애",
      "디스플레이·UI 장애",
      "전원·하드웨어 장애",
      "펌웨어·업데이트 장애",
      "설정·환경 장애",
      "기타 / 미분류",
    ],
    keywords: {
      "통신 장애": [
        "timeout", "타임아웃", "comm", "통신", "rs232", "usb", "serial", "handshake",
        "연결실패", "연결 실패", "disconnect", "ping", "네트워크", "lan", "케이블",
        "err_comm", "no response", "응답없음", "응답 없음", "0x0a3f",
      ],
      "결제·인증 장애": [
        "emv", "ic", "msr", "카드", "결제", "인증", "암호화", "pin", "chip",
        "decline", "거절", "승인실패", "승인 실패", "err_pay", "crypt", "키교환",
      ],
      "디스플레이·UI 장애": [
        "화면", "display", "lcd", "터치", "touch", "멈춤", "freeze", "깨짐",
        "블랙", "흰화면", "ui", "버튼", "hang",
      ],
      "전원·하드웨어 장애": [
        "전원", "power", "재부팅", "reboot", "boot", "센서", "sensor", "하드웨어",
        "과열", "fan", "배터리", "battery", "short", "눌림", "기계",
      ],
      "펌웨어·업데이트 장애": [
        "firmware", "펌웨어", "update", "ota", "upgrade", "버전", "version",
        "checksum", "무결성", "flash", "다운그레이드", "패치",
      ],
      "설정·환경 장애": [
        "설정", "config", "parameter", "파라미터", "환경", "온도", "습도",
        "ip", "port", "tid", "mid", "초기화", "reset config",
      ],
    },
  };

  const DEFAULT_CSV = `case_id,occurred_at,equipment_type,equipment_no,location,firmware_version,symptom,log_message,fault_type,root_cause,action_taken,resolved,notes
FW-2024-0001,2024-03-12 09:15,카드리더기 A형,EQ-10001,강남역 3번 출구,v2.3.0,결제 시 통신 타임아웃,"ERR_COMM_TIMEOUT 0x0A3F | host no response after 5s",통신 장애,RS232 케이블 접촉 불량,케이블 교체 후 단말 재시작,Y,동일 장소 2회 재발
FW-2024-0002,2024-03-18 14:40,카드리더기 A형,EQ-10023,서울역 대합실,v2.3.0,카드 인식 후 승인 실패,"ERR_PAY_AUTH_FAIL | EMV cryptogram invalid",결제·인증 장애,EMV 키 버전 불일치,키 교환 후 펌웨어 v2.3.1 업데이트,Y,
FW-2024-0003,2024-04-02 11:05,PIN패드,EQ-20011,부산 해운대역,v1.8.2,PIN 입력 화면 멈춤,"UI_FREEZE | touch event timeout",디스플레이·UI 장애,터치 컨트롤러 드라이버 오류,펌웨어 재설치 및 터치 캘리브레이션,Y,
FW-2024-0006,2024-05-10 10:55,카드리더기 A형,EQ-10001,강남역 3번 출구,v2.3.1,간헐적 통신 끊김,"ERR_COMM_TIMEOUT 0x0A3F | intermittent",통신 장애,RS232 케이블 재발 및 커넥터 마모,케이블·커넥터 일괄 교체,Y,FW-2024-0001과 동일 장비
FW-2024-0011,2024-07-05 12:15,카드리더기 B형,EQ-10052,울산역,v2.5.1,호스트 연결 불가,"LAN_LINK_DOWN | eth0 no carrier",통신 장애,랜 케이블 단선,랜 케이블 교체,Y,
FW-2024-0015,2024-09-01 10:10,카드리더기 B형,EQ-10078,목포역,v2.5.0,USB 인식 실패,"USB_ENUM_FAIL | device descriptor error",통신 장애,USB 포트 접촉 불량,USB 케이블 및 포트 교체,Y,
FW-2024-0020,2024-11-03 08:05,카드리더기 A형,EQ-10001,강남역 3번 출구,v2.3.1,호스트 응답 없음 5초 초과,"ERR_COMM_TIMEOUT 0x0A3F | host no response",통신 장애,메인보드 시리얼 칩 불량,메인보드 교체,Y,동일 장비 3회째 장애`;

  function parseCSVLine(line) {
    const result = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        result.push(current);
        current = "";
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result.map((v) => v.trim());
  }

  function parseCSV(text) {
    const lines = String(text || "")
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) return [];

    const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase());
    const rows = [];

    for (let i = 1; i < lines.length; i += 1) {
      const values = parseCSVLine(lines[i]);
      const row = {};
      headers.forEach((header, idx) => {
        row[header] = values[idx] ?? "";
      });
      if (row.case_id) rows.push(row);
    }

    return rows;
  }

  function validateHistory(rows) {
    if (!rows.length) {
      throw new Error("이력 데이터가 비어 있습니다.");
    }

    const missing = REQUIRED_COLUMNS.filter((col) => !(col in rows[0]));
    if (missing.length) {
      throw new Error(`필수 컬럼이 없습니다: ${missing.join(", ")}`);
    }

    return rows;
  }

  function getDefaultHistory() {
    return validateHistory(parseCSV(DEFAULT_CSV));
  }

  function getDefaultKeywords() {
    return DEFAULT_KEYWORDS;
  }

  async function loadFromUrl(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`파일을 불러올 수 없습니다: ${url}`);
    const text = await response.text();
    return validateHistory(parseCSV(text));
  }

  function loadFromText(text) {
    return validateHistory(parseCSV(text));
  }

  function loadFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve(loadFromText(reader.result));
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error("파일 읽기에 실패했습니다."));
      reader.readAsText(file, "UTF-8");
    });
  }

  async function loadKeywords(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("키워드 사전을 불러올 수 없습니다.");
    return response.json();
  }

  return {
    parseCSV,
    validateHistory,
    getDefaultHistory,
    getDefaultKeywords,
    loadFromUrl,
    loadFromText,
    loadFromFile,
    loadKeywords,
    REQUIRED_COLUMNS,
  };
})();
