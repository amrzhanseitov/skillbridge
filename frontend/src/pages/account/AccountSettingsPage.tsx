import { useAuth } from '../../auth/useAuth';
import { PageContainer } from '../../components/layout/PageContainer';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { DevicesSection } from './DevicesSection';
import { PasswordSection } from './PasswordSection';

/** `/account` (both roles) — same 720px sheet as Edit profile: change the password, sign out other devices. */
export function AccountSettingsPage() {
  useDocumentTitle('Account settings');
  const { user } = useAuth();

  return (
    <PageContainer className="pt-8 pb-16 sm:pt-12 sm:pb-20">
      <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-28 font-extrabold text-navy">Account settings</h1>
          {user && (
            <p className="text-14 leading-[1.5] text-body">
              Signed in as <span className="font-semibold text-navy">{user.email}</span>
            </p>
          )}
        </div>
        <div className="flex flex-col gap-7 rounded-xl border border-line bg-white p-6 shadow-card sm:p-10">
          <PasswordSection />
          <DevicesSection />
        </div>
      </div>
    </PageContainer>
  );
}
