# 펌웨어 장애 분석 · 유사 사례 검색 (v1)

지불장비 펌웨어 장애 접수 내용과 로그를 입력하면, 과거 이력과 비교해 **장애 유형 분류**, **유사 사례**, **원인·조치 후보**, **요약 보고서**를 자동 생성합니다.

## 웹에서 바로 사용

**https://denny1218.github.io/firmware-fault-analyzer/**

## 실행 방법

### 방법 1: 로컬 서버 (권장)

```bash
# Windows
start.bat

# 또는
python serve.py
```

브라우저에서 `http://localhost:8766/` 이 열립니다.

### 방법 2: 파일 직접 열기

`index.html`을 더블클릭해도 동작하지만, CSV/키워드 파일 로드가 제한될 수 있어 **내장 샘플 데이터**로 fallback 됩니다.

## 사용 순서

1. (선택) `data/fault_history.csv` 대신 사내 이력 CSV를 업로드
2. 장애 정보 입력 — **「샘플 불러오기」**로 테스트 가능
3. **「분석 실행」** 클릭
4. 결과 확인 후 **TXT/HTML 보고서** 저장

## CSV 컬럼 (필수)

| 컬럼 | 설명 |
|------|------|
| case_id | 사례 ID |
| equipment_type | 장비 종류 |
| symptom | 발생 증상 |
| log_message | 로그 메시지 |
| fault_type | 장애 유형 |
| root_cause | 원인 |
| action_taken | 조치 내용 |

선택 컬럼: `occurred_at`, `equipment_no`, `location`, `firmware_version`, `resolved`, `notes`

## 프로젝트 구조

```
firmware-fault-analyzer/
├── index.html
├── css/style.css
├── js/
│   ├── parser.js       # 입력 정규화, 로그 파싱
│   ├── classifier.js   # 장애 유형 분류
│   ├── similarity.js   # 유사도 검색
│   ├── data-loader.js  # CSV 로드
│   ├── report.js       # 보고서 생성
│   └── app.js          # UI 연동
├── data/
│   ├── fault_history.csv    # 샘플 이력 20건
│   └── fault_keywords.json  # 분류 키워드 사전
├── serve.py
└── start.bat
```

## v2 확장 예정

- 사내 오프라인 LLM 연동 (원인·조치 자연어 요약)
- 엑셀(xlsx) 직접 지원
- 분석 이력 누적 및 가중치 튜닝 UI
