import { Suspense } from "react";
import AppSidebar from "../../components/app-sidebar";
import BreakdownLoader from "../components/breakdown-loader";
import PefBreakdownClient from "./pef-breakdown-client";

type PageProps = { searchParams: Promise<{ month?: string | string[] }> };

async function PefBreakdownContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const monthValue = params.month;
  const month = Array.isArray(monthValue) ? monthValue[0] ?? "" : monthValue ?? "";
  return <PefBreakdownClient month={month} />;
}

function PefBreakdownFallback() {
  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <div className="page-content fcr-breakdown-page">
          <BreakdownLoader label="EPEF breakdown" />
        </div>
      </main>
    </div>
  );
}

export default function PefBreakdownPage({ searchParams }: PageProps) {
  return <Suspense fallback={<PefBreakdownFallback />}><PefBreakdownContent searchParams={searchParams} /></Suspense>;
}
