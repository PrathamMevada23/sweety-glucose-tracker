import type { ReportKind } from '@sweety/shared';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, Skeleton } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { ReadingsTable } from '@/features/readings/readings-table';
import {
  Notice,
  useReadingEditor,
} from '@/features/readings/use-reading-actions';
import {
  DailySlots,
  ReportSection,
  ReportTabs,
  SelectedDate,
} from '@/features/reports/components';
import { useSession } from '@/layouts/app-layout';
import { messageFor } from '@/lib/api';
import { readingsQuery, reportQuery } from '@/lib/queries';

const MonthlyChart = lazy(() => import('@/features/reports/monthly-chart'));

export default function DashboardPage() {
  const { user, today, selectedDate, selectDate } = useSession();
  const [kind, setKind] = useState<ReportKind>('daily');
  const { open, editor, notice, setNotice } = useReadingEditor(today);
  const daily = useQuery(reportQuery('daily', selectedDate));
  const recent = useQuery(readingsQuery({ limit: 5 }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">Welcome, {user.name.split(/\s+/)[0]}</h1>
          <p className="mt-2 text-muted-foreground">
            Track your blood glucose readings over time.
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-2.5 sm:flex">
          <SelectedDate date={selectedDate} today={today} change={selectDate} />
          <Button onClick={() => open(today)}>
            <Plus /> Add reading
          </Button>
        </div>
      </div>

      <ReportTabs kind={kind} setKind={setKind}>
        <ReportSection kind={kind} date={selectedDate} showSlots={false} />
      </ReportTabs>

      <div className="grid gap-4 2xl:grid-cols-[minmax(300px,0.82fr)_minmax(0,1.18fr)] min-[1150px]:grid-cols-[minmax(290px,0.9fr)_minmax(0,1.1fr)]">
        {daily.isPending ? (
          <div
            role="status"
            aria-label="Loading daily slots"
            className="panel p-4"
          >
            <Skeleton className="h-[338px]" />
          </div>
        ) : daily.isError ? (
          <ErrorState
            message={messageFor(daily.error)}
            onRetry={() => void daily.refetch()}
          />
        ) : (
          <DailySlots
            date={selectedDate}
            report={daily.data}
            action={(slot, reading) => open(selectedDate, slot, reading)}
          />
        )}
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
            <h2 className="panel-title">Recent readings</h2>
            <Button asChild variant="ghost" size="sm" className="text-primary">
              <Link to="/readings">View history</Link>
            </Button>
          </div>
          {recent.isPending ? (
            <div
              role="status"
              aria-label="Loading recent readings"
              className="space-y-3 px-5 pb-5"
            >
              {[0, 1, 2, 3].map((key) => (
                <Skeleton key={key} className="h-10" />
              ))}
            </div>
          ) : recent.isError ? (
            <div className="px-4 pb-4">
              <ErrorState
                message={messageFor(recent.error)}
                onRetry={() => void recent.refetch()}
              />
            </div>
          ) : (
            <ReadingsTable rows={recent.data.readings} />
          )}
        </section>
      </div>
      <Suspense
        fallback={
          <div role="status" aria-label="Loading monthly trend">
            <Skeleton className="h-52" />
          </div>
        }
      >
        <MonthlyChart selectedDate={selectedDate} today={today} />
      </Suspense>
      {editor}
      <Notice message={notice} dismiss={() => setNotice('')} />
    </div>
  );
}
