// @vitest-environment jsdom
import {
  duplicateMessage,
  INVALID_VALUE_MESSAGE,
  REQUIRED_VALUE_MESSAGE,
  slots,
} from '@sweety/shared';
import type { Reading } from '@sweety/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReadingEditor } from '@/features/readings/reading-editor';
import { api, ApiError } from '@/lib/api';

const today = '2026-10-15';
const sample: Reading = {
  id: '33234521-8a9d-40aa-8e90-bddfe5d7c876',
  userId: '765133a2-8a4e-4ff2-8197-665abdc57b48',
  date: today,
  slot: 'MORNING_FASTING',
  value: 140,
  createdAt: '2026-10-15T01:00:00.000Z',
  updatedAt: '2026-10-15T01:00:00.000Z',
};

function show(reading?: Reading) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const onSaved = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <ReadingEditor
        selection={{ date: today, slot: slots[0], reading }}
        today={today}
        opener={{ current: null }}
        close={vi.fn()}
        onSaved={onSaved}
      />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), onSaved };
}

beforeEach(() => {
  vi.spyOn(api, 'list').mockResolvedValue({
    readings: [],
    totalCount: 0,
    totalPages: 0,
    page: 1,
    pageSize: 20,
  });
  vi.spyOn(api, 'save').mockResolvedValue(sample);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const valueInput = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Glucose value' });
const saveButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Save reading' });
const ready = () => waitFor(() => expect(saveButton().disabled).toBe(false));

describe('reading editor', () => {
  it.each([
    ['', REQUIRED_VALUE_MESSAGE],
    ['601', INVALID_VALUE_MESSAGE],
    ['120.5', INVALID_VALUE_MESSAGE],
  ])(
    'shows inline validation for %j and skips the write',
    async (entry, expected) => {
      const { user } = show();
      await ready();
      if (entry) await user.type(valueInput(), entry);
      await user.click(saveButton());
      expect((await screen.findByRole('alert')).textContent).toBe(expected);
      expect(valueInput().getAttribute('aria-invalid')).toBe('true');
      expect(api.save).not.toHaveBeenCalled();
    },
  );

  it('submits a whole number with the selected date and slot', async () => {
    const { user, onSaved } = show();
    await ready();
    await user.type(valueInput(), '140');
    await user.click(saveButton());
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledExactlyOnceWith(
        { date: today, slot: slots[0], value: 140 },
        undefined,
      ),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('Reading added.'));
  });

  it('shows a server conflict next to the slot and preserves the entered value', async () => {
    const message = duplicateMessage(slots[0]);
    vi.mocked(api.save).mockRejectedValueOnce(
      new ApiError(409, {
        code: 'DUPLICATE_SLOT',
        message,
        fields: { slot: message },
      }),
    );
    const { user, onSaved } = show();
    await ready();
    await user.type(valueInput(), '125');
    await user.click(saveButton());
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(
      screen.getByLabelText('Time slot').getAttribute('aria-invalid'),
    ).toBe('true');
    expect(valueInput().value).toBe('125');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('prefills all fields for an edit and keeps the current slot selectable', async () => {
    vi.mocked(api.list).mockResolvedValueOnce({
      readings: [
        sample,
        {
          ...sample,
          id: 'e861fc3c-a1cd-4308-b498-3d4181721ba2',
          slot: slots[1],
        },
      ],
      totalCount: 2,
      totalPages: 1,
      page: 1,
      pageSize: 20,
    });
    show(sample);
    await ready();
    expect(screen.getByLabelText<HTMLInputElement>('Date').value).toBe(today);
    expect(screen.getByLabelText<HTMLSelectElement>('Time slot').value).toBe(
      sample.slot,
    );
    expect(valueInput().value).toBe('140');
    expect(
      screen.getByRole<HTMLOptionElement>('option', {
        name: 'Morning (fasting)',
      }).disabled,
    ).toBe(false);
    expect(
      screen.getByRole<HTMLOptionElement>('option', {
        name: 'After breakfast (occupied)',
      }).disabled,
    ).toBe(true);
  });
});
