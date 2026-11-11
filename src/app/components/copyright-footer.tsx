import { REPORT_BRANDING } from "@/lib/report-export";

/** Small copyright line shown at the bottom of the report pages. */
export default function CopyrightFooter() {
  return <footer className="page-copyright">{REPORT_BRANDING.copyright}</footer>;
}
