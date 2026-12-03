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

