import { useState } from 'react';
import { api, errorMessage } from '../api/client';

/** "Delete" under a recorded month in the schedule, with a second click to confirm. */
export default function DeleteAuction({ chitId, installmentNo, what = 'auction', onDeleted }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api.delete(`/chits/${chitId}/auctions/${installmentNo}`);
      onDeleted();
    } catch (e) {
      setError(errorMessage(e));
    }
    setAsking(false);
    setBusy(false);
  }

  return (
    <span className="mt-1 block text-xs">
      {asking ? (
        <>
          <span className="mr-2 text-slate-600">
            Delete {what} {installmentNo}?
          </span>
          <button type="button" className="cursor-pointer font-semibold text-red-700 hover:underline" onClick={remove} disabled={busy}>
            Yes
          </button>
          <button type="button" className="link ml-2" onClick={() => setAsking(false)} disabled={busy}>
            No
          </button>
        </>
      ) : (
        <button
          type="button"
          className="cursor-pointer text-red-700 hover:underline"
          aria-label={`Delete ${what} ${installmentNo}`}
          onClick={() => {
            setError(null);
            setAsking(true);
          }}
        >
          Delete
        </button>
      )}
      {error && (
        <span role="alert" className="block text-red-700">
          {error}
        </span>
      )}
    </span>
  );
}
