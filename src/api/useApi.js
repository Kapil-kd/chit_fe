import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from './client';

/** GET a URL. Late replies for an old URL are ignored; reload() refetches in place. */
export function useApi(url) {
  const [state, setState] = useState({ url: null, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    api
      .get(url)
      .then((res) => current && setState({ url, data: res.data, error: null }))
      .catch((error) => current && setState({ url, data: null, error: errorMessage(error) }));
    return () => {
      current = false;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const fresh = state.url === url;
  return { data: fresh ? state.data : null, error: fresh ? state.error : null, reload };
}
