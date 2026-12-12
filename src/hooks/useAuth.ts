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
      setState({
        user,
        isAuthenticated: authService.isOwner(user),
        dbAuthenticated: authService.isDbAuthenticated,
        hasFirebaseConfig: authService.state.hasFirebaseConfig,
      });
    });
    return unsubscribe;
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