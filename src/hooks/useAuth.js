import { useState, useEffect, useCallback } from 'react';
import {
  subscribeToAuth,
  signInWithGoogle,
  signOut,
  getUserProfile,
  updateUserStats,
  updateDisplayName as updateDisplayNameInDB
} from '../firebase';
import { ensureRankedProfile } from '../firebase-ranked';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Subscribe to auth state changes
  useEffect(() => {
    const unsubscribe = subscribeToAuth(async (firebaseUser) => {
      setUser(firebaseUser);

      if (firebaseUser) {
        try {
          let userProfile = await getUserProfile(firebaseUser.uid);

          // Ensure user has ranked profile (initialize if missing, or fix stale tier)
          if (userProfile) {
            const rankedStats = await ensureRankedProfile(firebaseUser.uid);
            // Update profile with corrected ranked data
            userProfile = { ...userProfile, ranked: rankedStats };
          }

          setProfile(userProfile);
        } catch (err) {
          console.error('Error fetching profile:', err);
        }
      } else {
        setProfile(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Sign in with Google
  const login = useCallback(async () => {
    setError(null);
    try {
      const firebaseUser = await signInWithGoogle();
      const userProfile = await getUserProfile(firebaseUser.uid);
      setProfile(userProfile);
      return firebaseUser;
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, []);

  // Sign out
  const logout = useCallback(async () => {
    setError(null);
    try {
      await signOut();
      setProfile(null);
    } catch (err) {
      setError(err.message);
      throw err;
    }
  }, []);

  // Update stats after a match
  const recordMatchResult = useCallback(async (matchResult) => {
    if (!user) return;

    try {
      await updateUserStats(user.uid, matchResult);
      // Refresh profile
      const updatedProfile = await getUserProfile(user.uid);
      setProfile(updatedProfile);
    } catch (err) {
      console.error('Error recording match:', err);
    }
  }, [user]);

  // Refresh profile
  const refreshProfile = useCallback(async () => {
    if (!user) return;

    try {
      const userProfile = await getUserProfile(user.uid);
      setProfile(userProfile);
    } catch (err) {
      console.error('Error refreshing profile:', err);
    }
  }, [user]);

  // Update display name
  const updateDisplayName = useCallback(async (newName) => {
    if (!user) return;

    try {
      await updateDisplayNameInDB(user.uid, newName);
      // Refresh profile to get updated name
      const updatedProfile = await getUserProfile(user.uid);
      setProfile(updatedProfile);
      return true;
    } catch (err) {
      console.error('Error updating display name:', err);
      throw err;
    }
  }, [user]);

  return {
    user,
    profile,
    loading,
    error,
    isAuthenticated: !!user,
    login,
    logout,
    recordMatchResult,
    refreshProfile,
    updateDisplayName
  };
}

export default useAuth;
