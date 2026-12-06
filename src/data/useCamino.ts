import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth';
import { supabase } from '../lib/supabase';

const KEY = 'santiago.camino.v1';

// Signed-in users keep their choice on their account. Guests keep it on the phone.
export function useCamino() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [state, setState] = useState<{
    route: string | null;
    start: string | null;
    loaded: boolean;
  }>({ route: null, start: null, loaded: false });

  const reload = useCallback(async () => {
    if (userId) {
      const { data } = await supabase
        .from('profiles')
        .select('camino_route, camino_start')
        .eq('id', userId)
        .maybeSingle();
      setState({
        route: (data?.camino_route as string | null) ?? null,
        start: (data?.camino_start as string | null) ?? null,
        loaded: true,
      });
    } else {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        const v = raw ? JSON.parse(raw) : {};
        setState({ route: v.route ?? null, start: v.start ?? null, loaded: true });
      } catch {
        setState({ route: null, start: null, loaded: true });
      }
    }
  }, [userId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const save = useCallback(
    async (route: string, start: string | null) => {
      if (userId) {
        const { error } = await supabase
          .from('profiles')
          .update({ camino_route: route, camino_start: start })
          .eq('id', userId);
        if (error) throw new Error(error.message);
      } else {
        await AsyncStorage.setItem(KEY, JSON.stringify({ route, start }));
      }
      setState({ route, start, loaded: true });
    },
    [userId]
  );

  return { ...state, reload, save };
}