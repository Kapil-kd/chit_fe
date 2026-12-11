import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes, useOutletContext } from 'react-router-dom';
import './index.css';
import Dashboard from './pages/Dashboard';
import CreateChit from './pages/CreateChit';
import ChitDetail from './pages/ChitDetail';
import ScheduleTab from './pages/tabs/ScheduleTab';
import MembersTab from './pages/tabs/MembersTab';
import AuctionTab from './pages/tabs/AuctionTab';
import PaymentsTab from './pages/tabs/PaymentsTab';
import PayoutTab from './pages/tabs/PayoutTab';
import DiscountAuctionTab from './pages/tabs/DiscountAuctionTab';
import MemberLedger from './pages/MemberLedger';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';

const navClass = ({ isActive }) => (isActive ? 'font-semibold' : 'text-slate-600');

/** The same tab records auction bids, or payout takers for a fixed chit. */
function DrawTab() {
  const { group } = useOutletContext();
  if (group.method === 'fixed') return <PayoutTab />;
  return group.method === 'discount' ? <DiscountAuctionTab /> : <AuctionTab />;
}

function App() {
  return (
    <BrowserRouter>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-3 sm:px-4">
          <Link to="/" className="text-lg font-semibold text-indigo-700">
            Chit Fund Manager
          </Link>
          <nav className="flex w-full items-center justify-between gap-4 text-sm sm:w-auto sm:justify-start">
            <NavLink to="/" end className={navClass}>
              Dashboard
            </NavLink>
            <NavLink to="/customers" className={navClass}>
              Customers
            </NavLink>
            <Link to="/chits/new" className="btn">
              New chit
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/chits/new" element={<CreateChit />} />
          <Route path="/chits/:id" element={<ChitDetail />}>
            <Route index element={<ScheduleTab />} />
            <Route path="members" element={<MembersTab />} />
            <Route path="auction" element={<DrawTab />} />
            <Route path="payments" element={<PaymentsTab />} />
          </Route>
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:cid" element={<CustomerDetail />} />
          <Route path="/chits/:id/members/:mid" element={<MemberLedger />} />
          <Route
            path="*"
            element={
              <p>
                Page not found. <Link to="/" className="link">Go to the dashboard</Link>
              </p>
            }
          />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
