import type { DeviceStatus } from "./types";

export const STATUS_LABEL: Record<DeviceStatus, string> = {
  DEV_APPLY: "개발신청",
  DEV_OK: "개발신청승인",
  VERIFY_APPLY: "검증신청",
  VERIFY_OK: "검증신청승인",
};
