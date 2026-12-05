import type { ReportKind } from '@sweety/shared';
import { useState } from 'react';
import {
  ReportSection,
  ReportTabs,
  SelectedDate,
} from '@/features/reports/components';
import { useSession } from '@/layouts/app-layout';

export default function ReportsPage() {
  const { today, selectedDate, selectDate } = useSession();
  const [kind, setKind] = useState<ReportKind>('daily');
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Reports</h1>
        </div>
        <SelectedDate date={selectedDate} today={today} change={selectDate} />
      </div>
      <ReportTabs kind={kind} setKind={setKind}>
        <ReportSection kind={kind} date={selectedDate} />
      </ReportTabs>
    </div>
  );
}
