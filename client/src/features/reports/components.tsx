import { reportKinds, slotLabels, slots } from '@sweety/shared';
import type { Reading, Report, ReportKind, Slot } from '@sweety/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorState, Skeleton } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { messageFor } from '@/lib/api';
import { reportQuery } from '@/lib/queries';
import { displayDate, displayRange } from '@/lib/utils';

const reportNames: Record<ReportKind, string> = {
  daily: 'Daily',
  'month-to-date': 'Month-to-date',
  monthly: 'Monthly',
};
export function SelectedDate({
  date,
  today,
  change,
}: {
  date: string;
  today: string;
  change: (date: string) => void;
}) {
  const [draft, setDraft] = useState(date);
  const invalid = Boolean(draft && draft > today);
  return (
    <div>
      <label htmlFor="selected-date" className="sr-only">
        Selected date
      </label>
      <Input
        id="selected-date"
        title="Selected date"
        className="date-control h-10 max-w-full sm:w-40"
        type="date"
        value={draft}
        max={today}
        min="0001-01-01"
        aria-invalid={invalid}
        aria-describedby={invalid ? 'selected-date-error' : undefined}
        onBlur={() => setDraft(date)}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (event.target.validity.valid && next) change(next);
        }}
      />
      {invalid && (
        <span
          id="selected-date-error"
          role="alert"
          className="mt-1 block text-xs text-destructive"
        >
          Date cannot be in the future.
        </span>
      )}
    </div>
  );
}

export function Metrics({ report }: { report: Report }) {
  const metrics = [
    { name: 'Highest', value: report.highest, unit: 'mg/dL' },
    { name: 'Lowest', value: report.lowest, unit: 'mg/dL' },
    { name: 'Average', value: report.average?.toFixed(1), unit: 'mg/dL' },
    { name: 'Readings', value: report.count },
  ];

  return (
    <dl className="panel grid grid-cols-2 gap-px overflow-hidden bg-border sm:grid-cols-4">
      {metrics.map(({ name, value, unit }) => (
        <div key={name} className="min-w-0 bg-card px-4 py-4 sm:px-5">
          <dt className="text-sm font-medium text-muted-foreground">{name}</dt>
          <dd className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <span
              className="text-[25px] leading-none font-semibold tracking-tight tabular-nums sm:text-[29px]"
              aria-label={value == null ? 'No readings' : undefined}
            >
              {value ?? '—'}
            </span>
            {unit && value != null && (
              <span className="text-xs text-muted-foreground">{unit}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function DailySlots({
  date,
  report,
  action,
}: {
  date: string;
  report: Report;
  action?: (slot: Slot, reading?: Reading) => void;
}) {
  return (
    <section className="panel flex h-full flex-col">
      <div className="border-b border-border px-4 py-4 sm:px-5">
        <h2 className="panel-title">Daily readings</h2>
        <p className="mt-1.5 text-xs text-muted-foreground">
          <time dateTime={date}>{displayDate(date)}</time> · {report.count} of 4
          readings recorded
        </p>
      </div>
      <ul className="flex flex-1 flex-col divide-y divide-border px-4 sm:px-5">
        {slots.map((slot) => {
          const reading = report.readings?.find((row) => row.slot === slot);
          return (
            <li
              key={slot}
              className="flex min-h-[51px] flex-1 items-center gap-2 py-1.5"
            >
              <p className="min-w-0 flex-1 text-sm font-medium">
                {slotLabels[slot]}
              </p>
              <p className="shrink-0 text-right text-xs text-muted-foreground">
                {reading ? (
                  <>
                    <strong className="text-sm font-semibold text-foreground tabular-nums">
                      {reading.value}
                    </strong>{' '}
                    mg/dL
                  </>
                ) : (
                  'Not recorded'
                )}
              </p>
              {action && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2 text-primary"
                  onClick={() => action(slot, reading)}
                  aria-label={`${reading ? 'Edit' : 'Add'} ${slotLabels[slot]} reading`}
                >
                  {reading ? 'Edit' : 'Add'}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ReportSection({
  kind,
  date,
  showSlots = true,
}: {
  kind: ReportKind;
  date: string;
  showSlots?: boolean;
}) {
  const query = useQuery(reportQuery(kind, date));
  if (query.isPending)
    return (
      <div
        role="status"
        aria-label="Loading report"
        className="panel grid grid-cols-2 gap-px overflow-hidden bg-border sm:grid-cols-4"
      >
        {slots.map((slot) => (
          <div key={slot} className="bg-card px-4 py-4 sm:px-5">
            <Skeleton className="mb-2 h-4 w-14" />
            <Skeleton className="h-7 w-20" />
          </div>
        ))}
      </div>
    );
  if (query.isError)
    return (
      <ErrorState
        message={messageFor(query.error)}
        onRetry={() => void query.refetch()}
      />
    );
  const report = query.data;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="panel-title">{reportNames[kind]} report</h2>
        <p className="text-sm text-muted-foreground">
          {displayRange(report.startDate, report.endDate)}
        </p>
      </div>
      <Metrics report={report} />
      {!report.count && (
        <p className="text-sm text-muted-foreground">
          There are no readings for this period.
        </p>
      )}
      {kind === 'daily' && showSlots && (
        <DailySlots date={date} report={report} />
      )}
    </div>
  );
}

export function ReportTabs({
  kind,
  setKind,
  className,
  children,
}: {
  kind: ReportKind;
  setKind: (kind: ReportKind) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tabs
      value={kind}
      onValueChange={(value) => {
        const next = reportKinds.find((reportKind) => reportKind === value);
        if (next) setKind(next);
      }}
      className={className}
    >
      <TabsList aria-label="Report period" className="w-full">
        {reportKinds.map((key) => (
          <TabsTrigger key={key} value={key}>
            {reportNames[key]}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent
        value={kind}
        className="mt-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {children}
      </TabsContent>
    </Tabs>
  );
}
