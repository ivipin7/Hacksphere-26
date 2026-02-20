import { Outlet } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { TopNavbar } from "./TopNavbar";
import { ParticleBackground } from "./ParticleBackground";

export function DashboardLayout() {
  return (
    <div className="min-h-screen flex gradient-dark relative">
      <ParticleBackground />
      <AppSidebar />
      <div className="flex-1 ml-[260px] flex flex-col relative z-10">
        <TopNavbar />
        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
