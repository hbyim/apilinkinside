import { useState } from "react";
import { consoleAction } from "@/lib/client";
import { defaultFilterSettings, loadFilterSettings, saveFilterSettings } from "@/lib/filter-config";
import { Field, Toast, useToast } from "@/components/ui";

export default function SettingsPage() {
  const { message, show } = useToast();
  const [settings, setSettings] = useState(loadFilterSettings);
  const [uri, setUri] = useState("/developers/v1.0/client");
  const [auth, setAuth] = useState<unknown>(null);

  async function sign() {
    const result = await consoleAction("sign", { secret_key: settings.secret, uri });
    setAuth(result.resMsg);
    show("서명을 생성했습니다.");
  }

  function persist() {
    saveFilterSettings(settings);
    show("Filtering 서버 설정을 저장했습니다.");
  }

  async function reset() {
    await consoleAction("reset");
    show("로컬 콘솔 데이터를 초기화했습니다.");
  }

  return (
    <div>
      <h1 className="page-title">인증 · 규격 설정</h1>
      <p className="page-desc">
        adp-if HttpClientFilteringAPI와 동일하게 X-Client-Type: DEV_CENTER,
        X-Auth-Timestamp, X-Auth-Signature를 붙입니다. Timestamp는 로컬 시간
        yyyy-MM-ddTHH:mm:ss.SSSZRRRR이고, 서명은 Timestamp+URI를 HMAC-SHA256한 뒤
        Base64로 인코딩합니다. HMAC 비밀키 기본값은 filteringapi.scretKey입니다.
      </p>
      <div className="card" style={{ marginBottom: 20 }}>
        <p>개발 Filtering: <span className="mono">https://inside-dev.gigagenie.ai:8443</span></p>
        <p>상용 Filtering: <span className="mono">https://inside.gigagenie.ai:8443</span></p>
        <p>로컬 HMAC 프록시: <span className="mono">/api/filter</span></p>
        <p>Content-Type: application/json;charset=UTF-8</p>
        <p>공통 결과: JSON rc, resMsg (200 성공, 400 파라미터, 520 없음, 521 중복)</p>
      </div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row">
          <Field label="HMAC 비밀키 (filteringapi.scretKey)">
            <input value={settings.secret} onChange={(e) => setSettings({ ...settings, secret: e.target.value })} />
          </Field>
          <Field label="Request URI">
            <input value={uri} onChange={(e) => setUri(e.target.value)} />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <Field label="개발 호스트 (줄바꿈으로 여러 개)">
            <textarea
              rows={4}
              value={settings.devHosts}
              onChange={(e) => setSettings({ ...settings, devHosts: e.target.value })}
            />
          </Field>
          <Field label="상용 호스트 (줄바꿈으로 여러 개)">
            <textarea
              rows={4}
              value={settings.prodHosts}
              onChange={(e) => setSettings({ ...settings, prodHosts: e.target.value })}
            />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" onClick={persist}>
            서버 설정 저장
          </button>
          <button className="btn secondary" onClick={() => setSettings(defaultFilterSettings())}>
            기본값 복원
          </button>
          <button className="btn secondary" onClick={sign}>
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
