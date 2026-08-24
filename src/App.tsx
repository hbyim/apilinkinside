import { useEffect, useMemo, useState } from "react";
import { registerAndAuth } from "./lib/filter";
import { createAgentAuth, createFilterAuth } from "./lib/hmac";
import { issueDevKey, issueProdKey, type ClientType, type IssuedKey } from "./lib/keys";
import { loadKeys, saveKeys } from "./lib/store";

const emptyForm = {
  service_seed: "INSIDE",
  device_name: "gigagenie_inside",
  factory_name: "KT",
  model_num: "GiGAGenie",
  display_yn: "N" as "Y" | "N",
  camera_yn: "Y" as "Y" | "N",
  bluetooth_yn: "Y" as "Y" | "N",
  client_type: "GINSIDE" as ClientType,
  os_type: "android" as "ios" | "android",
  pkg_name: "com.kt.gigagenie.sample",
};

function copy(text: string) {
  return navigator.clipboard.writeText(text);
}

export default function App() {
  const [form, setForm] = useState(emptyForm);
  const [keys, setKeys] = useState<IssuedKey[]>(() => loadKeys());
  const [current, setCurrent] = useState<IssuedKey | null>(null);
  const [busy, setBusy] = useState<"DEV" | "PROD" | null>(null);
  const [toast, setToast] = useState("");
  const [authSample, setAuthSample] = useState<unknown>(null);

  useEffect(() => {
    saveKeys(keys);
  }, [keys]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const latestDev = useMemo(() => keys.find((k) => k.env === "DEV"), [keys]);

  function patch<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function issue(env: "DEV" | "PROD") {
    if (env === "PROD") {
      const clientId = current?.client_id || latestDev?.client_id;
      if (!clientId) {
        setToast("상용키는 같은 client_id를 재사용합니다. 먼저 개발키를 발급하세요.");
        return;
      }
    }
    setBusy(env);
    const creds =
      env === "DEV"
        ? issueDevKey(form.service_seed.trim())
        : issueProdKey((current?.client_id || latestDev?.client_id) as string);
    const row: IssuedKey = {
      id: `${env}-${Date.now()}`,
      env,
      client_type: form.client_type,
      ...creds,
      device_name: form.device_name,
      factory_name: form.factory_name,
      model_num: form.model_num,
      display_yn: form.display_yn,
      camera_yn: form.camera_yn,
      bluetooth_yn: form.bluetooth_yn,
      os_type: form.client_type === "GPLUG2" ? form.os_type : undefined,
      pkg_name: form.client_type === "GPLUG2" ? form.pkg_name : undefined,
      created_at: new Date().toISOString(),
    };
    const result = await registerAndAuth(row);
    row.filter_host = result.host;
    row.filter_registered = result.registered;
    row.filter_authorized = result.authorized;
    row.filter_message = result.message;
    setCurrent(row);
    setKeys((prev) => [row, ...prev]);
    setBusy(null);
    if (result.authorized) setToast(env === "PROD" ? "상용키를 발급하고 인증했습니다." : "개발키를 발급하고 인증했습니다.");
    else if (result.registered) setToast("키는 등록됐지만 조회 인증에는 실패했습니다.");
    else setToast(result.message);
  }

  async function showAuth(key: IssuedKey) {
    const filter = await createFilterAuth("/developers/v1.0/client");
    const agent = await createAgentAuth(key.client_id, key.client_key, key.client_secret);
    setAuthSample({
      filtering: {
        "X-Client-Type": "DEV_CENTER",
        "X-Auth-Timestamp": filter.timestamp,
        "X-Auth-Signature": filter.signature,
        path: filter.path,
      },
      agent_v2_authorize: {
        "x-auth-clienttype": "GINSIDE",
        timestamp: agent.timestamp,
        signature: agent.signature,
        payload: { client_key: key.client_key, userid: "sample", devicemodel: key.model_num },
      },
    });
  }

  function remove(id: string) {
    setKeys((prev) => prev.filter((k) => k.id !== id));
    if (current?.id === id) setCurrent(null);
  }

  return (
    <div className="page">
      <header className="hero">
        <div className="brand">
          <span className="kt">kt</span>
          <div>
            <h1>GiGA Genie Inside</h1>
            <p>개발키 · 상용키 발급</p>
          </div>
        </div>
        <p className="lead">
          API Link 포털(<code>adp-api</code>)과 같은 규칙으로 client_id / client_key / client_secret을 만들고,
          Filtering Server에 단말·클라이언트를 등록한 뒤 조회 인증합니다.
        </p>
      </header>

      <section className="grid">
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
          }}
        >
          <h2>단말 · 클라이언트</h2>
          <label>
            서비스 시드 (개발 client_id)
            <input value={form.service_seed} onChange={(e) => patch("service_seed", e.target.value)} />
          </label>
          <label>
            디바이스 이름
            <input value={form.device_name} onChange={(e) => patch("device_name", e.target.value)} />
          </label>
          <div className="pair">
            <label>
              제조사
              <input value={form.factory_name} onChange={(e) => patch("factory_name", e.target.value)} />
            </label>
            <label>
              모델명
              <input value={form.model_num} onChange={(e) => patch("model_num", e.target.value)} />
            </label>
          </div>
          <div className="pair">
            <label>
              화면
              <select value={form.display_yn} onChange={(e) => patch("display_yn", e.target.value as "Y" | "N")}>
                <option value="N">N</option>
                <option value="Y">Y</option>
              </select>
            </label>
            <label>
              카메라
              <select value={form.camera_yn} onChange={(e) => patch("camera_yn", e.target.value as "Y" | "N")}>
                <option value="Y">Y</option>
                <option value="N">N</option>
              </select>
            </label>
            <label>
              블루투스
              <select value={form.bluetooth_yn} onChange={(e) => patch("bluetooth_yn", e.target.value as "Y" | "N")}>
                <option value="Y">Y</option>
                <option value="N">N</option>
              </select>
            </label>
          </div>
          <label>
            클라이언트 타입
            <select value={form.client_type} onChange={(e) => patch("client_type", e.target.value as ClientType)}>
              <option value="GINSIDE">GINSIDE</option>
              <option value="GPLUG2">GPLUG2</option>
            </select>
          </label>
          {form.client_type === "GPLUG2" && (
            <div className="pair">
              <label>
                OS
                <select value={form.os_type} onChange={(e) => patch("os_type", e.target.value as "ios" | "android")}>
                  <option value="android">android</option>
                  <option value="ios">ios</option>
                </select>
              </label>
              <label>
                패키지
                <input value={form.pkg_name} onChange={(e) => patch("pkg_name", e.target.value)} />
              </label>
            </div>
          )}
          <div className="actions">
            <button type="button" className="primary" disabled={busy !== null} onClick={() => void issue("DEV")}>
              {busy === "DEV" ? "발급 중…" : "개발키 생성"}
            </button>
            <button type="button" className="ghost" disabled={busy !== null} onClick={() => void issue("PROD")}>
              {busy === "PROD" ? "발급 중…" : "상용키 생성"}
            </button>
          </div>
          <p className="hint">
            개발키는 <code>client_key</code>, 상용키는 <code>client_key_cb</code> 시드로 Base64 v2 인코딩합니다. 상용키는
            개발키와 같은 client_id를 사용합니다.
          </p>
        </form>

        <div className="card result">
          <h2>발급 결과</h2>
          {!current ? (
            <p className="empty">아직 발급된 키가 없습니다.</p>
          ) : (
            <>
              <div className="badges">
                <span className={current.env === "PROD" ? "badge prod" : "badge dev"}>
                  {current.env === "PROD" ? "상용" : "개발"}
                </span>
                <span className={current.filter_registered ? "badge ok" : "badge fail"}>
                  {current.filter_registered ? "서버 등록" : "미등록"}
                </span>
                <span className={current.filter_authorized ? "badge ok" : "badge fail"}>
                  {current.filter_authorized ? "인증 성공" : "인증 실패"}
                </span>
              </div>
              <Secret label="client_id" value={current.client_id} />
              <Secret label="client_key" value={current.client_key} />
              <Secret label="client_secret" value={current.client_secret} />
              <p className="msg">{current.filter_message}</p>
              <div className="actions">
                <button
                  type="button"
                  className="ghost"
                  onClick={() =>
                    void copy(`${current.client_id}\n${current.client_key}\n${current.client_secret}`).then(() =>
                      setToast("자격 증명을 복사했습니다."),
                    )
                  }
                >
                  모두 복사
                </button>
                <button type="button" className="ghost" onClick={() => void showAuth(current)}>
                  인증 헤더 보기
                </button>
              </div>
              {authSample != null && <pre>{JSON.stringify(authSample, null, 2)}</pre>}
            </>
          )}
        </div>
      </section>

      <section className="card">
        <h2>발급 이력</h2>
        {keys.length === 0 ? (
          <p className="empty">이 브라우저에 저장된 키가 없습니다.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>환경</th>
                  <th>client_id</th>
                  <th>client_key</th>
                  <th>서버</th>
                  <th>인증</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {keys.map((key) => (
                  <tr key={key.id}>
                    <td>
                      <span className={key.env === "PROD" ? "badge prod" : "badge dev"}>
                        {key.env === "PROD" ? "상용" : "개발"}
                      </span>
                    </td>
                    <td className="mono">{key.client_id}</td>
                    <td className="mono">{key.client_key}</td>
                    <td className="mono">{key.filter_host || "-"}</td>
                    <td>
                      <span className={key.filter_authorized ? "badge ok" : "badge fail"}>
                        {key.filter_authorized ? "성공" : "실패"}
                      </span>
                    </td>
                    <td>
                      <button type="button" className="link" onClick={() => setCurrent(key)}>
                        보기
                      </button>{" "}
                      <button type="button" className="link danger" onClick={() => remove(key.id)}>
                        삭제
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Secret({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="secret">
      <span>{label}</span>
      <code>{value}</code>
      <button
        type="button"
        onClick={() =>
          void copy(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          })
        }
      >
        {copied ? "복사됨" : "복사"}
      </button>
    </div>
  );
}
