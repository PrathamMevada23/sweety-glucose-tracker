import {
  calendarDate,
  calendarParts,
  daysInMonth,
  slotLabels,
  slots,
} from '@sweety/shared';
import { useQuery } from '@tanstack/react-query';
import { ChartNoAxesCombined } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorState, Skeleton } from '@/components/feedback';
import { api, messageFor } from '@/lib/api';
import { displayDate, displayRange } from '@/lib/utils';

export default function MonthlyChart({
  selectedDate,
  today,
}: {
  selectedDate: string;
  today: string;
}) {
  const [year, month] = calendarParts(selectedDate);
  const startDate = calendarDate(year, month, 1);
  const monthEnd = calendarDate(year, month, daysInMonth(year, month));
  const endDate = monthEnd < today ? monthEnd : today;
  const lastDay = calendarParts(endDate)[2];
  const chart = useQuery({
    queryKey: ['readings', 'monthly-chart', startDate, endDate],
    queryFn: async ({ signal }) => {
      // Each half-month contains at most 64 readings, so bounded queries need no page stitching.
      const firstEnd = lastDay <= 15 ? endDate : calendarDate(year, month, 15);
      const requests = [
        api.list({ startDate, endDate: firstEnd, limit: 100 }, signal),
      ];
      if (lastDay > 15) {
        requests.push(
          api.list(
            { startDate: calendarDate(year, month, 16), endDate, limit: 100 },
            signal,
          ),
        );
      }
      const pages = await Promise.all(requests);
      return pages.flatMap((page) => page.readings);
    },
  });

  const values = new Map(
    chart.data?.map((reading) => [
      `${reading.date}:${reading.slot}`,
      reading.value,
    ]),
  );
  const points = Array.from({ length: lastDay }, (_, dayIndex) => {
    const date = calendarDate(year, month, dayIndex + 1);
    return slots.map((slot, slotIndex) => ({
      index: dayIndex * slots.length + slotIndex,
      date,
      slot,
      value: values.get(`${date}:${slot}`) ?? null,
    }));
  }).flat();
  const tickDays = [
    ...new Set([1, ...[8, 15, 22].filter((day) => day < lastDay - 2), lastDay]),
  ];
  const ticks = tickDays.map((day) => (day - 1) * slots.length);

  return (
    <section className="panel p-4 sm:p-5" aria-labelledby="monthly-chart-title">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="monthly-chart-title" className="panel-title">
          Monthly glucose trend
        </h2>
        <p className="text-sm text-muted-foreground">
          {displayRange(startDate, endDate)}
        </p>
      </div>
      {chart.isPending ? (
        <div role="status" aria-label="Loading monthly trend">
          <Skeleton className="h-52" />
        </div>
      ) : chart.isError ? (
        <ErrorState
          message={messageFor(chart.error)}
          onRetry={() => void chart.refetch()}
        />
      ) : !chart.data.length ? (
        <div className="grid min-h-36 place-content-center justify-items-center gap-2 text-center">
          <ChartNoAxesCombined
            className="size-6 text-primary"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold">
            No readings for this month yet
          </p>
        </div>
      ) : (
        <>
          <p className="mb-2 text-xs font-semibold text-muted-foreground">
            Glucose (mg/dL)
          </p>
          <div
            className="h-[228px] min-w-0"
            aria-label="Monthly glucose trend in milligrams per deciliter"
          >
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <LineChart
                data={points}
                margin={{ top: 8, right: 15, bottom: 0, left: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--color-border)"
                  strokeDasharray="4 4"
                />
                <XAxis
                  type="number"
                  dataKey="index"
                  ticks={ticks}
                  domain={[0, points.length - 1]}
                  tickFormatter={(index) =>
                    points[index] ? displayDate(points[index].date, false) : ''
                  }
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
                  tickMargin={10}
                />
                <YAxis
                  width={36}
                  tickLine={false}
                  axisLine={false}
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11, fill: 'var(--color-muted-foreground)' }}
                />
                <Tooltip
                  cursor={{
                    stroke: 'var(--color-ring)',
                    strokeDasharray: '3 3',
                  }}
                  content={({ active, label }) => {
                    const point = points[Number(label)];
                    if (!active || !point || point.value === null) return null;
                    return (
                      <div className="panel px-3 py-2 text-sm shadow-lg">
                        <p className="font-bold">{displayDate(point.date)}</p>
                        <p className="text-muted-foreground">
                          {slotLabels[point.slot]} · {point.value} mg/dL
                        </p>
                      </div>
                    );
                  }}
                />
                <Line
                  type="linear"
                  dataKey="value"
                  stroke="var(--color-primary)"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: 'var(--color-primary)', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </section>
  );
}
