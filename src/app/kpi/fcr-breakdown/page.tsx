import { Suspense } from "react";
import AppSidebar from "../../components/app-sidebar";
import BreakdownLoader from "../components/breakdown-loader";
import FcrBreakdownClient from "./fcr-breakdown-client";

type PageProps = {
  searchParams: Promise<{ month?: string | string[] }>;
};

async function FcrBreakdownContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const monthValue = params.month;
  const month = Array.isArray(monthValue) ? monthValue[0] ?? "" : monthValue ?? "";
  return <FcrBreakdownClient month={month} />;
}

function FcrBreakdownFallback() {
  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <div className="page-content fcr-breakdown-page">
          <BreakdownLoader label="FCR breakdown" />
        </div>
      </main>
    </div>
  );
}

export default function FcrBreakdownPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<FcrBreakdownFallback />}>
      <FcrBreakdownContent searchParams={searchParams} />
    </Suspense>
  );
}
