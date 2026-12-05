import { reportKinds, slotLabels, slots } from '@sweety/shared';
import type { Reading, Report, ReportKind, Slot } from '@sweety/shared';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Clock3,
  Droplet,
  Moon,
  Plus,
  Sunrise,
  SunMedium,
  Utensils,
} from 'lucide-react';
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
const slotIcons = {
  MORNING_FASTING: Sunrise,
  AFTER_BREAKFAST: SunMedium,
  AFTER_LUNCH: Utensils,
  AFTER_DINNER: Moon,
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
    {
      name: 'Highest',
      value: report.highest,
      Icon: ArrowUpRight,
      color: 'bg-accent text-primary',
      glucose: true,
    },
    {
      name: 'Lowest',
      value: report.lowest,
      Icon: ArrowDownRight,
      color: 'bg-[#e9f0fb] text-[#35578a]',
      glucose: true,
    },
    {
      name: 'Average',
      value: report.average?.toFixed(1),
      Icon: Droplet,
      color: 'bg-[#efebf8] text-[#66528d]',
      glucose: true,
    },
    {
      name: 'Readings',
      value: report.count,
      Icon: ChartNoAxesCombined,
      color: 'bg-[#f6efde] text-[#775821]',
      glucose: false,
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
      {metrics.map(({ name, value, Icon, color, glucose }) => (
        <div key={name} className="panel p-3.5 sm:p-5">
          <div
            className={`mb-3 grid size-9 place-items-center rounded-lg ${color}`}
          >
            <Icon aria-hidden="true" className="size-[19px]" />
          </div>
          <dt className="text-sm font-semibold text-muted-foreground">
            {name}
          </dt>
          <dd className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <span
              className="text-[27px] leading-none font-bold tracking-tight tabular-nums sm:text-[32px]"
              aria-label={value == null ? 'No readings' : undefined}
            >
              {value ?? '—'}
            </span>
            {glucose && value != null && (
              <span className="text-xs font-semibold text-muted-foreground">
                mg/dL
              </span>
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
    <section className="panel">
      <div className="px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
        <h2 className="panel-title">Daily readings</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          <time dateTime={date}>{displayDate(date)}</time> · {report.count} of 4
          readings recorded
        </p>
        <div className="mt-3 grid grid-cols-4 gap-1" aria-hidden="true">
          {slots.map((slot) => (
            <span
              key={slot}
              className={`h-1 rounded-full ${report.readings?.some((row) => row.slot === slot) ? 'bg-primary' : 'bg-muted'}`}
            />
          ))}
        </div>
      </div>
      <ul className="divide-y divide-border px-4 pb-2 sm:px-5">
        {slots.map((slot) => {
          const reading = report.readings?.find((row) => row.slot === slot);
          const Icon = slotIcons[slot];
          return (
            <li
              key={slot}
              className="flex min-h-[63px] items-center gap-2.5 py-2 sm:gap-3"
            >
              <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                <Icon aria-hidden="true" className="size-[17px]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{slotLabels[slot]}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {reading ? (
                    <>
                      <strong className="font-bold text-foreground">
                        {reading.value}
                      </strong>{' '}
                      mg/dL
                    </>
                  ) : (
                    'Not recorded'
                  )}
                </p>
              </div>
              {action && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-primary"
                  onClick={() => action(slot, reading)}
                  aria-label={`${reading ? 'Edit' : 'Add'} ${slotLabels[slot]} reading`}
                >
                  {!reading && <Plus />}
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
        className="grid grid-cols-2 gap-4 xl:grid-cols-4"
      >
        {slots.map((slot) => (
          <Skeleton key={slot} className="h-[132px]" />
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="panel-title">{reportNames[kind]} report</h2>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock3 className="size-4" aria-hidden="true" />
          {displayRange(report.startDate, report.endDate)}
        </p>
      </div>
      <Metrics report={report} />
      {!report.count && (
        <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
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
      <TabsList aria-label="Report period" className="w-full sm:w-auto">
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
