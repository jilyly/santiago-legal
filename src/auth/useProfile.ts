import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './index';

export type Profile = {
  display_name: string;
  bio: string | null;
  country: string | null;
  show_name_publicly: boolean;
  show_country_publicly: boolean;
  allow_location: boolean;
};

export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('profiles')
      .select(
        'display_name, bio, country, show_name_publicly, show_country_publicly, allow_location'
      )
      .eq('id', userId)
      .maybeSingle();
    setProfile((data as Profile | null) ?? null);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { profile, loading, reload };
}