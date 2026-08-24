import { useState } from "react";
import { consoleAction } from "@/lib/client";
import { Field, Toast, useToast } from "@/components/ui";

export default function SettingsPage() {
  const { message, show } = useToast();
  const [secret, setSecret] = useState("apilink-demo-secret");
  const [uri, setUri] = useState("/developers/v1.0/client");
  const [auth, setAuth] = useState<unknown>(null);

  async function sign() {
    const result = await consoleAction("sign", { secret_key: secret, uri });
    setAuth(result.resMsg);
    show("서명을 생성했습니다.");
  }

  async function reset() {
    await consoleAction("reset");
    show("로컬 Filtering Server 데이터를 초기화했습니다.");
  }

  return (
    <div>
      <h1 className="page-title">인증 · 규격 설정</h1>
      <p className="page-desc">
        요청마다 X-Client-Type: DEV_CENTER, X-Auth-Timestamp, X-Auth-Signature를
        붙입니다. Timestamp는 yyyy-MM-ddTHH:mm:ss.SSSZRRRR 형식이고, 서명은
        Timestamp+URI를 HMAC-SHA256한 뒤 Base64로 인코딩합니다.
      </p>
      <div className="card" style={{ marginBottom: 20 }}>
        <p>
          개발 호스트: <span className="mono">https://dev.gigagenie.ai:13089</span>
        </p>
        <p>
          인사이드 개발 서버: <span className="mono">inside-dev.gigagenie.ai:30109</span>
        </p>
        <p>
          인사이드 상용 서버: <span className="mono">inside.gigagenie.ai:9080</span>
        </p>
        <p>
          로컬 엔드포인트: <span className="mono">/developers/v1.0/*</span>
        </p>
        <p>Content-Type: application/json;charset=UTF-8</p>
        <p>공통 결과: JSON rc, resMsg (200 성공, 400 파라미터, 520 없음, 521 중복)</p>
      </div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row">
          <Field label="비밀키">
            <input value={secret} onChange={(e) => setSecret(e.target.value)} />
          </Field>
          <Field label="Request URI">
            <input value={uri} onChange={(e) => setUri(e.target.value)} />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" onClick={sign}>
            Timestamp / Signature 생성
          </button>
          <button className="btn danger" onClick={reset}>
            데이터 초기화
          </button>
        </div>
        {auth != null && <pre className="mono">{JSON.stringify(auth, null, 2)}</pre>}
      </div>
      <Toast message={message} />
    </div>
  );
}
