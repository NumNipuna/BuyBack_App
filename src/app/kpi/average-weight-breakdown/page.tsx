import { Suspense } from "react";
import AppSidebar from "../../components/app-sidebar";
import BreakdownLoader from "../components/breakdown-loader";
import AverageWeightBreakdownClient from "./average-weight-breakdown-client";

type PageProps = {
  searchParams: Promise<{ month?: string | string[] }>;
};

async function AverageWeightBreakdownContent({ searchParams }: PageProps) {
  const params = await searchParams;
  const monthValue = params.month;
  const month = Array.isArray(monthValue) ? monthValue[0] ?? "" : monthValue ?? "";
  return <AverageWeightBreakdownClient month={month} />;
}

function AverageWeightBreakdownFallback() {
  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <div className="page-content average-weight-breakdown-page">
          <BreakdownLoader label="Average Weight breakdown" />
        </div>
      </main>
    </div>
  );
}

export default function AverageWeightBreakdownPage({ searchParams }: PageProps) {
  return <Suspense fallback={<AverageWeightBreakdownFallback />}><AverageWeightBreakdownContent searchParams={searchParams} /></Suspense>;
}
