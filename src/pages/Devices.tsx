import { useState } from "react";
import { api, useSnapshot } from "@/lib/client";
import { Field, Toast, useToast } from "@/components/ui";

const empty = {
  client_id: "",
  device_name: "gigagenie_inside",
  factory_name: "KT",
  model_num: "GiGAGenie",
  display_yn: "N",
  camera_yn: "Y",
  bluetooth_yn: "Y",
};

export default function DevicesPage() {
  const { message, show } = useToast();
  const data = useSnapshot();
  const [form, setForm] = useState(empty);
  const [uuid, setUuid] = useState<{ uuid_cnt?: number; max_cnt?: number; error?: unknown } | null>(null);

  function set(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function save(update = false) {
    const result = update
      ? api("PUT", `/device/${encodeURIComponent(form.client_id)}`, form)
      : api("POST", "/device", form);
    show(result.rc === 200 ? "저장했습니다." : String(result.resMsg));
  }

  function remove(id: string) {
    const result = api("DELETE", `/device/${encodeURIComponent(id)}`);
    show(result.rc === 200 ? "삭제했습니다." : String(result.resMsg));
  }

  function lookup(id: string) {
    const device = api("GET", `/device/${encodeURIComponent(id)}`);
    const count = api("GET", `/device/cnt/${encodeURIComponent(id)}`);
    if (device.rc === 200) setForm({ ...(device.resMsg as { device: typeof empty }).device });
    setUuid(count.rc === 200 ? (count.resMsg as { uuid_cnt: number; max_cnt: number }) : { error: count.resMsg });
  }

  return (
    <div>
      <h1 className="page-title">인사이드 디바이스</h1>
      <p className="page-desc">특정 단말 정보 등록/조회/수정/삭제와 UUID 발급 수·Max Count 조회를 지원합니다.</p>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row">
          <Field label="client_id">
            <input value={form.client_id} onChange={(e) => set("client_id", e.target.value)} />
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
          <Field label="화면">
            <select value={form.display_yn} onChange={(e) => set("display_yn", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
          <Field label="카메라">
            <select value={form.camera_yn} onChange={(e) => set("camera_yn", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
          <Field label="블루투스">
            <select value={form.bluetooth_yn} onChange={(e) => set("bluetooth_yn", e.target.value)}>
              <option>Y</option>
              <option>N</option>
            </select>
          </Field>
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn" onClick={() => save(false)}>
            등록
          </button>
          <button className="btn secondary" onClick={() => save(true)}>
            수정
          </button>
          <button className="btn secondary" onClick={() => lookup(form.client_id)}>
            조회 / UUID
          </button>
        </div>
        {uuid && (
          <p style={{ marginTop: 16 }}>
            UUID 발급 수 {uuid.uuid_cnt ?? "-"} / Max {uuid.max_cnt ?? "-"}
            {uuid.error ? ` (${String(uuid.error)})` : ""}
          </p>
        )}
      </div>
      <div className="card">
        {data.devices.length === 0 ? (
          <p className="empty">등록된 디바이스가 없습니다. 키 발급 시 함께 등록됩니다.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>client_id</th>
                <th>이름</th>
                <th>제조사</th>
                <th>모델</th>
                <th>화면</th>
                <th>카메라</th>
                <th>BT</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.devices.map((device) => (
                <tr key={device.client_id}>
                  <td className="mono">{device.client_id}</td>
                  <td>{device.device_name}</td>
                  <td>{device.factory_name}</td>
                  <td>{device.model_num}</td>
                  <td>{device.display_yn}</td>
                  <td>{device.camera_yn}</td>
                  <td>{device.bluetooth_yn}</td>
                  <td>
                    <button className="btn secondary" onClick={() => setForm(device)}>
                      불러오기
                    </button>{" "}
                    <button className="btn danger" onClick={() => remove(device.client_id)}>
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
