import { useEffect, useState } from 'react';
import { api } from './api';
import { LoginView } from './components/LoginView';
import { BorrowerPortal } from './components/BorrowerPortal';
import { StaffDashboard } from './components/StaffDashboard';
import type { BorrowerPortalData, StaffUser } from './types';

const STAFF_STORAGE_KEY = 'loanflow_staff_user';
const BORROWER_STORAGE_KEY = 'loanflow_borrower_data';

export default function App() {
  const [staffUser, setStaffUser] = useState<StaffUser | null>(() => {
    try {
      const saved = localStorage.getItem(STAFF_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as StaffUser) : null;
    } catch {
      return null;
    }
  });

  const [borrowerData, setBorrowerData] = useState<BorrowerPortalData | null>(() => {
    try {
      const saved = localStorage.getItem(BORROWER_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as BorrowerPortalData) : null;
    } catch {
      return null;
    }
  });

  // Refresh borrower data from DB on page reload so latest loans/payments always appear
  useEffect(() => {
    if (!borrowerData?.borrower?.phone) return;
    api
      .borrowerLogin(borrowerData.borrower.phone)
      .then((fresh) => {
        setBorrowerData(fresh);
        localStorage.setItem(BORROWER_STORAGE_KEY, JSON.stringify(fresh));
      })
      .catch(() => {
        // Keep cached view or ignore transient refresh error
      });
  }, []);

  if (staffUser) {
    return (
      <StaffDashboard
        user={staffUser}
        onLogout={() => {
          localStorage.removeItem(STAFF_STORAGE_KEY);
          setStaffUser(null);
        }}
      />
    );
  }

  if (borrowerData) {
    return (
      <BorrowerPortal
        data={borrowerData}
        onLogout={() => {
          localStorage.removeItem(BORROWER_STORAGE_KEY);
          setBorrowerData(null);
        }}
      />
    );
  }

  return (
    <LoginView
      onStaffLogin={(user) => {
        localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(user));
        setStaffUser(user);
      }}
      onBorrowerLogin={(data) => {
        localStorage.setItem(BORROWER_STORAGE_KEY, JSON.stringify(data));
        setBorrowerData(data);
      }}
    />
  );
}
