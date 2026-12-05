import { slotLabels } from '@sweety/shared';
import type { Reading } from '@sweety/shared';
import { ClipboardList, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { displayDate } from '@/lib/utils';

export function ReadingsTable({
  rows,
  onEdit,
  onDelete,
}: {
  rows: Reading[];
  onEdit?: (reading: Reading) => void;
  onDelete?: (reading: Reading, opener: HTMLButtonElement) => void;
}) {
  if (!rows.length)
    return (
      <div className="grid min-h-36 place-content-center justify-items-center gap-2 px-5 py-6 text-center">
        <ClipboardList
          className="mb-1 size-6 text-primary"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold">No readings found</p>
        <p className="text-sm text-muted-foreground">
          Readings will appear here when recorded for this period.
        </p>
      </div>
    );
  const actions = onEdit || onDelete;
  return (
    <table className="w-full table-fixed border-collapse text-left text-sm">
      <caption className="sr-only">
        Blood glucose readings in milligrams per deciliter
      </caption>
      <thead className="bg-muted/65 text-muted-foreground">
        <tr>
          <th
            scope="col"
            className="w-[29%] px-2.5 py-2.5 font-semibold sm:px-5"
          >
            Date
          </th>
          <th scope="col" className="px-2.5 py-2.5 font-semibold sm:px-3">
            Time slot
          </th>
          <th
            scope="col"
            className="w-[23%] px-2.5 py-2.5 text-right font-semibold sm:px-5"
          >
            mg/dL
          </th>
          {actions && (
            <th
              scope="col"
              className="w-[74px] px-1 py-2.5 text-right font-semibold sm:w-[110px] sm:px-5"
            >
              <span className="sr-only sm:not-sr-only">Actions</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((reading) => (
          <tr key={reading.id}>
            <td className="px-2.5 py-3 font-medium break-words sm:px-5">
              <time dateTime={reading.date}>{displayDate(reading.date)}</time>
            </td>
            <td className="px-2.5 py-3 text-muted-foreground sm:px-3">
              {slotLabels[reading.slot]}
            </td>
            <td className="px-2.5 py-3 text-right font-bold tabular-nums sm:px-5">
              {reading.value}
            </td>
            {actions && (
              <td className="pr-1 sm:pr-3">
                <div className="flex justify-end gap-0 sm:gap-1">
                  {onEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onEdit(reading)}
                      aria-label={`Edit ${slotLabels[reading.slot]} reading on ${displayDate(reading.date)}`}
                    >
                      <Pencil />
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="text-destructive"
                      onClick={(event) =>
                        onDelete(reading, event.currentTarget)
                      }
                      aria-label={`Delete ${slotLabels[reading.slot]} reading on ${displayDate(reading.date)}`}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
