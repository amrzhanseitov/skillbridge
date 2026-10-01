import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatDate, formatStipend, formatWorkFormat, statusLabel } from '../lib/format';
import { renderWithProviders, studentUser } from './render';

describe('test harness', () => {
  it('renders an element inside the providers', async () => {
    renderWithProviders(<h1>Hello {studentUser.fullName}</h1>, { user: studentUser, route: '/x' });
    expect(await screen.findByRole('heading', { name: 'Hello Amir Zhanseitov' })).toBeInTheDocument();
  });
});

describe('format helpers', () => {
  it('formats Figma-style dates, stipends and formats', () => {
    expect(formatDate('2026-10-15')).toBe('Oct 15, 2026');
    expect(formatDate('2026-11-01')).toBe('Nov 01, 2026');
    expect(formatStipend(true, 1200)).toBe('$1,200 Stipend');
    expect(formatStipend(false, null)).toBe('Unpaid');
    expect(formatWorkFormat('hybrid', 'SF')).toBe('Hybrid (SF)');
    expect(formatWorkFormat('remote', 'SF')).toBe('Remote');
    expect(statusLabel('in_progress')).toBe('In Progress');
    expect(statusLabel('applied', 'company')).toBe('Reviewing');
  });
});
