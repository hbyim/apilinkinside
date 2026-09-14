import { useState } from "react";
import { defaultServiceCodes, INSIDE_SERVICES, nextServiceId } from "../lib/catalog";
import { registerAndAuth } from "../lib/filter";
import { issueDevKey, type ClientType } from "../lib/keys";
import { loadStore, saveProposal, upsertDevice } from "../lib/store";
import type { BizProposal, InsideDevice, UserDiv } from "../lib/types";

const emptyProposal = {
  personalInfoAgreementYn: "N" as "Y" | "N",
  noticeAgreementYn: "N" as "Y" | "N",
  bizPartnershipTitle: "",
  partnershipContent: "",
  expectedEffects: "",
  userDiv: "CORP" as UserDiv,
  userName: "",
  proposerName: "",
  telNo: "",
  email: "",
  hpageUrl: "",
};

const emptyDevice = {
  serviceName: "",
  appDescription: "",
  client_type: "GINSIDE" as ClientType,
  os_type: "android" as "ios" | "android",
  pkg_name: "",
  device_name: "",
  factory_name: "",
  model_num: "",
  display_yn: "N" as "Y" | "N",
  camera_yn: "N" as "Y" | "N",
  bluetooth_yn: "N" as "Y" | "N",
  services: defaultServiceCodes() as string[],
};

