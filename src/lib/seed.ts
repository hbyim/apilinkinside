import type { Service, StoreData } from "./types";

export const CATALOG: Service[] = [
  {
    service_code: "ME21001001",
    service_name: "생활비서",
    use_camera: "N",
    use_bluetooth: "N",
    use_display: "N",
    default_service_yn: "Y",
  },
  {
    service_code: "ME21001002",
    service_name: "뮤직",
    use_camera: "N",
    use_bluetooth: "Y",
    use_display: "Y",
    default_service_yn: "N",
  },
  {
    service_code: "ME21001003",
    service_name: "라디오",
    use_camera: "N",
    use_bluetooth: "Y",
    use_display: "N",
    default_service_yn: "N",
  },
  {
    service_code: "ME21001004",
    service_name: "날씨",
    use_camera: "N",
    use_bluetooth: "N",
    use_display: "Y",
    default_service_yn: "Y",
  },
  {
    service_code: "ME21001005",
    service_name: "뉴스",
    use_camera: "N",
    use_bluetooth: "N",
    use_display: "Y",
    default_service_yn: "Y",
  },
  {
    service_code: "ME21001006",
    service_name: "운세",
    use_camera: "N",
    use_bluetooth: "N",
    use_display: "Y",
    default_service_yn: "N",
  },
  {
    service_code: "ME21001007",
    service_name: "알람",
    use_camera: "N",
    use_bluetooth: "N",
    use_display: "Y",
    default_service_yn: "Y",
  },
  {
    service_code: "ME21001008",
    service_name: "타이머",
    use_camera: "N",
    use_bluetooth: "N",
    use_display: "Y",
    default_service_yn: "Y",
  },
  {
    service_code: "ME21001009",
    service_name: "번역",
    use_camera: "N",
    use_bluetooth: "N",
    use_display: "Y",
    default_service_yn: "N",
  },
  {
    service_code: "ME21001010",
    service_name: "영상인식",
    use_camera: "Y",
    use_bluetooth: "N",
    use_display: "Y",
    default_service_yn: "N",
  },
];

export function emptyStore(): StoreData {
  return {
    devices: [],
    clients: [],
    services: CATALOG.map((s) => ({ ...s })),
    mappings: [],
    actTypes: CATALOG.map((s) => ({
      service_code: s.service_code,
      act_type: "3, 2400, 2402~2417, 2520",
      use_flag: "Y",
    })),
    defaultServices: CATALOG.filter((s) => s.default_service_yn === "Y").map((s) => ({ ...s })),
    defaultActTypes: CATALOG.filter((s) => s.default_service_yn === "Y").map((s) => ({
      service_code: s.service_code,
      act_type: "3, 2400",
      use_flag: "Y",
    })),
    uuidCounts: [],
    logs: [],
  };
}
