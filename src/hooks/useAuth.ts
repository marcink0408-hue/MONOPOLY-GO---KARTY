import { useState, useEffect, useCallback } from 'react';
import { authService, type User } from '../services/auth';

export function useAuth() {
  const [state, setState] = useState({
    user: authService.getCurrentUser(),
    isAuthenticated: authService.isOwner(authService.getCurrentUser()),
    dbAuthenticated: authService.isDbAuthenticated,
    isDbOwner: false,
    dbOwnerLoading: false,
    hasFirebaseConfig: authService.state.hasFirebaseConfig,
  });

  const checkDbOwner = useCallback(async () => {
    setState((prev) => ({ ...prev, dbOwnerLoading: true }));
    try {
      const isOwner = await authService.getDbOwner();
      setState((prev) => ({ ...prev, isDbOwner: isOwner, dbOwnerLoading: false }));
    } catch {
      setState((prev) => ({ ...prev, isDbOwner: false, dbOwnerLoading: false }));
    }
  }, []);

  useEffect(() => {
    const unsubscribe = authService.onAuthStateChanged((user) => {
      setState((prev) => ({
        ...prev,
        user,
        isAuthenticated: authService.isOwner(user),
        dbAuthenticated: authService.isDbAuthenticated,
        hasFirebaseConfig: authService.state.hasFirebaseConfig,
      }));
    });

    const unsubscribeDb = authService.onDbAuthStateChanged(async (authenticated) => {
      setState((prev) => ({ ...prev, dbAuthenticated: authenticated }));
      if (authenticated) {
        await checkDbOwner();
      } else {
        setState((prev) => ({ ...prev, isDbOwner: false, dbOwnerLoading: false }));
      }
    });

    return () => {
      unsubscribe();
      unsubscribeDb();
    };
  }, [checkDbOwner]);

  const signIn = useCallback(async () => {
    return authService.signIn();
  }, []);

  const signOut = useCallback(async () => {
    return authService.signOut();
  }, []);

  return {
    ...state,
    signIn,
    signOut,
    checkDbOwner,
  };
}