"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAccess } from "./access-provider";
import { BarChart3, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, ClipboardPlus, Gauge, HelpCircle, PackageCheck, Scale, ShieldCheck } from "lucide-react";

export default function AppSidebar() {
  const pathname = usePathname();
  const { canEnterData } = useAccess();
  const [collapsed, setCollapsed] = useState(false);
  const isDataEntryPath = pathname === "/entry" || pathname === "/catching" || pathname === "/verify-catching";
  const isReportsPath = pathname === "/reports" || pathname.startsWith("/reports/");
  const [openGroups, setOpenGroups] = useState({ dataEntry: isDataEntryPath, reports: isReportsPath });

  useEffect(() => {
    setOpenGroups({ dataEntry: isDataEntryPath, reports: isReportsPath });
  }, [isDataEntryPath, isReportsPath]);

  return (
    <aside className={`sidebar${collapsed ? " sidebar-collapsed" : ""}`}>
      <div className="brand-lockup">
        <div className="brand-mark"><Image src="/logo.png" alt="IMO" width={713} height={482} priority unoptimized /></div>
        <div className="brand-copy"><div className="brand-name">EXTENSION DEPARTMENT</div><div className="brand-caption">OPERATIONS PORTAL</div></div>
        <button className="sidebar-toggle" type="button" onClick={() => setCollapsed((value) => !value)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <ChevronRight className="icon" aria-hidden /> : <ChevronLeft className="icon" aria-hidden />}
        </button>
      </div>

      <div className="nav-label">WORKSPACE</div>
      <nav className="main-nav" aria-label="Main navigation">
        {canEnterData && <section className="nav-group">
          <button className={`nav-item nav-group-toggle${isDataEntryPath ? " active" : ""}`} type="button" aria-expanded={openGroups.dataEntry} onClick={() => setOpenGroups((current) => ({ ...current, dataEntry: !current.dataEntry }))} title={collapsed ? "Data Entry" : undefined}>
            <span className="nav-icon"><ClipboardPlus className="icon" aria-hidden /></span><span className="nav-copy">Data Entry</span><ChevronDown className={`nav-group-chevron${openGroups.dataEntry ? " expanded" : ""}`} aria-hidden />
          </button>
          <div className="nav-submenu" hidden={!openGroups.dataEntry}>
            <Link className={`nav-item nav-subitem${pathname === "/entry" ? " active" : ""}`} href="/entry" aria-current={pathname === "/entry" ? "page" : undefined} title={collapsed ? "Batch Input" : undefined}>
              <span className="nav-icon"><ClipboardPlus className="icon" aria-hidden /></span><span className="nav-copy">Batch Input</span>{pathname === "/entry" && <span className="nav-indicator" />}
            </Link>
            <Link className={`nav-item nav-subitem${pathname === "/catching" ? " active" : ""}`} href="/catching" aria-current={pathname === "/catching" ? "page" : undefined} title={collapsed ? "Batch Finalizing Data" : undefined}>
              <span className="nav-icon"><PackageCheck className="icon" aria-hidden /></span><span className="nav-copy">Batch Finalizing Data</span>{pathname === "/catching" && <span className="nav-indicator" />}
            </Link>
            <Link className={`nav-item nav-subitem${pathname === "/verify-catching" ? " active" : ""}`} href="/verify-catching" aria-current={pathname === "/verify-catching" ? "page" : undefined} title={collapsed ? "Verify Catching Data" : undefined}>
              <span className="nav-icon"><ShieldCheck className="icon" aria-hidden /></span><span className="nav-copy">Verify Catching Data</span>{pathname === "/verify-catching" && <span className="nav-indicator" />}
            </Link>
          </div>
        </section>}
        <section className="nav-group">
          <button className={`nav-item nav-group-toggle${isReportsPath ? " active" : ""}`} type="button" aria-expanded={openGroups.reports} onClick={() => setOpenGroups((current) => ({ ...current, reports: !current.reports }))} title={collapsed ? "Reports" : undefined}>
            <span className="nav-icon"><BarChart3 className="icon" aria-hidden /></span><span className="nav-copy">Reports</span><ChevronDown className={`nav-group-chevron${openGroups.reports ? " expanded" : ""}`} aria-hidden />
          </button>
          <div className="nav-submenu" hidden={!openGroups.reports}>
            <Link className={`nav-item nav-subitem${pathname === "/reports/input" ? " active" : ""}`} href="/reports/input" aria-current={pathname === "/reports/input" ? "page" : undefined} title={collapsed ? "Batch Input Report" : undefined}>
              <span className="nav-icon"><ClipboardList className="icon" aria-hidden /></span><span className="nav-copy">Batch Input Report</span>{pathname === "/reports/input" && <span className="nav-indicator" />}
            </Link>
            <Link className={`nav-item nav-subitem${pathname === "/reports" ? " active" : ""}`} href="/reports" aria-current={pathname === "/reports" ? "page" : undefined} title={collapsed ? "Batch & Catching Report" : undefined}>
              <span className="nav-icon"><BarChart3 className="icon" aria-hidden /></span><span className="nav-copy">Batch &amp; Catching Report</span>{pathname === "/reports" && <span className="nav-indicator" />}
            </Link>
            <Link className={`nav-item nav-subitem${pathname === "/reports/breakdown" ? " active" : ""}`} href="/reports/breakdown" aria-current={pathname === "/reports/breakdown" ? "page" : undefined} title={collapsed ? "Input vs Catching Breakdown" : undefined}>
              <span className="nav-icon"><Scale className="icon" aria-hidden /></span><span className="nav-copy">Input vs Catching Breakdown</span>{pathname === "/reports/breakdown" && <span className="nav-indicator" />}
            </Link>
          </div>
        </section>
        <Link className={`nav-item${pathname === "/kpi" ? " active" : ""}`} href="/kpi" aria-current={pathname === "/kpi" ? "page" : undefined} title={collapsed ? "KPI" : undefined}>
          <span className="nav-icon"><Gauge className="icon" aria-hidden /></span><span className="nav-copy">KPI</span>{pathname === "/kpi" && <span className="nav-indicator" />}
        </Link>
      </nav>

      <div className="sidebar-bottom">
        <div className="help-icon"><HelpCircle className="icon" aria-hidden /></div>
        <div className="help-copy"><strong>Need help?</strong><span>Contact your administrator</span></div>
      </div>
    </aside>
  );
}
