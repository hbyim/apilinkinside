import { useEffect, useMemo, useState } from "react";
import { INSIDE_SERVICES } from "../lib/catalog";
import { registerAndAuth } from "../lib/filter";
import { createAgentAuth, createFilterAuth } from "../lib/hmac";
import { issueProdKey, type IssuedKey } from "../lib/keys";
import { STATUS_LABEL } from "../lib/status";
import { loadStore, removeDevice, upsertDevice } from "../lib/store";
import type { InsideDevice } from "../lib/types";

function copy(text: string) {
  return navigator.clipboard.writeText(text);
}

function serviceNames(codes: string[]) {
  return codes
    .map((code) => INSIDE_SERVICES.find((s) => s.service_code === code)?.service_name || code)
    .join(", ");
}

export default function MyDevicePage({
  revision,
  onToast,
}: {
  revision: number;
  onToast: (msg: string) => void;
}) {
  const [tick, setTick] = useState(0);
  const devices = useMemo(() => loadStore().devices, [revision, tick]);
  const [openSeq, setOpenSeq] = useState<string | null>(devices[0]?.serviceSeq ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const [authSample, setAuthSample] = useState<unknown>(null);

  const current = devices.find((d) => d.serviceSeq === openSeq) || devices[0] || null;

  useEffect(() => {
    if (revision === 0) return;
    const newest = loadStore().devices[0];
    if (newest) setOpenSeq(newest.serviceSeq);
  }, [revision]);

  function refresh() {
    setTick((n) => n + 1);
  }

  async function issueCommercial(device: InsideDevice) {
    if (!device.devKey) {
      onToast("개발키가 없습니다. 디바이스를 다시 등록하세요.");
      return;
    }
    setBusy(device.serviceSeq);
    const applying: InsideDevice = { ...device, status: "VERIFY_APPLY" };
    upsertDevice(applying);
    const creds = issueProdKey(device.devKey.client_id);
    const prodKey: IssuedKey = {
      env: "PROD",
      ...creds,
      created_at: new Date().toISOString(),
    };
    const next: InsideDevice = { ...applying, status: "VERIFY_OK", prodKey };
    const result = await registerAndAuth(next, prodKey);
    next.prodKey = {
      ...prodKey,
      filter_host: result.host,
      filter_registered: result.registered,
      filter_authorized: result.authorized,
      filter_message: result.message,
    };
    upsertDevice(next);
    setBusy(null);
    refresh();
    if (result.authorized) onToast("상용키가 발급되고 인증되었습니다.");
    else if (result.registered) onToast("상용키는 등록됐지만 조회 인증에는 실패했습니다.");
    else onToast(`상용키는 저장되었습니다. Filtering 연동: ${result.message}`);
  }

  async function showAuth(key: IssuedKey, device: InsideDevice) {
    const filter = await createFilterAuth("/developers/v1.0/client");
    const agent = await createAgentAuth(key.client_id, key.client_key, key.client_secret);
    setAuthSample({
      env: key.env,
      filtering: {
        "X-Client-Type": "DEV_CENTER",
        "X-Auth-Timestamp": filter.timestamp,
        "X-Auth-Signature": filter.signature,
        path: filter.path,
      },
      agent_v2_authorize: {
        "x-auth-clienttype": device.client_type,
        timestamp: agent.timestamp,
        signature: agent.signature,
        payload: { client_key: key.client_key, userid: "sample", devicemodel: device.model_num },
      },
    });
  }

  function del(device: InsideDevice) {
    if (!confirm(`${device.serviceName} 디바이스를 삭제할까요?`)) return;
    removeDevice(device.serviceSeq);
    onToast("삭제되었습니다.");
    refresh();
    setOpenSeq(loadStore().devices[0]?.serviceSeq ?? null);
  }

  if (devices.length === 0) {
    return (
      <section className="panel">
        <h2>My Device</h2>
        <p className="empty">등록된 디바이스가 없습니다. 인사이드 디바이스 등록에서 먼저 신청하세요.</p>
      </section>
    );
  }

  return (
    <div>
      <section className="panel">
        <h2>My Device</h2>
        <p className="note">등록한 디바이스 정보와 개발키·상용키를 확인합니다.</p>
        <div className="table-wrap">
          <table className="list">
            <thead>
              <tr>
                <th>서비스명</th>
                <th>서비스 ID</th>
                <th>타입</th>
                <th>상태</th>
                <th>등록일</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((device) => (
                <tr
                  key={device.serviceSeq}
                  className={device.serviceSeq === openSeq ? "active" : ""}
                  onClick={() => setOpenSeq(device.serviceSeq)}
                >
                  <td>{device.serviceName}</td>
                  <td className="mono">{device.serviceId}</td>
                  <td>{device.client_type}</td>
                  <td>
                    <span className={`badge st-${device.status}`}>{STATUS_LABEL[device.status]}</span>
                  </td>
                  <td>{device.created_at.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {current && (
        <section className="panel">
          <h2>디바이스 상세</h2>
          <table className="form">
            <tbody>
              <tr>
                <th>서비스명</th>
                <td>{current.serviceName}</td>
              </tr>
              <tr>
                <th>서비스 ID</th>
                <td className="mono">{current.serviceId}</td>
              </tr>
              <tr>
                <th>설명</th>
                <td>{current.appDescription || "-"}</td>
              </tr>
              <tr>
                <th>단말</th>
                <td>
                  {current.device_name} / {current.factory_name} / {current.model_num}
                </td>
              </tr>
              <tr>
                <th>사양</th>
                <td>
                  화면 {current.display_yn} · 카메라 {current.camera_yn} · 블루투스 {current.bluetooth_yn}
                </td>
              </tr>
              <tr>
                <th>클라이언트</th>
                <td>
                  {current.client_type}
                  {current.os_type ? ` · ${current.os_type}` : ""}
                  {current.pkg_name ? ` · ${current.pkg_name}` : ""}
                </td>
              </tr>
              <tr>
                <th>탑재 서비스</th>
                <td>{serviceNames(current.services) || "-"}</td>
              </tr>
            </tbody>
          </table>

          {current.devKey && (
            <KeyBox
              title="개발키"
              keyRow={current.devKey}
              onCopy={() =>
                void copy(`${current.devKey!.client_id}\n${current.devKey!.client_key}\n${current.devKey!.client_secret}`).then(
                  () => onToast("개발키를 복사했습니다."),
                )
              }
              onAuth={() => void showAuth(current.devKey!, current)}
            />
          )}

          {current.prodKey ? (
            <KeyBox
              title="상용키"
              keyRow={current.prodKey}
              onCopy={() =>
                void copy(
                  `${current.prodKey!.client_id}\n${current.prodKey!.client_key}\n${current.prodKey!.client_secret}`,
                ).then(() => onToast("상용키를 복사했습니다."))
              }
              onAuth={() => void showAuth(current.prodKey!, current)}
            />
          ) : (
            <p className="note">상용키는 개발키와 같은 client_id를 사용하고, client_key_cb / client_secret_cb 시드로 발급됩니다.</p>
          )}

          <div className="btn-row">
            {!current.prodKey && (
              <button
                type="button"
                className="btn-red"
                disabled={busy === current.serviceSeq}
                onClick={() => void issueCommercial(current)}
              >
                {busy === current.serviceSeq ? "발급 중…" : "상용검증신청 · 상용키 발급"}
              </button>
            )}
            <button type="button" className="btn-gray" onClick={() => del(current)}>
              삭제
            </button>
          </div>
          {authSample != null && <pre>{JSON.stringify(authSample, null, 2)}</pre>}
        </section>
      )}
    </div>
  );
}

function KeyBox({
  title,
  keyRow,
  onCopy,
  onAuth,
}: {
  title: string;
  keyRow: IssuedKey;
  onCopy: () => void;
  onAuth: () => void;
}) {
  return (
    <div className="keybox">
      <div className="keybox-head">
        <h3>{title}</h3>
        <span className={keyRow.filter_authorized ? "badge ok" : "badge fail"}>
          {keyRow.filter_authorized ? "인증 성공" : keyRow.filter_registered ? "등록됨 · 인증 실패" : "Filtering 미연동"}
        </span>
      </div>
      <Secret label="client_id" value={keyRow.client_id} />
      <Secret label="client_key" value={keyRow.client_key} />
      <Secret label="client_secret" value={keyRow.client_secret} />
      {keyRow.filter_message && <p className="msg">{keyRow.filter_message}</p>}
      <div className="btn-row tight">
        <button type="button" className="btn-gray" onClick={onCopy}>
          모두 복사
        </button>
        <button type="button" className="btn-gray" onClick={onAuth}>
          인증 헤더 보기
        </button>
      </div>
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
