import { useState } from "react";
import { api, useSnapshot } from "@/lib/client";
import { Field, Toast, useToast } from "@/components/ui";

const empty = {
  service_code: "",
  service_name: "",
  use_camera: "N",
  use_bluetooth: "N",
  use_display: "Y",
  default_service_yn: "N",
};

export default function ServicesPage() {
  const { message, show } = useToast();
  const data = useSnapshot();
  const [form, setForm] = useState(empty);

  function set(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function create() {
    const result = api("POST", "/service", form);
    show(result.rc === 200 ? "서비스를 등록했습니다." : String(result.resMsg));
  }

  function update() {
    const result = api("PUT", `/service/${encodeURIComponent(form.service_code)}`, form);
    show(result.rc === 200 ? "서비스를 수정했습니다." : String(result.resMsg));
  }

  function remove(code: string) {
    const result = api("DELETE", `/service/${encodeURIComponent(code)}`);
    show(result.rc === 200 ? "서비스를 삭제했습니다." : String(result.resMsg));
  }

  return (
    <div>
      <h1 className="page-title">서비스 카탈로그</h1>
      <p className="page-desc">
        기가지니 인사이드에서 사용할 서비스를 등록·조회·수정·삭제합니다. 생활비서,
        뮤직, 라디오 등 기본 서비스가 미리 들어 있습니다.
      </p>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row">
          <Field label="서비스 코드">
            <input value={form.service_code} onChange={(e) => set("service_code", e.target.value)} />
          </Field>
          <Field label="서비스 이름">
            <input value={form.service_name} onChange={(e) => set("service_name", e.target.value)} />
          </Field>
          <Field label="카메라 필요">
            <select value={form.use_camera} onChange={(e) => set("use_camera", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
          <Field label="블루투스 필요">
            <select value={form.use_bluetooth} onChange={(e) => set("use_bluetooth", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
          <Field label="화면 필요">
            <select value={form.use_display} onChange={(e) => set("use_display", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
          <Field label="기본/프리미엄">
            <select value={form.default_service_yn} onChange={(e) => set("default_service_yn", e.target.value)}>
              <option value="Y">기본(Y)</option>
              <option value="N">프리미엄(N)</option>
            </select>
          </Field>
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" onClick={create}>
            등록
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
              <th>이름</th>
              <th>카메라</th>
              <th>BT</th>
              <th>화면</th>
              <th>기본</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.services.map((service) => (
              <tr key={service.service_code}>
                <td className="mono">{service.service_code}</td>
                <td>{service.service_name || "-"}</td>
                <td>{service.use_camera}</td>
                <td>{service.use_bluetooth}</td>
                <td>{service.use_display}</td>
                <td>{service.default_service_yn}</td>
                <td>
                  <button className="btn secondary" onClick={() => setForm({ ...empty, ...service, service_name: service.service_name || "" })}>
                    불러오기
                  </button>{" "}
                  <button className="btn danger" onClick={() => remove(service.service_code)}>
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
