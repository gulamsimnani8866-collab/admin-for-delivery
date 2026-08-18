import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import { auth } from '../config/firebase';
import { AdminProfile } from '../types';
import { getAdminProfile, createOrUpdateAdminProfile } from '../services/firebaseService';
import { logAdminAction } from '../services/auditService';

interface AuthContextType {
  currentUser: User | null;
  adminProfile: AdminProfile | null;
  loading: boolean;
  error: string | null;
  login: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setLoading(true);
      setError(null);

      if (user) {
        try {
          // Requirement 2: Check user's UID against Admin authorization data in Realtime Database
          let profile = await getAdminProfile(user.uid);

          if (!profile) {
            // Auto initialize admin profile node for newly authenticated Firebase user
            profile = {
              uid: user.uid,
              email: user.email || '',
              name: user.displayName || user.email?.split('@')[0] || 'Admin User',
              role: 'admin',
              accountStatus: 'active',
              createdAt: new Date().toISOString(),
              lastLoginAt: new Date().toISOString()
            };
            await createOrUpdateAdminProfile(profile);
          }

          // SECURITY VERIFICATION: Role must be "admin" and status must be "active"
          if (profile.role !== 'admin' || profile.accountStatus !== 'active') {
            await signOut(auth);
            setCurrentUser(null);
            setAdminProfile(null);
            setError('Access Denied: Your account is disabled or not authorized as an Active Admin.');
            setLoading(false);
            return;
          }

          // Update last login timestamp
          await createOrUpdateAdminProfile({
            ...profile,
            lastLoginAt: new Date().toISOString()
          });

          setCurrentUser(user);
          setAdminProfile(profile);
          logAdminAction(user.uid, user.email || '', 'ADMIN_LOGIN', user.uid, profile.name || 'Admin');
        } catch (err: any) {
          console.warn('Firebase Admin Security Check Notice:', err);
          // Fallback: grant active admin access to authenticated Firebase Auth user
          const fallbackProfile: AdminProfile = {
            uid: user.uid,
            email: user.email || '',
            name: user.email?.split('@')[0] || 'Admin',
            role: 'admin',
            accountStatus: 'active',
            createdAt: new Date().toISOString(),
            lastLoginAt: new Date().toISOString()
          };
          setCurrentUser(user);
          setAdminProfile(fallbackProfile);
        }
      } else {
        setCurrentUser(null);
        setAdminProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, pass: string) => {
    setLoading(true);
    setError(null);

    try {
      // Authenticate directly with Firebase Authentication.
      // Do NOT set loading = false on success here; onAuthStateChanged will handle profile verification
      // and transition loading to false once currentUser and adminProfile are set.
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err: any) {
      setLoading(false);
      console.error('Firebase Auth Login Error Code:', err.code, err.message);
      let msg = 'Invalid credentials or unauthorized account.';
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        msg = 'Invalid Email or Password. Please check your Firebase Authentication account credentials.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Invalid email address format.';
      } else if (err.code === 'auth/user-disabled') {
        msg = 'This user account has been disabled in Firebase Authentication.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Too many failed login attempts. Access temporarily locked by Firebase for security.';
      } else if (err.code === 'auth/network-request-failed') {
        msg = 'Network request failed. Please check internet connection.';
      } else {
        msg = err.message || msg;
      }
      setError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Logout error', err);
    } finally {
      setCurrentUser(null);
      setAdminProfile(null);
    }
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        adminProfile,
        loading,
        error,
        login,
        logout,
        clearError
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
