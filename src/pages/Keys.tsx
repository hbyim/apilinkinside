import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, consoleAction, useSnapshot } from "@/lib/client";
import type { Client, FilterCallResult, IssueKeyResult, KeyProbeResult } from "@/lib/types";
import { CopyButton, Field, Toast, useToast } from "@/components/ui";

const emptyForm = {
  key_env: "DEV",
  client_id: "",
  device_name: "gigagenie_inside",
  factory_name: "KT",
  model_num: "GiGAGenie",
  display_yn: "N",
  camera_yn: "Y",
  bluetooth_yn: "Y",
  client_type: "GINSIDE",
  os_type: "android",
  pkg_name: "com.kt.gigagenie.sample",
  voice_collect_flag: "Y",
  client_key: "",
  client_secret: "",
  max_cnt: "100",
};

function Step({ label, result }: { label: string; result?: FilterCallResult }) {
  if (!result) return null;
  const ok = result.accepted || result.authorized;
  return (
    <p>
      <span className={`badge ${ok ? "ok" : "fail"}`}>{ok ? "성공" : "실패"}</span> {label} ·{" "}
      <span className="mono">{result.host || "-"}</span> · {result.message}
    </p>
  );
}

export default function KeysPage() {
  const [params] = useSearchParams();
  const { message, show } = useToast();
  const data = useSnapshot();
  const [form, setForm] = useState(emptyForm);
  const [issued, setIssued] = useState<IssueKeyResult | null>(null);
  const [probes, setProbes] = useState<KeyProbeResult[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const env = params.get("env") === "PROD" ? "PROD" : "DEV";
    setForm((prev) => ({ ...prev, key_env: env }));
    setProbes(data.clients.map((client) => client.last_probe).filter((p): p is KeyProbeResult => Boolean(p)));
  }, [params, data.clients]);

  const clients = useMemo(() => data.clients, [data.clients]);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function issue() {
    setBusy(true);
    const result = await consoleAction("issue-key", form);
    setBusy(false);
    const payload = result.resMsg as IssueKeyResult;
    if (!payload?.client_id) {
      show(String(result.resMsg));
      return;
    }
    setIssued(payload);
    setForm((prev) => ({
      ...prev,
      client_id: payload.client_id,
      client_key: payload.client_key,
      client_secret: payload.client_secret,
    }));
    if (payload.server_authorized) {
      show(form.key_env === "PROD" ? "상용 키를 발급하고 인증했습니다." : "개발용 키를 발급하고 인증했습니다.");
    } else if (payload.server_registered) {
      show("서버에 키를 등록했지만 조회 인증에는 실패했습니다.");
    } else {
      show(payload.server_message || "Filtering 서버 등록에 실패했습니다.");
    }
  }

  async function probeOne(client: Pick<Client, "client_id" | "client_key" | "client_secret" | "key_env">, targetEnv?: string) {
    setBusy(true);
    const result = await consoleAction("probe-key", {
      client_id: client.client_id,
      client_key: client.client_key,
      client_secret: client.client_secret,
      key_env: client.key_env,
      target_env: targetEnv || client.key_env,
    });
    setBusy(false);
    if (result.rc !== 200) {
      show(String(result.resMsg));
      return;
    }
    const payload = result.resMsg as { probe: KeyProbeResult };
    setProbes([payload.probe]);
    show(payload.probe.authorized ? "서버 인증에 성공했습니다." : "서버 인증에 실패했습니다.");
  }

  async function probeEnv(keyEnv: "DEV" | "PROD") {
    setBusy(true);
    const result = await consoleAction("probe-env", { key_env: keyEnv });
    setBusy(false);
    if (result.rc !== 200) {
      show(String(result.resMsg));
      return;
    }
    const payload = result.resMsg as { probes: KeyProbeResult[] };
    setProbes(payload.probes || []);
    show(keyEnv === "PROD" ? "상용 키 인증을 마쳤습니다." : "개발 키 인증을 마쳤습니다.");
  }

  function remove(clientId: string, key: string) {
    const result = api("DELETE", `/client/${encodeURIComponent(clientId)}/${encodeURIComponent(key)}`);
    show(result.rc === 200 ? "키를 삭제했습니다." : String(result.resMsg));
  }

  return (
    <div>
      <h1 className="page-title">개발·상용 키 발급</h1>
      <p className="page-desc">
        포털과 동일하게 client_id/key/secret을 Base64 v2로 만든 뒤, Filtering Server에
        단말(POST /developers/v1.0/device)과 클라이언트(POST /developers/v1.0/client)를
        등록하고 GET /developers/v1.0/client/{"{clientId}"}로 인증합니다. 로컬 개발
        서버는 CORS를 우회하는 HMAC 프록시(/api/filter)를 사용합니다.
      </p>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row" style={{ marginBottom: 16 }}>
          <button className={form.key_env === "DEV" ? "btn" : "btn secondary"} onClick={() => set("key_env", "DEV")}>
            개발용 키
          </button>
          <button className={form.key_env === "PROD" ? "btn" : "btn secondary"} onClick={() => set("key_env", "PROD")}>
            상용 키
          </button>
        </div>
        <div className="row">
          <Field label="클라이언트 ID (비우면 자동 생성)">
            <input value={form.client_id} onChange={(e) => set("client_id", e.target.value)} placeholder="INSIDE:timestamp Base64" />
          </Field>
          <Field label="디바이스 이름">
            <input value={form.device_name} onChange={(e) => set("device_name", e.target.value)} />
          </Field>
          <Field label="제조사">
            <input value={form.factory_name} onChange={(e) => set("factory_name", e.target.value)} />
          </Field>
          <Field label="모델명">
            <input value={form.model_num} onChange={(e) => set("model_num", e.target.value)} />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <Field label="화면 지원">
            <select value={form.display_yn} onChange={(e) => set("display_yn", e.target.value)}>
              <option value="Y">Y</option>
              <option value="N">N</option>
            </select>
          </Field>
          <Field label="카메라 지원">
            <select value={form.camera_yn} onChange={(e) => set("camera_yn", e.target.value)}>
              <option value="Y">Y</option>
              <option value="N">N</option>
            </select>
          </Field>
          <Field label="블루투스 지원">
            <select value={form.bluetooth_yn} onChange={(e) => set("bluetooth_yn", e.target.value)}>
              <option value="Y">Y</option>
              <option value="N">N</option>
            </select>
          </Field>
          <Field label="UUID Max Count">
            <input value={form.max_cnt} onChange={(e) => set("max_cnt", e.target.value)} />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <Field label="클라이언트 타입">
            <select value={form.client_type} onChange={(e) => set("client_type", e.target.value)}>
              <option value="GINSIDE">GINSIDE</option>
              <option value="GPLUG2">GPLUG2</option>
            </select>
          </Field>
          {form.client_type === "GPLUG2" && (
            <>
              <Field label="OS">
                <select value={form.os_type} onChange={(e) => set("os_type", e.target.value)}>
                  <option value="android">android</option>
                  <option value="ios">ios</option>
                </select>
              </Field>
              <Field label="패키지 이름">
                <input value={form.pkg_name} onChange={(e) => set("pkg_name", e.target.value)} />
              </Field>
            </>
          )}
          <Field label="음성 수집 (voice_collect_flag)">
            <select value={form.voice_collect_flag} onChange={(e) => set("voice_collect_flag", e.target.value)}>
              <option value="Y">Y</option>
              <option value="N">N</option>
            </select>
          </Field>
          <Field label="client_key (수정 시)">
            <input value={form.client_key} onChange={(e) => set("client_key", e.target.value)} />
          </Field>
          <Field label="client_secret (수정 시)">
            <input value={form.client_secret} onChange={(e) => set("client_secret", e.target.value)} />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" disabled={busy} onClick={issue}>
            {busy ? "서버 연동 중…" : form.key_env === "PROD" ? "상용 키 생성" : "개발용 키 생성"}
          </button>
          <button
            className="btn secondary"
            onClick={() => {
              const result = api(
                "PUT",
                `/client/${encodeURIComponent(form.client_id)}/${encodeURIComponent(form.client_key)}`,
                form,
              );
              show(result.rc === 200 ? "클라이언트 정보를 수정했습니다." : String(result.resMsg));
            }}
          >
            클라이언트 수정
          </button>
          <button
            className="btn secondary"
            disabled={busy || !form.client_id || !form.client_key || !form.client_secret}
            onClick={() =>
              probeOne({
                client_id: form.client_id,
                client_key: form.client_key,
                client_secret: form.client_secret,
                key_env: form.key_env === "PROD" ? "PROD" : "DEV",
              })
            }
          >
            입력한 키로 서버 인증
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h2 style={{ marginTop: 0 }}>서버 인증</h2>
        <p className="page-desc" style={{ marginBottom: 16 }}>
          GET /developers/v1.0/client/{"{clientId}"} 응답에서 발급된 client_key가 있는지
          확인합니다. 개발 키는 inside-dev.gigagenie.ai:8443, 상용 키는
          inside.gigagenie.ai:8443 / Filtering CB를 사용합니다.
        </p>
        <div className="row">
          <button className="btn" disabled={busy} onClick={() => probeEnv("DEV")}>
            개발 키 일괄 인증
          </button>
          <button className="btn secondary" disabled={busy} onClick={() => probeEnv("PROD")}>
            상용 키 일괄 인증
          </button>
        </div>
        {busy && <p style={{ marginTop: 12 }}>Filtering 서버와 통신하는 중입니다…</p>}
        {probes.length > 0 && (
          <table style={{ marginTop: 16 }}>
            <thead>
              <tr>
                <th>키 환경</th>
                <th>대상 서버</th>
                <th>연결</th>
                <th>인증</th>
                <th>지연</th>
                <th>결과</th>
              </tr>
            </thead>
            <tbody>
              {probes.map((probe) => (
                <tr key={`${probe.at}-${probe.url}-${probe.key_env}`}>
                  <td>
                    <span className={`badge ${probe.key_env === "PROD" ? "prod" : "dev"}`}>
                      {probe.key_env === "PROD" ? "상용 키" : "개발 키"}
                    </span>
                  </td>
                  <td className="mono">{probe.host}</td>
                  <td>
                    <span className={`badge ${probe.reachable ? "ok" : "fail"}`}>
                      {probe.reachable ? "연결됨" : "실패"}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${probe.authorized ? "ok" : "fail"}`}>
                      {probe.authorized ? "인증 성공" : "인증 실패"}
                    </span>
                  </td>
                  <td>{probe.latency_ms}ms</td>
                  <td>{probe.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {issued && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h2 style={{ marginTop: 0 }}>발급된 자격 증명</h2>
          <p>
            <span className={`badge ${issued.server_registered ? "ok" : "fail"}`}>
              {issued.server_registered ? "서버 등록" : "등록 실패"}
            </span>{" "}
            <span className={`badge ${issued.server_authorized ? "ok" : "fail"}`}>
              {issued.server_authorized ? "인증 성공" : "인증 실패"}
            </span>
          </p>
          <Step label="단말 등록" result={issued.device} />
          <Step label="키 등록" result={issued.client} />
          <Step label="키 인증" result={issued.auth} />
          <p className="mono">client_id: {issued.client_id}</p>
          <p className="mono">client_key: {issued.client_key}</p>
          <p className="mono">client_secret: {issued.client_secret}</p>
          <CopyButton value={`${issued.client_id}\n${issued.client_key}\n${issued.client_secret}`} />
        </div>
      )}

      <div className="card">
        <h2 style={{ marginTop: 0 }}>발급된 키 목록</h2>
        {clients.length === 0 ? (
          <p className="empty">아직 발급된 키가 없습니다.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>환경</th>
                <th>client_id</th>
                <th>타입</th>
                <th>client_key</th>
                <th>서버</th>
                <th>인증</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={`${client.client_id}-${client.client_key}`}>
                  <td>
                    <span className={`badge ${client.key_env === "PROD" ? "prod" : "dev"}`}>
                      {client.key_env === "PROD" ? "상용" : "개발"}
                    </span>
                  </td>
                  <td className="mono">{client.client_id}</td>
                  <td>{client.client_type}</td>
                  <td className="mono">{client.client_key}</td>
                  <td className="mono">{client.server_host || "-"}</td>
                  <td>
                    {client.server_authorized || client.last_probe?.authorized ? (
                      <span className="badge ok">인증 성공</span>
                    ) : client.server_registered || client.last_probe?.reachable ? (
                      <span className="badge dev">등록/미인증</span>
                    ) : (
                      <span className="badge fail">미등록</span>
                    )}
                  </td>
                  <td>
                    <button
                      className="btn secondary"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          client_id: client.client_id,
                          client_type: client.client_type,
                          os_type: client.os_type || "android",
                          pkg_name: client.pkg_name || prev.pkg_name,
                          voice_collect_flag: client.voice_collect_flag,
                          client_key: client.client_key,
                          client_secret: client.client_secret,
                          key_env: client.key_env,
                        }))
                      }
                    >
                      불러오기
                    </button>{" "}
                    <button className="btn secondary" disabled={busy} onClick={() => probeOne(client)}>
                      서버 인증
                    </button>{" "}
                    <button className="btn danger" onClick={() => remove(client.client_id, client.client_key)}>
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Toast message={message} />
    </div>
  );
}
