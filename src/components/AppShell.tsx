import { NavLink } from "react-router-dom";

const NAV: Array<{ href?: string; label?: string; group?: string }> = [
  { href: "/", label: "콘솔 홈" },
  { group: "키 / 단말" },
  { href: "/keys", label: "개발·상용 키" },
  { href: "/devices", label: "인사이드 디바이스" },
  { group: "서비스" },
  { href: "/services", label: "서비스 카탈로그" },
  { href: "/services/select", label: "서비스 선택·삭제" },
  { group: "내부관리" },
  { href: "/admin/acttype", label: "ActType" },
  { href: "/admin/default-services", label: "Default 서비스" },
  { href: "/admin/default-acttype", label: "Default ActType" },
  { group: "연동" },
  { href: "/settings", label: "인증·규격 설정" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-kt">kt</div>
          <div className="brand-sub">API Link · GiGA Genie Inside</div>
        </div>
        <nav className="nav">
          {NAV.map((item, index) =>
            item.group ? (
              <div className="group" key={`${item.group}-${index}`}>
                {item.group}
              </div>
            ) : (
              <NavLink
                key={item.href}
                to={item.href!}
                end={item.href === "/"}
                className={({ isActive }) => (isActive ? "active" : "")}
              >
                {item.label}
              </NavLink>
            ),
          )}
        </nav>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}
