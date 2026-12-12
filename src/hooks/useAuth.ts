import { useState, useEffect, useCallback } from 'react';
import { authService, type User } from '../services/auth';

export function useAuth() {
  const [state, setState] = useState({
    user: authService.getCurrentUser(),
    isAuthenticated: authService.isOwner(authService.getCurrentUser()),
    dbAuthenticated: authService.isDbAuthenticated,
    hasFirebaseConfig: authService.state.hasFirebaseConfig,
  });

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

    const unsubscribeDb = authService.onDbAuthStateChanged((authenticated) => {
      setState((prev) => ({
        ...prev,
        dbAuthenticated: authenticated,
      }));
    });

    return () => {
      unsubscribe();
      unsubscribeDb();
    };
  }, []);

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
  };
}