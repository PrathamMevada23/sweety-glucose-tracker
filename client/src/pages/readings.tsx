import type { Reading } from '@sweety/shared';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { ErrorState, Skeleton } from '@/components/feedback';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DeleteDialog } from '@/features/readings/delete-dialog';
import { ReadingsTable } from '@/features/readings/readings-table';
import {
  Notice,
  useReadingEditor,
} from '@/features/readings/use-reading-actions';
import { useSession } from '@/layouts/app-layout';
import { messageFor } from '@/lib/api';
import type { Filters } from '@/lib/api';
import { readingsQuery } from '@/lib/queries';

export default function ReadingsPage() {
  const { today } = useSession();
  const { open, editor, notice, setNotice } = useReadingEditor(today);
  const [draft, setDraft] = useState<Filters>({});
  const [filters, setFilters] = useState<Filters>({});
  const [page, setPage] = useState(1);
  const [filterError, setFilterError] = useState('');
  const [deleting, setDeleting] = useState<Reading>();
  const deleteOpener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useQuery(readingsQuery({ ...filters, page }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 sm:items-center">
        <div>
          <h1 className="page-title" ref={heading} tabIndex={-1}>
            Readings history
          </h1>
          <p className="mt-2 text-muted-foreground">
            Find and manage your recorded readings.
          </p>
        </div>
        <Button onClick={() => open(today)}>
          <Plus /> Add reading
        </Button>
      </div>

      <form
        className="panel p-4 sm:p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (
            draft.startDate &&
            draft.endDate &&
            draft.startDate > draft.endDate
          ) {
            setFilterError('End date must be on or after start date.');
            return;
          }
          setPage(1);
          setFilters({
            startDate: draft.startDate || undefined,
            endDate: draft.endDate || undefined,
          });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[minmax(0,170px)_minmax(0,170px)_auto] sm:items-start">
          <Field id="from-date" label="From">
            <Input
              id="from-date"
              className="date-control"
              type="date"
              min="0001-01-01"
              max={today}
              value={draft.startDate ?? ''}
              onChange={(event) => {
                setDraft({ ...draft, startDate: event.target.value });
                setFilterError('');
              }}
            />
          </Field>
          <Field id="to-date" label="To" error={filterError}>
            <Input
              id="to-date"
              className="date-control"
              type="date"
              min="0001-01-01"
              max={today}
              value={draft.endDate ?? ''}
              aria-invalid={!!filterError}
              aria-describedby={filterError ? 'to-date-error' : undefined}
              onChange={(event) => {
                setDraft({ ...draft, endDate: event.target.value });
                setFilterError('');
              }}
            />
          </Field>
          <div className="flex flex-wrap gap-2 sm:pt-[27px]">
            <Button type="submit">Apply filters</Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setDraft({});
                setFilters({});
                setPage(1);
                setFilterError('');
              }}
            >
              Clear
            </Button>
          </div>
        </div>
      </form>

      <section className="panel overflow-hidden">
        <h2 className="panel-title p-4 sm:p-5">Glucose readings</h2>
        {list.isPending ? (
          <div
            role="status"
            aria-label="Loading readings"
            className="space-y-3 px-5 pb-5"
          >
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-11" />
            ))}
          </div>
        ) : list.isError ? (
          <div className="px-4 pb-4">
            <ErrorState
              message={messageFor(list.error)}
              onRetry={() => void list.refetch()}
            />
          </div>
        ) : (
          <>
            <ReadingsTable
              rows={list.data.readings}
              onEdit={(reading) => open(reading.date, reading.slot, reading)}
              onDelete={(reading, opener) => {
                deleteOpener.current = opener;
                setDeleting(reading);
              }}
            />
            {(list.data.totalPages > 1 || page > 1) && (
              <nav
                aria-label="Readings pagination"
                className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3 sm:px-5"
              >
                <p className="text-sm text-muted-foreground">
                  Page {page} of {list.data.totalPages || 1} ·{' '}
                  {list.data.totalCount} readings
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1}
                    onClick={() =>
                      setPage(Math.min(page - 1, list.data.totalPages || 1))
                    }
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= list.data.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </nav>
            )}
          </>
        )}
      </section>

      {editor}
      {deleting && (
        <DeleteDialog
          reading={deleting}
          opener={deleteOpener}
          fallback={heading}
          close={() => setDeleting(undefined)}
          deleted={() => {
            setDeleting(undefined);
            if (page > 1 && (list.data?.readings.length ?? 0) <= 1)
              setPage(page - 1);
            setNotice('Reading deleted.');
          }}
        />
      )}
      <Notice message={notice} dismiss={() => setNotice('')} />
    </div>
  );
}
