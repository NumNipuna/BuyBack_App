import { Suspense } from "react";
import AppSidebar from "../../components/app-sidebar";
import BreakdownLoader from "../components/breakdown-loader";
import MortalityBreakdownClient from "./mortality-breakdown-client";

type PageProps = { searchParams: Promise<{ month?: string | string[] }> };

async function MortalityBreakdownContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const monthValue = params.month;
  const month = Array.isArray(monthValue) ? monthValue[0] ?? "" : monthValue ?? "";
  return <MortalityBreakdownClient month={month} />;
}

function MortalityBreakdownFallback() {
  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <div className="page-content fcr-breakdown-page">
          <BreakdownLoader label="Mortality Rate breakdown" />
        </div>
      </main>
    </div>
  );
}

export default function MortalityBreakdownPage({ searchParams }: PageProps) {
  return <Suspense fallback={<MortalityBreakdownFallback />}><MortalityBreakdownContent searchParams={searchParams} /></Suspense>;
}
