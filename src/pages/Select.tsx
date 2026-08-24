import { useMemo, useState } from "react";
import { api, useSnapshot } from "@/lib/client";
import { Field, Toast, useToast } from "@/components/ui";

export default function SelectServicesPage() {
  const { message, show } = useToast();
  const data = useSnapshot();
  const [clientId, setClientId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const clients = useMemo(
    () =>
      Array.from(
        new Set([...data.clients.map((c) => c.client_id), ...data.devices.map((d) => d.client_id)]),
      ),
    [data.clients, data.devices],
  );

  const selectedId = clientId || clients[0] || "";

  const mapped = useMemo(
    () =>
      new Set(data.mappings.filter((m) => m.client_id === selectedId).map((m) => m.service_code)),
    [data.mappings, selectedId],
  );

  function selectOne(code: string) {
    if (!selectedId) {
      show("먼저 키를 발급하세요.");
      return;
    }
    const result = api("POST", `/client/${encodeURIComponent(selectedId)}/service/${encodeURIComponent(code)}`);
    show(result.rc === 200 ? "서비스를 선택했습니다." : String(result.resMsg));
  }

  function cancelOne(code: string) {
    const result = api("DELETE", `/client/${encodeURIComponent(selectedId)}/service/${encodeURIComponent(code)}`);
    show(result.rc === 200 ? "서비스 선택을 취소했습니다." : String(result.resMsg));
  }

  function bulk(action: "add" | "delete") {
    if (!selectedId) {
      show("먼저 키를 발급하세요.");
      return;
    }
    const result = api("POST", `/client/${encodeURIComponent(selectedId)}/services`, {
      action,
      services: picked,
    });
    show(result.rc === 200 ? "일괄 반영했습니다." : String(result.resMsg));
    setPicked([]);
  }

  return (
    <div>
      <h1 className="page-title">서비스 선택 · 삭제</h1>
      <p className="page-desc">
        발급된 클라이언트에 기가지니 서비스를 연결하거나 해제합니다. 단일 매핑과
        일괄(add/delete) 매핑을 모두 지원합니다.
      </p>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="row">
          <Field label="클라이언트">
            <select value={selectedId} onChange={(e) => setClientId(e.target.value)}>
              {clients.length === 0 && <option value="">키를 먼저 발급하세요</option>}
              {clients.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </Field>
          <button className="btn" disabled={!picked.length} onClick={() => bulk("add")}>
            선택 일괄 등록
          </button>
          <button className="btn secondary" disabled={!picked.length} onClick={() => bulk("delete")}>
            선택 일괄 삭제
          </button>
        </div>
      </div>
      <div className="service-grid">
        {data.services.map((service) => {
          const active = mapped.has(service.service_code);
          const checked = picked.includes(service.service_code);
          return (
            <div key={service.service_code} className={`service-item ${active ? "active" : ""}`}>
              <label className="row">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    setPicked((prev) =>
                      e.target.checked
                        ? [...prev, service.service_code]
                        : prev.filter((code) => code !== service.service_code),
                    );
                  }}
                />
                <strong>{service.service_name || service.service_code}</strong>
                <span className={`badge ${active ? "ok" : ""}`}>{active ? "사용 중" : "미선택"}</span>
              </label>
              <p className="mono">{service.service_code}</p>
              <p>
                카메라 {service.use_camera} · 블루투스 {service.use_bluetooth} · 화면 {service.use_display}
              </p>
              <div className="row">
                {active ? (
                  <button className="btn secondary" onClick={() => cancelOne(service.service_code)}>
                    선택 삭제
                  </button>
                ) : (
                  <button className="btn" onClick={() => selectOne(service.service_code)}>
                    서비스 선택
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <Toast message={message} />
    </div>
  );
}
