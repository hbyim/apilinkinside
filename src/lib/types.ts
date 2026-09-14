import type { ClientType, IssuedKey } from "./keys";

export type UserDiv = "PUB" | "CORP" | "INDI" | "ETC";
export type DeviceStatus = "DEV_APPLY" | "DEV_OK" | "VERIFY_APPLY" | "VERIFY_OK";

export interface BizProposal {
  personalInfoAgreementYn: "Y" | "N";
  noticeAgreementYn: "Y" | "N";
  bizPartnershipTitle: string;
  partnershipContent: string;
  expectedEffects: string;
  userDiv: UserDiv;
  userName: string;
  proposerName: string;
  telNo: string;
  email: string;
  hpageUrl: string;
  created_at: string;
}

export interface InsideDevice {
  serviceSeq: string;
  serviceId: string;
  serviceName: string;
  appDescription: string;
  client_type: ClientType;
  os_type?: "ios" | "android";
  pkg_name?: string;
  device_name: string;
  factory_name: string;
  model_num: string;
  display_yn: "Y" | "N";
  camera_yn: "Y" | "N";
  bluetooth_yn: "Y" | "N";
  services: string[];
  status: DeviceStatus;
  created_at: string;
  devKey?: IssuedKey;
  prodKey?: IssuedKey;
}

export interface AppStore {
  proposal: BizProposal | null;
  devices: InsideDevice[];
}
