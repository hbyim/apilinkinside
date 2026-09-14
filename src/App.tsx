import { useEffect, useState } from "react";
import DeviceRegPage from "./pages/DeviceReg";
import MyDevicePage from "./pages/MyDevice";

type Route = "deviceReg" | "myDevice";

const ROUTES: Record<Route, string> = {
  deviceReg: "#/console/gigagenie/device/deviceReg",
  myDevice: "#/console/gigagenie/device/myDevice",
};

function parseRoute(): Route {
  const hash = location.hash.replace(/^#/, "");
  if (hash.includes("myDevice")) return "myDevice";
  return "deviceReg";
}

export default function App() {
  const [route, setRoute] = useState<Route>(parseRoute);
  const [revision, setRevision] = useState(0);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!location.hash) location.hash = ROUTES.deviceReg;
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  function go(next: Route) {
    location.hash = ROUTES[next];
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="logo">
          <span className="kt">kt</span>
          <strong>API Link</strong>
        </div>
        <nav className="top-nav">
          <span>Console</span>
          <span>GiGA Genie</span>
        </nav>
      </header>

      <div className="body">
        <aside className="side">
          <p className="side-title">GiGA Genie</p>
          <button type="button" className={route === "deviceReg" ? "on" : ""} onClick={() => go("deviceReg")}>
            인사이드 디바이스 등록
          </button>
          <button type="button" className={route === "myDevice" ? "on" : ""} onClick={() => go("myDevice")}>
            My Device
          </button>
        </aside>

        <main className="main">
          <p className="crumb">
            Console <span>&gt;</span> GiGA Genie <span>&gt;</span>{" "}
            {route === "myDevice" ? "My Device" : "인사이드 디바이스 등록"}
          </p>
          {route === "deviceReg" ? (
            <DeviceRegPage
              onToast={setToast}
              onRegistered={() => {
                setRevision((n) => n + 1);
                go("myDevice");
              }}
            />
          ) : (
            <MyDevicePage revision={revision} onToast={setToast} />
          )}
        </main>
      </div>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
