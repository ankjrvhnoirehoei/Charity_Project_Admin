import { useMemo } from 'react';

export default function useAdmin() {
  const raw = localStorage.getItem('admin') || null;
  const admin = useMemo(() => {
    try {
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }, [raw]);

  const isTop = admin?.role === 'topadmin';
  const isLocal = admin?.role === 'localadmin';
  return {
    admin,
    isTop,
    isLocal,
    id: admin?.id || null,
    address: admin?.address || null
  };
}
