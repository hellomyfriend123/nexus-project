import type { ReactNode } from 'react';

export interface AccountPageProps {
  title: string;
  description?: string;
  /** Optional inline actions placed beside the title. */
  actions?: ReactNode;
  children: ReactNode;
}

/** Heading block shared by every account section so buyer and seller read the same. */
export default function AccountPage({ actions, children }: AccountPageProps) {
  return (
    <main className="nx-account__page">
      {actions && (
        <div className="nx-account__heading" style={{ justifyContent: 'flex-end' }}>
          {actions}
        </div>
      )}
      {children}
    </main>
  );
}
