import { useState } from "react";
import { api, useSnapshot } from "@/lib/client";
import { Field, Toast, useToast } from "@/components/ui";

export default function DefaultActTypePage() {
  const { message, show } = useToast();
  const data = useSnapshot();
  const [code, setCode] = useState("ME21001001");
  const [actType, setActType] = useState("3, 2400");
  const [result, setResult] = useState<unknown>(null);

  function create() {
    const res = api("POST", `/defaultacttype/${encodeURIComponent(code)}`, { act_type: actType });
    show(res.rc === 200 ? "등록했습니다." : String(res.resMsg));
  }

  function update() {
    const res = api("PUT", `/defaultacttype/${encodeURIComponent(code)}`, { act_type: actType });
    show(res.rc === 200 ? "수정했습니다." : String(res.resMsg));
  }

  function lookup() {
    const res = api("GET", `/defaultacttype/${encodeURIComponent(code)}`);
    setResult(res.resMsg);
    show(res.rc === 200 ? "조회했습니다." : String(res.resMsg));
  }

  function remove() {
    const res = api("DELETE", `/defaultacttype/${encodeURIComponent(code)}`);
    show(res.rc === 200 ? "삭제(use_flag=N) 처리했습니다." : String(res.resMsg));
  }

  return (
    <div>
      <h1 className="page-title">Default ActType (내부관리)</h1>
      <p className="page-desc">기본 서비스의 ActType 매핑을 관리합니다.</p>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row">
          <Field label="서비스 코드">
            <input value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
          <Field label="act_type">
            <input value={actType} onChange={(e) => setActType(e.target.value)} />
          </Field>
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" onClick={create}>
            등록
          </button>
          <button className="btn secondary" onClick={lookup}>
            조회
          </button>
          <button className="btn secondary" onClick={update}>
            수정
          </button>
          <button className="btn danger" onClick={remove}>
            삭제
          </button>
        </div>
        {result != null && <pre className="mono">{JSON.stringify(result, null, 2)}</pre>}
      </div>
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>서비스 코드</th>
              <th>act_type</th>
              <th>use_flag</th>
            </tr>
          </thead>
          <tbody>
            {data.defaultActTypes.map((row) => (
              <tr key={row.service_code}>
                <td className="mono">{row.service_code}</td>
                <td className="mono">{row.act_type}</td>
                <td>{row.use_flag}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Toast message={message} />
    </div>
  );
}
