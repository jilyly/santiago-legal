import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { Bin, BIN_TYPES, loadBins } from '../bins/store';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { formatDate } from '../lib/geo';
import { openInMaps } from '../lib/maps';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

export default function AdminBinListScreen() {
  const { session, loading } = useAuth();
  const insets = useSafeAreaInsets();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [bins, setBins] = useState<Bin[]>([]);
  const [editId, setEditId] = useState<string | null>(null);
  const [type, setType] = useState('unknown');
  const [desc, setDesc] = useState('');
  const [route, setRoute] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const res = await loadBins();
    setBins(res.bins);
  }, []);

  useEffect(() => {
    if (!session) return;
    supabase.rpc('is_admin').then(({ data }) => setAllowed(data === true));
    load();
  }, [session, load]);

  function startEdit(b: Bin) {
    setEditId(b.id);
    setType(b.bin_type);
    setDesc(b.description ?? '');
    setRoute(b.route ?? '');
    setError('');
    setMessage('');
  }

  async function save() {
    if (!editId) return;
    const { error: err } = await supabase.rpc('admin_update_bin', {
      p_id: editId,
      p_type: type,
      p_description: desc,
      p_route: route,
    });
    if (err) return setError(err.message);
    setEditId(null);
    setMessage('Saved.');
    await load();
  }

  async function confirmBin(id: string, resetCondition: boolean) {
    const { error: err } = await supabase.rpc('admin_confirm_bin', {
      p_bin_id: id,
      p_reset_condition: resetCondition,
    });
    if (err) return setError(err.message);
    setMessage(resetCondition ? 'Confirmed and condition reset.' : 'Confirmed.');
    await load();
  }

  function remove(b: Bin) {
    Alert.alert('Remove this bin from the map?', 'This is recorded in the bin history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const { error: err } = await supabase.rpc('admin_remove_bin', {
            p_id: b.id,
            p_note: 'Removed by admin',
          });
          if (err) return setError(err.message);
          setMessage('Removed.');
          await load();
        },
      },
    ]);
  }

  if (loading || allowed === null) return null;
  if (!session || !allowed) return <Redirect href="/trail" />;

  return (
    <ScrollView
      style={styles.screen}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: 24,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 48,
      }}>
      <BackButton />
      <Text style={styles.title}>Manage bins ({bins.length})</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.success}>{message}</Text> : null}
      {bins.length === 0 ? <Text style={styles.note}>No bins yet.</Text> : null}

      {bins.map((b) => (
        <View key={b.id} style={styles.card}>
          <Text style={styles.cardTitle}>{b.description || 'Bin'}</Text>
          <Text style={styles.meta}>
            {b.bin_type} · {b.condition}
            {b.route ? ` · ${b.route}` : ''}
          </Text>
          <Text style={styles.meta}>
            {b.last_confirmed_at ? `Confirmed ${formatDate(b.last_confirmed_at)}` : 'Never confirmed'} ·{' '}
            {b.confirmations} pilgrim confirmation(s) in 30 days
          </Text>
          <Pressable onPress={() => openInMaps('Bin', b.lat, b.lng)}>
            <Text style={styles.link}>Open in Maps</Text>
          </Pressable>

          {editId === b.id ? (
            <View style={{ marginTop: 10 }}>
              <View style={styles.chips}>
                {BIN_TYPES.map((x) => (
                  <Pressable
                    key={x.value}
                    onPress={() => setType(x.value)}
                    style={[styles.chip, type === x.value && styles.chipOn]}>
                    <Text style={[styles.chipText, type === x.value && styles.chipTextOn]}>
                      {x.value}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <FormField label="Description" value={desc} onChangeText={setDesc} maxLength={200} />
              <FormField label="Route" value={route} onChangeText={setRoute} maxLength={80} />
              <View style={styles.btns}>
                <Pressable style={styles.keep} onPress={save}>
                  <Text style={styles.btnText}>Save</Text>
                </Pressable>
                <Pressable style={styles.grey} onPress={() => setEditId(null)}>
                  <Text style={styles.btnText}>Cancel</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.btns}>
              <Pressable style={styles.keep} onPress={() => confirmBin(b.id, false)}>
                <Text style={styles.btnText}>Confirm</Text>
              </Pressable>
              <Pressable style={styles.info} onPress={() => confirmBin(b.id, true)}>
                <Text style={styles.btnText}>Reset condition</Text>
              </Pressable>
              <Pressable style={styles.grey} onPress={() => startEdit(b)}>
                <Text style={styles.btnText}>Edit</Text>
              </Pressable>
              <Pressable style={styles.reject} onPress={() => remove(b)}>
                <Text style={styles.btnText}>Remove</Text>
              </Pressable>
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 28, fontWeight: '800', color: colors.forest, marginBottom: 12 },
  note: { color: colors.muted },
  error: { color: '#B3261E', marginBottom: 8, lineHeight: 20 },
  success: { color: colors.forest, fontWeight: '700', marginBottom: 8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.forest },
  meta: { color: colors.muted, fontSize: 12, marginTop: 4, lineHeight: 18 },
  link: { color: colors.terracotta, textDecorationLine: 'underline', marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  chipOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextOn: { color: '#fff', fontWeight: '700' },
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  keep: { backgroundColor: colors.forest, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 },
  info: { backgroundColor: '#B8860B', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 },
  grey: { backgroundColor: '#6B7A6F', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 },
  reject: { backgroundColor: '#B3261E', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 },
  btnText: { color: '#fff', fontWeight: '700' },
});