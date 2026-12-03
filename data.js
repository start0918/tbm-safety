// =====================================================================
// TBM 재해사례 앱 - 데이터 파일
// ※ 아래 재해사례는 화면 구성을 위한 "샘플(예시)"이며 실제 재해 기록이 아닙니다.
//   나중에 공공데이터 / 보유 파일을 같은 형식으로 변환해 이 파일을 교체하면 됩니다.
// =====================================================================

// 구분 → 작업내용 목록 (key는 "구분코드-작업코드" 형식, 사례의 tasks와 연결됨)
const CATEGORIES = [
  {
    id: "DOH", name: "배전(가공)",
    tasks: [
      { key: "DOH-pole",    name: "전주 건주·교체·철거" },
      { key: "DOH-line",    name: "가공선로 가선·철거" },
      { key: "DOH-equip",   name: "변압기·개폐기 등 기기 교체" },
      { key: "DOH-service", name: "인입선 공사" },
      { key: "DOH-tree",    name: "수목 전지·벌채" },
    ],
  },
  {
    id: "DUG", name: "배전(지중)",
    tasks: [
      { key: "DUG-duct",      name: "관로 작업" },
      { key: "DUG-manhole",   name: "맨홀 작업" },
      { key: "DUG-pull",      name: "지중 케이블 포설" },
      { key: "DUG-joint",     name: "지중 케이블 접속" },
      { key: "DUG-padmount",  name: "지상기기 설치·교체" },
    ],
  },
  {
    id: "TOH", name: "송전(가공)",
    tasks: [
      { key: "TOH-found",  name: "철탑 기초공사" },
      { key: "TOH-tower",  name: "철탑 조립" },
      { key: "TOH-string", name: "송전선 가선·교체" },
      { key: "TOH-insul",  name: "애자·금구류 세척·보수" },
    ],
  },
  {
    id: "TUG", name: "송전(지중)",
    tasks: [
      { key: "TUG-tunnel", name: "전력구·공동구 작업" },
      { key: "TUG-duct",   name: "관로 작업" },
      { key: "TUG-pull",   name: "지중 케이블 포설" },
      { key: "TUG-joint",  name: "지중 케이블 접속" },
    ],
  },
  {
    id: "SUB", name: "변전",
    tasks: [
      { key: "SUB-equip", name: "변전설비 점검·교체" },
    ],
  },
];

// 오늘 사용하는 장비 (하루 전체로 한 번 선택)
const EQUIPMENT = [
  { key: "bucket",    name: "고소작업차(버킷)" },
  { key: "crane",     name: "크레인(카고크레인 포함)" },
  { key: "excavator", name: "굴착기" },
  { key: "auger",     name: "오거크레인(천공기)" },
  { key: "winch",     name: "윈치·드럼" },
  { key: "forklift",  name: "지게차" },
  { key: "truck",     name: "화물차" },
  { key: "etc",       name: "기타", custom: true },   // custom: 선택하면 장비 이름을 직접 입력
];

// 작업내용을 고르면 장비 선택 화면에 미리 체크해 둘 장비
const TASK_DEFAULT_EQUIP = {
  "DOH-pole": ["crane", "auger"], "DOH-line": ["bucket"], "DOH-equip": ["bucket", "crane"],
  "DOH-service": ["bucket"], "DOH-tree": ["bucket"],
  "DUG-duct": ["excavator"], "DUG-pull": ["winch"], "DUG-padmount": ["crane"],
  "TOH-found": ["excavator"], "TOH-tower": ["crane"], "TOH-string": ["winch"],
  "TUG-duct": ["excavator"], "TUG-pull": ["winch"],
};

// 작업방식 (tone: 화면 색상 구분용)
const METHODS = [
  { key: "정전",   label: "정전(사선)작업",       tone: "off" },
  { key: "무정전", label: "무정전(간접활선)작업", tone: "live" },
];

// 작업방식별 안전수칙 — 교육자료에 "오늘 작업방식 안전수칙"으로 함께 보여줍니다
// ("핵심 — 설명" 형식: 앞부분은 굵게, 뒷부분은 작게 표시. 현장 작업지침이 있으면 그 내용이 우선)
const METHOD_SAFETY = {
  "정전": [
    "정전 범위 확인 — 단선도로 정전 구간을 확인하고 개폐기 개방 상태를 눈으로 확인한다",
    "검전 — 검전기 작동 시험 후, 작업 구간 양쪽에서 무전압을 직접 확인한다",
    "단락접지 — 작업 구간의 전원 측·부하 측 양쪽에 단락접지를 설치한다",
    "잠금·표지 — 개방한 개폐기에 잠금장치와 '작업 중·조작 금지' 표지를 붙인다",
    "역송전·유도전압 주의 — 분산전원(태양광 등) 역송전과 인접 선로 유도전압에 대비해 접지를 끝까지 유지한다",
    "송전 전 확인 — 작업자 철수와 접지 철거를 확인한 뒤에만 송전한다",
  ],
  "무정전": [
    "절연 보호구 — 절연장갑·절연화·절연 안전모를 착용하고, 절연장갑은 작업 전 공기 시험으로 확인한다",
    "충전부 방호 — 작업 범위 안의 충전부와 접지물에 절연 방호구(커버)를 빈틈없이 씌운다",
    "접근한계거리 — 몸과 공구가 충전부 접근한계거리 안으로 들어가지 않게 한다",
    "간접활선 공구 — 절연봉(핫스틱) 등 간접활선 공구로만 다루고, 공구 절연 상태를 미리 점검한다",
    "재폐로 정지 — 작업 구간 차단기·리클로저의 재폐로 정지를 요청하고 확인한 뒤 시작한다",
    "감시자 배치 — 전담 감시자가 작업 범위와 접근거리를 계속 확인한다",
  ],
};

