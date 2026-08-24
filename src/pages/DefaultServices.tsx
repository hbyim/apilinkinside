import { useState } from "react";
import { api, useSnapshot } from "@/lib/client";
import { Field, Toast, useToast } from "@/components/ui";

const empty = {
  service_code: "",
  use_camera: "N",
  use_bluetooth: "N",
  use_display: "Y",
  default_service_yn: "Y",
};

export default function DefaultServicesPage() {
  const { message, show } = useToast();
  const data = useSnapshot();
  const [form, setForm] = useState(empty);

  function set(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function create() {
    const result = api("POST", "/defaultservice", form);
    show(result.rc === 200 ? "등록했습니다." : String(result.resMsg));
  }

  function update() {
    const result = api("PUT", `/defaultservice/${encodeURIComponent(form.service_code)}`, form);
    show(result.rc === 200 ? "수정했습니다." : String(result.resMsg));
  }

  function lookup() {
    const result = api("GET", `/defaultservice/${encodeURIComponent(form.service_code)}`);
    show(result.rc === 200 ? "조회 성공" : String(result.resMsg));
  }

  function remove(code: string) {
    const result = api("DELETE", `/defaultservice/${encodeURIComponent(code)}`);
    show(result.rc === 200 ? "삭제했습니다." : String(result.resMsg));
  }

  return (
    <div>
      <h1 className="page-title">Default 서비스 (내부관리)</h1>
      <p className="page-desc">기본 제공 서비스 목록을 등록·조회·수정·삭제합니다.</p>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row">
          <Field label="서비스 코드">
            <input value={form.service_code} onChange={(e) => set("service_code", e.target.value)} />
          </Field>
          <Field label="카메라">
            <select value={form.use_camera} onChange={(e) => set("use_camera", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
          <Field label="블루투스">
            <select value={form.use_bluetooth} onChange={(e) => set("use_bluetooth", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
          <Field label="화면">
            <select value={form.use_display} onChange={(e) => set("use_display", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
          <Field label="기본 여부">
            <select value={form.default_service_yn} onChange={(e) => set("default_service_yn", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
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
        </div>
      </div>
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>코드</th>
              <th>카메라</th>
              <th>BT</th>
              <th>화면</th>
              <th>기본</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.defaultServices.map((row) => (
              <tr key={row.service_code}>
                <td className="mono">{row.service_code}</td>
                <td>{row.use_camera}</td>
                <td>{row.use_bluetooth}</td>
                <td>{row.use_display}</td>
                <td>{row.default_service_yn}</td>
                <td>
                  <button className="btn secondary" onClick={() => setForm(row)}>
                    불러오기
                  </button>{" "}
                  <button className="btn danger" onClick={() => remove(row.service_code)}>
                    삭제
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Toast message={message} />
    </div>
  );
}
