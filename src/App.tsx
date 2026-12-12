import React, { useEffect } from 'react';
import { useRoute } from './lib/router';
import { Shell } from './components/Shell';
import { DashboardPage } from './pages/Dashboard';
import { PatientsPage, PatientPage } from './pages/Patients';
import { AppointmentsPage } from './pages/Appointments';
import { DoctorsPage } from './pages/Doctors';
import { VisitsPage, VisitNewPage, VisitDetailPage } from './pages/Visits';
import { InvoicesPage, InvoiceDetailPage, CashPage } from './pages/Invoices';
import { ReportsPage } from './pages/Reports';
import { SettingsPage } from './pages/Settings';
import { EmptyState } from './components/ui';
import { api } from './lib/api';
import { buildInvoiceHtml, buildPrescriptionHtml } from './lib/print';

export default function App() {
  const route = useRoute();
  const [first, second] = route.segments;

  useEffect(() => {
    const page = document.getElementById('page-scroll');
    if (page) page.scrollTop = 0;
  }, [route.path]);

  // Automation hook used by scripts/capture.js to export the print documents
  // (prescription / invoice PDFs) during the screenshot run.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('automation')) return;
    (window as any).__nabdPrint = {
      prescription: async (id: number) => {
        const [visit, settings] = await Promise.all([api.visits.get(id), api.settings.get()]);
        return buildPrescriptionHtml(visit, settings, document.documentElement.lang as any);
      },
      invoice: async (id: number) => {
        const [invoice, settings] = await Promise.all([api.invoices.get(id), api.settings.get()]);
        return buildInvoiceHtml(invoice, settings, document.documentElement.lang as any);
      },
    };
  }, []);

  let content: React.ReactNode;
  if (!first) content = <DashboardPage />;
  else if (first === 'patients') content = second ? <PatientPage id={Number(second)} /> : <PatientsPage />;
  else if (first === 'appointments') content = <AppointmentsPage />;
  else if (first === 'doctors') content = <DoctorsPage />;
  else if (first === 'visits') content = second === 'new' ? <VisitNewPage /> : second ? <VisitDetailPage id={Number(second)} /> : <VisitsPage />;
  else if (first === 'invoices') content = second === 'cash' ? <CashPage /> : second ? <InvoiceDetailPage id={Number(second)} /> : <InvoicesPage />;
  else if (first === 'reports') content = <ReportsPage />;
  else if (first === 'settings') content = <SettingsPage />;
  else content = <EmptyState title="404" hint={route.path} />;

  return <Shell>{content}</Shell>;
}