export default function DeviceRegPage({
  onRegistered,
  onToast,
}: {
  onRegistered: () => void;
  onToast: (msg: string) => void;
}) {
  const [proposal, setProposal] = useState({ ...emptyProposal });
  const [form, setForm] = useState({ ...emptyDevice });
  const [busy, setBusy] = useState(false);
  const [hasProposal, setHasProposal] = useState(() => Boolean(loadStore().proposal));
  const savedProposal = loadStore().proposal;

  function patchProposal<K extends keyof typeof proposal>(key: K, value: (typeof proposal)[K]) {
    setProposal((prev) => ({ ...prev, [key]: value }));
  }
  function patchForm<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function submitProposal() {
    if (proposal.personalInfoAgreementYn !== "Y" || proposal.noticeAgreementYn !== "Y") {
      onToast("개인정보 제공 동의와 안내사항 동의가 필요합니다.");
      return;
    }
    if (!proposal.bizPartnershipTitle.trim() || !proposal.partnershipContent.trim() || !proposal.proposerName.trim()) {
      onToast("제휴 제목, 내용, 제안자명은 필수입니다.");
      return;
    }
    const saved: BizProposal = { ...proposal, created_at: new Date().toISOString() };
    saveProposal(saved);
    setHasProposal(true);
    onToast("사업제휴정보가 저장되었습니다.");
  }

  async function submitDevice() {
    if (!loadStore().proposal) {
      onToast("먼저 정보제공 동의 및 사업제휴를 신청하세요.");
      return;
    }
    if (!form.serviceName.trim() || !form.device_name.trim() || !form.factory_name.trim() || !form.model_num.trim()) {
      onToast("서비스명, 단말명, 제조사, 모델명은 필수입니다.");
      return;
    }
    if (form.client_type === "GPLUG2" && (!form.os_type || !form.pkg_name.trim())) {
      onToast("GPLUG2는 OS와 패키지명이 필수입니다.");
      return;
    }
    if (loadStore().devices.some((d) => d.serviceName === form.serviceName.trim())) {
      onToast("이미 존재하는 서비스 명 입니다.");
      return;
    }
    setBusy(true);
    const serviceId = nextServiceId();
    const creds = issueDevKey(serviceId);
    const device: InsideDevice = {
      serviceSeq: `${Date.now()}`,
      serviceId,
      serviceName: form.serviceName.trim(),
      appDescription: form.appDescription.trim(),
      client_type: form.client_type,
      os_type: form.os_type,
      pkg_name: form.pkg_name.trim() || undefined,
      device_name: form.device_name.trim(),
      factory_name: form.factory_name.trim(),
      model_num: form.model_num.trim(),
      display_yn: form.display_yn,
      camera_yn: form.camera_yn,
      bluetooth_yn: form.bluetooth_yn,
      services: form.services,
      status: "DEV_OK",
      created_at: new Date().toISOString(),
      devKey: {
        env: "DEV",
        ...creds,
        created_at: new Date().toISOString(),
      },
    };
    const result = await registerAndAuth(device, device.devKey!);
    device.devKey = {
      ...device.devKey!,
      filter_host: result.host,
      filter_registered: result.registered,
      filter_authorized: result.authorized,
      filter_message: result.message,
    };
    upsertDevice(device);
    setBusy(false);
    setForm({ ...emptyDevice });
    if (result.authorized) onToast("디바이스가 등록되고 개발키가 발급·인증되었습니다.");
    else if (result.registered) onToast("디바이스와 개발키는 등록됐지만 조회 인증에는 실패했습니다.");
    else onToast(`등록은 저장되었습니다. Filtering 연동: ${result.message}`);
    onRegistered();
  }

  function toggleService(code: string) {
    setForm((prev) => ({
      ...prev,
      services: prev.services.includes(code) ? prev.services.filter((c) => c !== code) : [...prev.services, code],
    }));
  }

  return (
    <div>
      {!hasProposal ? (
        <section className="panel">
          <h2>정보제공 동의 및 사업제휴 신청</h2>
          <p className="note">
            인사이드 디바이스 등록 전에 사업제휴 신청이 필요합니다. 포털 API는{" "}
            <code>PUT /v1/service/insertBizProposalInfo</code> 입니다.
          </p>
          <table className="form">
            <tbody>
              <tr>
                <th>
                  개인정보 제공 동의 <em>*</em>
                </th>
                <td>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={proposal.personalInfoAgreementYn === "Y"}
                      onChange={(e) => patchProposal("personalInfoAgreementYn", e.target.checked ? "Y" : "N")}
                    />
                    개인정보 수집 및 이용에 동의합니다.
                  </label>
                </td>
              </tr>
              <tr>
                <th>
                  안내사항 동의 <em>*</em>
                </th>
                <td>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={proposal.noticeAgreementYn === "Y"}
                      onChange={(e) => patchProposal("noticeAgreementYn", e.target.checked ? "Y" : "N")}
                    />
                    안내사항을 확인하였으며 동의합니다.
                  </label>
                </td>
              </tr>
              <tr>
                <th>구분</th>
                <td>
                  <select value={proposal.userDiv} onChange={(e) => patchProposal("userDiv", e.target.value as UserDiv)}>
                    <option value="CORP">기업</option>
                    <option value="PUB">공공기관</option>
                    <option value="INDI">개인</option>
                    <option value="ETC">기타</option>
                  </select>
                </td>
              </tr>
              <tr>
                <th>회사/기관명</th>
                <td>
                  <input value={proposal.userName} onChange={(e) => patchProposal("userName", e.target.value)} />
                </td>
              </tr>
              <tr>
                <th>
                  사업제휴 제목 <em>*</em>
                </th>
                <td>
                  <input
                    value={proposal.bizPartnershipTitle}
                    onChange={(e) => patchProposal("bizPartnershipTitle", e.target.value)}
                  />
                </td>
              </tr>
              <tr>
                <th>
                  사업제휴 내용 <em>*</em>
                </th>
                <td>
                  <textarea
                    rows={4}
                    value={proposal.partnershipContent}
                    onChange={(e) => patchProposal("partnershipContent", e.target.value)}
                  />
                </td>
              </tr>
              <tr>
                <th>기대효과</th>
                <td>
                  <textarea
                    rows={3}
                    value={proposal.expectedEffects}
                    onChange={(e) => patchProposal("expectedEffects", e.target.value)}
                  />
                </td>
              </tr>
              <tr>
                <th>
                  제안자명 <em>*</em>
                </th>
                <td>
                  <input value={proposal.proposerName} onChange={(e) => patchProposal("proposerName", e.target.value)} />
                </td>
              </tr>
              <tr>
                <th>연락처</th>
                <td>
                  <input value={proposal.telNo} onChange={(e) => patchProposal("telNo", e.target.value)} />
                </td>
              </tr>
              <tr>
                <th>이메일</th>
                <td>
                  <input value={proposal.email} onChange={(e) => patchProposal("email", e.target.value)} />
                </td>
              </tr>
              <tr>
                <th>홈페이지 URL</th>
                <td>
                  <input value={proposal.hpageUrl} onChange={(e) => patchProposal("hpageUrl", e.target.value)} />
                </td>
              </tr>
            </tbody>
          </table>
          <div className="btn-row">
            <button type="button" className="btn-red" onClick={submitProposal}>
              사업제휴 신청
            </button>
          </div>
        </section>
      ) : (
        <section className="panel done">
          <h2>정보제공 동의 및 사업제휴 신청</h2>
          <p>
            사업제휴정보가 저장되었습니다.
            {savedProposal?.bizPartnershipTitle ? ` (${savedProposal.bizPartnershipTitle})` : ""} 아래에서 디바이스를
            등록하세요.
          </p>
        </section>
      )}

      <section className="panel">
        <h2>인사이드 디바이스 등록</h2>
        <p className="note">
          단말·클라이언트 정보를 등록합니다. 승인 단계에서 <code>client_id</code>는 Base64(serviceId:epoch), 개발키는{" "}
          <code>client_key</code> / <code>client_secret</code> 시드로 발급됩니다. 이 클론에는 관리자 승인 화면이 없어
          등록과 동시에 개발키를 발급합니다.
        </p>
        <table className="form">
          <tbody>
            <tr>
              <th>
                서비스명 <em>*</em>
              </th>
              <td>
                <input
                  value={form.serviceName}
                  onChange={(e) => patchForm("serviceName", e.target.value)}
                  placeholder="단말/서비스 이름"
                />
              </td>
            </tr>
            <tr>
              <th>서비스 설명</th>
              <td>
                <textarea rows={3} value={form.appDescription} onChange={(e) => patchForm("appDescription", e.target.value)} />
              </td>
            </tr>
            <tr>
              <th>
                클라이언트 타입 <em>*</em>
              </th>
              <td>
                <label className="check">
                  <input type="radio" checked={form.client_type === "GINSIDE"} onChange={() => patchForm("client_type", "GINSIDE")} />
                  GINSIDE
                </label>
                <label className="check">
                  <input type="radio" checked={form.client_type === "GPLUG2"} onChange={() => patchForm("client_type", "GPLUG2")} />
                  GPLUG2
                </label>
              </td>
            </tr>
            <tr>
              <th>
                OS / 패키지명
                {form.client_type === "GPLUG2" ? <em> *</em> : null}
              </th>
              <td className="inline">
                <select value={form.os_type} onChange={(e) => patchForm("os_type", e.target.value as "ios" | "android")}>
                  <option value="android">android</option>
                  <option value="ios">ios</option>
                </select>
                <input value={form.pkg_name} onChange={(e) => patchForm("pkg_name", e.target.value)} placeholder="com.company.app" />
              </td>
            </tr>
            <tr>
              <th>
                단말명 <em>*</em>
              </th>
              <td>
                <input value={form.device_name} onChange={(e) => patchForm("device_name", e.target.value)} />
              </td>
            </tr>
            <tr>
              <th>
                제조사 <em>*</em>
              </th>
              <td>
                <input value={form.factory_name} onChange={(e) => patchForm("factory_name", e.target.value)} />
              </td>
            </tr>
            <tr>
              <th>
                모델명 <em>*</em>
              </th>
              <td>
                <input value={form.model_num} onChange={(e) => patchForm("model_num", e.target.value)} />
              </td>
            </tr>
            <tr>
              <th>단말 사양</th>
              <td>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.display_yn === "Y"}
                    onChange={(e) => patchForm("display_yn", e.target.checked ? "Y" : "N")}
                  />
                  화면(display)
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.camera_yn === "Y"}
                    onChange={(e) => patchForm("camera_yn", e.target.checked ? "Y" : "N")}
                  />
                  카메라
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={form.bluetooth_yn === "Y"}
                    onChange={(e) => patchForm("bluetooth_yn", e.target.checked ? "Y" : "N")}
                  />
                  블루투스
                </label>
              </td>
            </tr>
            <tr>
              <th>탑재 서비스</th>
              <td className="checks">
                {INSIDE_SERVICES.map((svc) => (
                  <label key={svc.service_code} className="check">
                    <input
                      type="checkbox"
                      checked={form.services.includes(svc.service_code)}
                      onChange={() => toggleService(svc.service_code)}
                    />
                    {svc.service_name}
                    <span className="code">{svc.service_code}</span>
                  </label>
                ))}
              </td>
            </tr>
          </tbody>
        </table>
        <div className="btn-row">
          <button type="button" className="btn-red" disabled={busy} onClick={() => void submitDevice()}>
            {busy ? "등록 중…" : "등록"}
          </button>
          <button type="button" className="btn-gray" disabled={busy} onClick={() => setForm({ ...emptyDevice })}>
            취소
          </button>
        </div>
      </section>
    </div>
  );
}
