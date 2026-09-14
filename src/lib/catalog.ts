export const INSIDE_SERVICES = [
  { service_code: "ME21001001", service_name: "생활비서", default_service_yn: "Y" },
  { service_code: "ME21001002", service_name: "뮤직", default_service_yn: "N" },
  { service_code: "ME21001003", service_name: "라디오", default_service_yn: "N" },
  { service_code: "ME21001004", service_name: "날씨", default_service_yn: "Y" },
  { service_code: "ME21001005", service_name: "뉴스", default_service_yn: "Y" },
  { service_code: "ME21001006", service_name: "운세", default_service_yn: "N" },
  { service_code: "ME21001007", service_name: "알람", default_service_yn: "Y" },
  { service_code: "ME21001008", service_name: "타이머", default_service_yn: "Y" },
  { service_code: "ME21001009", service_name: "번역", default_service_yn: "N" },
  { service_code: "ME21001010", service_name: "영상인식", default_service_yn: "N" },
] as const;

export function defaultServiceCodes(): string[] {
  return INSIDE_SERVICES.filter((s) => s.default_service_yn === "Y").map((s) => s.service_code);
}

export function nextServiceId() {
  const n = 5_000_000 + (Date.now() % 1_000_000);
  return `I${n}`;
}
