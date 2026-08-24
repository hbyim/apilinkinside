import { HashRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import ActTypePage from "./pages/ActType";
import DefaultActTypePage from "./pages/DefaultActType";
import DefaultServicesPage from "./pages/DefaultServices";
import DevicesPage from "./pages/Devices";
import HomePage from "./pages/Home";
import KeysPage from "./pages/Keys";
import SelectServicesPage from "./pages/Select";
import ServicesPage from "./pages/Services";
import SettingsPage from "./pages/Settings";

export default function App() {
  return (
    <HashRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/keys" element={<KeysPage />} />
          <Route path="/devices" element={<DevicesPage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/services/select" element={<SelectServicesPage />} />
          <Route path="/admin/acttype" element={<ActTypePage />} />
          <Route path="/admin/default-services" element={<DefaultServicesPage />} />
          <Route path="/admin/default-acttype" element={<DefaultActTypePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </AppShell>
    </HashRouter>
  );
}
