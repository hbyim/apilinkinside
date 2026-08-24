export type Yn = "Y" | "N";
export type ClientType = "GINSIDE" | "GPLUG2";
export type OsType = "ios" | "android";
export type KeyEnv = "DEV" | "PROD";

export interface KeyProbeResult {
  at: string;
  key_env: KeyEnv;
  target_env: KeyEnv;
  host: string;
  url: string;
  dns_ok: boolean;
  tcp_ok: boolean;
  grpc_ok?: boolean;
  http_status?: number;
  rc?: number;
  reachable: boolean;
  authorized: boolean;
  message: string;
  latency_ms: number;
}

export interface Device {
  client_id: string;
  device_name: string;
  factory_name: string;
  model_num: string;
  display_yn: Yn;
  camera_yn: Yn;
  bluetooth_yn: Yn;
}

export interface Client {
  client_id: string;
  client_type: ClientType;
  os_type?: OsType;
  pkg_name?: string;
  client_key: string;
  client_secret: string;
  voice_collect_flag: Yn;
  key_env: KeyEnv;
  created_at: string;
  last_probe?: KeyProbeResult;
}

export interface Service {
  service_code: string;
  service_name?: string;
  use_camera: Yn;
  use_bluetooth: Yn;
  use_display: Yn;
  default_service_yn: Yn;
}

export interface ClientServiceMap {
  client_id: string;
  service_code: string;
}

export interface ActTypeRecord {
  service_code: string;
  act_type: string;
  use_flag: Yn;
}

export interface UuidCount {
  client_id: string;
  max_cnt: number;
  uuid_cnt: number;
}

export interface ApiLog {
  id: string;
  at: string;
  method: string;
  path: string;
  rc: number;
  resMsg: string;
}

export interface StoreData {
  devices: Device[];
  clients: Client[];
  services: Service[];
  mappings: ClientServiceMap[];
  actTypes: ActTypeRecord[];
  defaultServices: Service[];
  defaultActTypes: ActTypeRecord[];
  uuidCounts: UuidCount[];
  logs: ApiLog[];
}

export interface ApiResult {
  rc: number;
  resMsg: unknown;
}

export interface Snapshot {
  deviceCount: number;
  clientCount: number;
  devKeyCount: number;
  prodKeyCount: number;
  serviceCount: number;
  mappingCount: number;
  logs: ApiLog[];
  devices: Device[];
  clients: Client[];
  services: Service[];
  mappings: ClientServiceMap[];
  actTypes: ActTypeRecord[];
  defaultServices: Service[];
  defaultActTypes: ActTypeRecord[];
  uuidCounts: UuidCount[];
}
