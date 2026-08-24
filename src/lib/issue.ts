import { callFilteringApi, clientKeyAuthorized, isAcceptedResult, summarizeFilterCall } from "./filter-client";
import type { ClientType, FilterCallResult, IssueKeyResult, KeyEnv, OsType, Yn } from "./types";

export interface IssueKeyInput {
  key_env: KeyEnv;
  client_id: string;
  client_key: string;
  client_secret: string;
  device_name: string;
  factory_name: string;
  model_num: string;
  display_yn: Yn;
  camera_yn: Yn;
  bluetooth_yn: Yn;
  client_type: ClientType;
  os_type?: OsType;
  pkg_name?: string;
}

function withAuthFlag(result: FilterCallResult, authorized: boolean): FilterCallResult {
  return { ...result, authorized };
}

export async function issueAndAuthenticateKey(input: IssueKeyInput): Promise<IssueKeyResult> {
  const deviceBody = {
    client_id: input.client_id,
    device_name: input.device_name,
    factory_name: input.factory_name,
    model_num: input.model_num,
    display_yn: input.display_yn,
    camera_yn: input.camera_yn,
    bluetooth_yn: input.bluetooth_yn,
  };
  const clientBody: Record<string, string> = {
    client_id: input.client_id,
    client_key: input.client_key,
    client_secret: input.client_secret,
    client_type: input.client_type,
  };
  if (input.os_type) clientBody.os_type = input.os_type;
  if (input.pkg_name) clientBody.pkg_name = input.pkg_name;

  const device = await callFilteringApi(input.key_env, "POST", "/developers/v1.0/device", deviceBody);
  const client = await callFilteringApi(input.key_env, "POST", "/developers/v1.0/client", clientBody);
  const authPath = `/developers/v1.0/client/${encodeURIComponent(input.client_id)}`;
  const authRaw = await callFilteringApi(input.key_env, "GET", authPath);
  const authorized = isAcceptedResult(authRaw) && clientKeyAuthorized(authRaw.body, input.client_key);
  const auth = withAuthFlag(authRaw, authorized);

  const registered = isAcceptedResult(device) && isAcceptedResult(client);
  const host = auth.host || client.host || device.host;
  const parts = [
    `단말등록 ${isAcceptedResult(device) ? "성공" : "실패"} (${summarizeFilterCall(device)})`,
    `키등록 ${isAcceptedResult(client) ? "성공" : "실패"} (${summarizeFilterCall(client)})`,
    `키인증 ${authorized ? "성공" : "실패"} (${summarizeFilterCall(auth)})`,
  ];

  return {
    client_id: input.client_id,
    client_key: input.client_key,
    client_secret: input.client_secret,
    key_env: input.key_env,
    server_host: host,
    server_registered: registered,
    server_authorized: authorized,
    server_message: parts.join(" · "),
    device,
    client,
    auth,
  };
}
