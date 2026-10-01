/**
 * Test doubles for the cross-track widgets My Projects places (T2 invitations, T3 messages), so the page tests do not
 * depend on how the owning tracks implement them. Only imported by *.test.tsx files, through `vi.mock` factories:
 *   vi.mock('../messages/widgets', () => import('./widgetMocks').then((m) => m.messageWidgets));
 */
import { createElement } from 'react';
import { vi } from 'vitest';
import type { MessageButtonProps } from '../messages/widgets';

export const messageWidgets = {
  MessageButton: ({ applicationId, counterpartName, label, variant }: MessageButtonProps) =>
    createElement(
      'button',
      { type: 'button', 'data-application': applicationId, 'data-variant': variant ?? 'button' },
      label ?? `Message ${counterpartName}`,
    ),
};

export const pendingInvitationCount = vi.fn(() => 0);

export const invitationWidgets = {
  InvitationsPanel: () => createElement('p', null, 'Invitations panel'),
  usePendingInvitationCount: () => pendingInvitationCount(),
};
