import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../../api/client';
import { useAuth } from '../../../auth/useAuth';

export const COMPANY_SIGNUP_PATH = '/signup?role=company';

/**
 * Signed-in students cannot open /signup (guests only), so "Create a company account" signs them out first
 * and then opens the company sign-up form.
 */
export function useSwitchToCompany(): { readonly switching: boolean; readonly switchToCompany: () => Promise<void> } {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [switching, setSwitching] = useState(false);

  const switchToCompany = async () => {
    setSwitching(true);
    try {
      await logout();
      navigate(COMPANY_SIGNUP_PATH);
    } catch (error) {
      toast.error(errorMessage(error, 'We could not sign you out. Please try again.'));
      setSwitching(false);
    }
  };

  return { switching, switchToCompany };
}
