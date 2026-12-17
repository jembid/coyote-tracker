import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReportSheet } from '../ReportSheet';

vi.mock('../../lib/geo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/geo')>();
  return {
    ...actual,
    reverseGeocodeLandmark: vi.fn().mockResolvedValue('Oak Creek Park'),
  };
});

describe('ReportSheet', () => {
  it('submits chosen coyote count, behavior, direction, and PIN', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onCancel = vi.fn();

    render(
      <ReportSheet
        lat={34.0522}
        lng={-118.2437}
        pinRequired={true}
        isSubmitting={false}
        submitError={null}
        onCancel={onCancel}
        onSubmit={onSubmit}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Pair/i }));
    fireEvent.click(screen.getByRole('button', { name: /Lingering \/ Watching/i }));
    fireEvent.click(screen.getByRole('button', { name: 'NE' }));
    fireEvent.change(screen.getByLabelText(/Pet Safety Notes/i), {
      target: { value: 'Near creek trail' },
    });
    fireEvent.change(screen.getByLabelText(/Neighborhood Posting PIN/i), {
      target: { value: '1234' },
    });

    await waitFor(() => {
      expect(screen.getByLabelText(/Nearest Street, Trail, or Landmark/i)).toHaveValue(
        'Oak Creek Park'
      );
    });

    fireEvent.click(screen.getByRole('button', { name: /Post Alert/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const [payload, pin] = onSubmit.mock.calls[0];
    expect(payload.incidentType).toBe('sighting');
    expect(payload.count).toBe(2);
    expect(payload.behavior).toBe('lingering');
    expect(payload.direction).toBe('NE');
    expect(payload.landmark).toBe('Oak Creek Park');
    expect(payload.notes).toBe('Near creek trail');
    expect(pin).toBe('1234');
  });

  it('submits Attack reports with target, injury severity, leash context, and authorities status', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <ReportSheet
        lat={34.0522}
        lng={-118.2437}
        initialIncidentType="attack"
        pinRequired={false}
        isSubmitting={false}
        submitError={null}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByRole('heading', { name: /Report Coyote Attack/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cat' }));
    fireEvent.click(screen.getByRole('button', { name: 'Minor injury' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fenced yard' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));

    fireEvent.click(screen.getByRole('button', { name: /Post Attack Alert/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const [payload] = onSubmit.mock.calls[0];
    expect(payload.incidentType).toBe('attack');
    expect(payload.attackTarget).toBe('pet_cat');
    expect(payload.injurySeverity).toBe('minor');
    expect(payload.petContext).toBe('fenced_yard');
    expect(payload.authoritiesNotified).toBe('yes');
  });

  it('submits Den / Territory reports cleanly', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(
      <ReportSheet
        lat={34.0522}
        lng={-118.2437}
        initialIncidentType="den"
        pinRequired={false}
        isSubmitting={false}
        submitError={null}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />
    );

    expect(screen.getByRole('heading', { name: /Report Coyote Den \/ Territory/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Post Den Alert/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const [payload] = onSubmit.mock.calls[0];
    expect(payload.incidentType).toBe('den');
    expect(payload.behavior).toBe('den_pups');
  });
});
