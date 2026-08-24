import { Link } from "react-router-dom";
import { useSnapshot } from "@/lib/client";

export default function HomePage() {
  const data = useSnapshot();

  return (
    <div>
      <h1 className="page-title">기가지니 인사이드 개발자 콘솔</h1>
      <p className="page-desc">
        KT Filtering Server(/developers/v1.0)에 단말·클라이언트를 등록해
        개발·상용 키를 발급하고, 같은 서버에서 키 조회 인증까지 수행합니다.
        자격 증명은 이 브라우저의 로컬 저장소에도 보관됩니다.
      </p>
      <div className="grid-stats">
        <div className="card">
          <div className="stat-label">개발용 키</div>
          <div className="stat-value">{data.devKeyCount}</div>
        </div>
        <div className="card">
          <div className="stat-label">상용 키</div>
          <div className="stat-value">{data.prodKeyCount}</div>
        </div>
        <div className="card">
          <div className="stat-label">등록 디바이스</div>
          <div className="stat-value">{data.deviceCount}</div>
        </div>
        <div className="card">
          <div className="stat-label">선택된 서비스</div>
          <div className="stat-value">{data.mappingCount}</div>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 24 }}>
        <Link className="btn" to="/keys?env=DEV">
          개발용 키 생성
        </Link>
        <Link className="btn secondary" to="/keys?env=PROD">
          상용 키 생성
        </Link>
        <Link className="btn secondary" to="/services/select">
          서비스 선택·삭제
        </Link>
      </div>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>최근 연동 호출</h2>
        {data.logs.length === 0 ? (
          <p className="empty">아직 API 호출이 없습니다. 키를 발급하면 기록이 쌓입니다.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>시각</th>
                <th>Method</th>
                <th>Path</th>
                <th>rc</th>
                <th>메시지</th>
              </tr>
            </thead>
            <tbody>
              {data.logs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.at).toLocaleString()}</td>
                  <td>{log.method}</td>
                  <td className="mono">{log.path}</td>
                  <td>{log.rc}</td>
                  <td>{log.resMsg}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
