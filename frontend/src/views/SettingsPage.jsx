
import React from "react";
import Page from "../components/Page";
import SettingsNavbar from "../components/SettingsNavbar";
import { Outlet } from "react-router-dom";

export default function SettingsPage() {
  return (
    <Page className="flex h-[calc(100dvh-20px)] min-h-0 flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[1800px] px-3 pb-8 pt-4 sm:px-5 sm:pt-5 lg:px-7 lg:pt-7 xl:px-9">
          <SettingsNavbar />

          <main className="min-w-0 pt-5 sm:pt-7 lg:pt-8">
            <Outlet />
          </main>
        </div>
      </div>
    </Page>
  );
}
