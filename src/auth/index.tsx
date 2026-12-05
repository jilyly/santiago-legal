import { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { PRIVACY_VERSION, RESEARCH_VERSION, TERMS_VERSION } from '../i18n/legal';
import { supabase } from '../lib/supabase';

export type SignUpInput = {
  email: string;
  password: string;
  displayName: string;
  showNamePublicly: boolean;
  allowLocation: boolean;
  researchConsent: boolean;
};

type AuthCtx = {
  session: Session | null;
  loading: boolean;
  signUp: (
    input: SignUpInput
  ) => Promise<{ error: string | null; needsEmailCheck: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  async function signUp(input: SignUpInput) {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: {
          display_name: input.displayName.trim(),
          show_name_publicly: input.showNamePublicly,
          allow_location: input.allowLocation,
          research_consent: input.researchConsent,
          terms_version: TERMS_VERSION,
          privacy_version: PRIVACY_VERSION,
          research_version: RESEARCH_VERSION,
        },
      },
    });
    if (error) return { error: error.message, needsEmailCheck: false };
    return { error: null, needsEmailCheck: !data.session };
  }

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error: error ? error.message : null };
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  return (
    <AuthContext.Provider value={{ session, loading, signUp, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}