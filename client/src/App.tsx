import { useEffect, useState } from 'react';
import { api } from './api';
import { LoginView } from './components/LoginView';
import { BorrowerPortal } from './components/BorrowerPortal';
import { StaffDashboard } from './components/StaffDashboard';
import type { BorrowerPortalData, StaffUser } from './types';

const ADMIN_STORAGE_KEY = 'loanflow_admin_user';
const WORKER_STORAGE_KEY = 'loanflow_worker_user';
const BORROWER_STORAGE_KEY = 'loanflow_borrower_data';

function readStored<T>(key: string): T | null {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname.toLowerCase());
  const [adminUser, setAdminUser] = useState<StaffUser | null>(() =>
    readStored<StaffUser>(ADMIN_STORAGE_KEY)
  );
  const [workerUser, setWorkerUser] = useState<StaffUser | null>(() =>
    readStored<StaffUser>(WORKER_STORAGE_KEY)
  );
  const [borrowerData, setBorrowerData] = useState<BorrowerPortalData | null>(() =>
    readStored<BorrowerPortalData>(BORROWER_STORAGE_KEY)
  );

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname.toLowerCase());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  function navigate(path: string) {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setPathname(path);
  }

  // Refresh borrower data from DB on page reload so latest loans/payments always appear
  useEffect(() => {
    if (!borrowerData?.borrower?.phone) return;
    api
      .borrowerLogin(borrowerData.borrower.phone)
      .then((fresh) => {
        setBorrowerData(fresh);
        localStorage.setItem(BORROWER_STORAGE_KEY, JSON.stringify(fresh));
      })
      .catch(() => {});
  }, []);

  function handleStaffLogin(user: StaffUser) {
    if (user.role === 'admin') {
      localStorage.setItem(ADMIN_STORAGE_KEY, JSON.stringify(user));
      setAdminUser(user);
      navigate('/admin');
    } else {
      localStorage.setItem(WORKER_STORAGE_KEY, JSON.stringify(user));
      setWorkerUser(user);
      navigate('/worker');
    }
  }

  function handleBorrowerLogin(data: BorrowerPortalData) {
    localStorage.setItem(BORROWER_STORAGE_KEY, JSON.stringify(data));
    setBorrowerData(data);
    navigate('/borrower');
  }

  if (pathname.startsWith('/admin')) {
    if (adminUser) {
      return (
        <StaffDashboard
          user={adminUser}
          onLogout={() => {
            localStorage.removeItem(ADMIN_STORAGE_KEY);
            setAdminUser(null);
          }}
        />
      );
    }
    return (
      <LoginView
        initialPortal="admin"
        onStaffLogin={handleStaffLogin}
        onBorrowerLogin={handleBorrowerLogin}
      />
    );
  }

  if (pathname.startsWith('/worker')) {
    if (workerUser) {
      return (
        <StaffDashboard
          user={workerUser}
          onLogout={() => {
            localStorage.removeItem(WORKER_STORAGE_KEY);
            setWorkerUser(null);
          }}
        />
      );
    }
    return (
      <LoginView
        initialPortal="worker"
        onStaffLogin={handleStaffLogin}
        onBorrowerLogin={handleBorrowerLogin}
      />
    );
  }

  if (pathname.startsWith('/borrower') || pathname.startsWith('/customer')) {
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
        initialPortal="borrower"
        onStaffLogin={handleStaffLogin}
        onBorrowerLogin={handleBorrowerLogin}
      />
    );
  }

  return (
    <LoginView
      onStaffLogin={handleStaffLogin}
      onBorrowerLogin={handleBorrowerLogin}
    />
  );
}
