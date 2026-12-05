import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import BackButton from '../components/BackButton';
import FormField from '../components/FormField';
import { cacheJson, loadCachedJson, photoUrl, PLACE_CATEGORIES, PlaceRow } from '../discover/store';
import { TKey, useLanguage } from '../i18n';
import { openInMaps } from '../lib/maps';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

type Review = {
  id: string;
  rating: number;
  body: string;
  author: string | null;
  created_at: string;
  mine: boolean;
};

const REASONS: { value: string; key: TKey }[] = [
  { value: 'spam', key: 'reasonSpam' },
  { value: 'unkind or unsafe', key: 'reasonUnkind' },
  { value: 'private information', key: 'reasonPrivate' },
  { value: 'other', key: 'reasonOther' },
];

export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const userId = session?.user.id;

  const [place, setPlace] = useState<PlaceRow | null | undefined>(undefined);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [reporting, setReporting] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const list = await supabase.rpc('places_list');
    let rows: PlaceRow[];
    if (list.error || !list.data) {
      rows = await loadCachedJson<PlaceRow[]>('places', []);
    } else {
      rows = list.data as PlaceRow[];
      cacheJson('places', rows);
    }
    setPlace(rows.find((p) => p.id === id) ?? null);

    const rv = await supabase.rpc('place_reviews_list', { p_place_id: id });
    if (!rv.error && rv.data) {
      const items = rv.data as Review[];
      setReviews(items);
      const mine = items.find((r) => r.mine);
      if (mine) {
        setRating(mine.rating);
        setBody(mine.body);
      }
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveReview() {
    if (!userId) return;
    if (rating < 1) return setError(t('errRating'));
    setError('');
    setBusy(true);
    const { error: err } = await supabase.rpc('save_review', {
      p_place_id: id,
      p_rating: rating,
      p_body: body.trim(),
    });
    setBusy(false);
    if (err) return setError(err.message);
    setMessage(t('savedMsg'));
    await load();
  }

  async function sendReport(type: 'place' | 'place_review', targetId: string, reason: string) {
    setReporting(null);
    const { error: err } = await supabase.rpc('report_content', {
      p_type: type,
      p_id: targetId,
      p_reason: reason,
    });
    setMessage(err ? err.message : t('reportThanks'));
  }

  if (place === null) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={{ padding: 24, paddingTop: insets.top + 16 }}>
        <BackButton />
        <Text style={styles.note}>{t('placeUnavailable')}</Text>
      </ScrollView>
    );
  }
  if (!place) return null;

  const cat = PLACE_CATEGORIES.find((c) => c.value === place.category);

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
      {place.photo_path ? (
        <Image source={{ uri: photoUrl(place.photo_path) }} style={styles.photo} />
      ) : null}
      <Text style={styles.title}>{place.name}</Text>
      <Text style={styles.meta}>
        {cat ? t(cat.key) : place.category}
        {place.address_text ? ` · ${place.address_text}` : ''}
      </Text>
      <Text style={styles.rating}>
        {place.avg_rating !== null ? `★ ${place.avg_rating} (${place.review_count})` : t('noRatings')}
      </Text>
      <Text style={styles.unverified}>{t('communityNote')}</Text>

      <Pressable style={styles.outline} onPress={() => openInMaps(place.name, place.lat, place.lng)}>
        <Text style={styles.outlineText}>🗺️ {t('openInMaps')}</Text>
      </Pressable>

      {message ? <Text style={styles.success}>{message}</Text> : null}

      {userId ? (
        <View style={styles.card}>
          <Text style={styles.section}>{t('ratingLabel')}</Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setRating(n)}>
                <Text style={styles.star}>{n <= rating ? '★' : '☆'}</Text>
              </Pressable>
            ))}
          </View>
          <FormField
            label={t('reviewLabel')}
            value={body}
            onChangeText={setBody}
            multiline
            maxLength={500}
            style={{ minHeight: 80, textAlignVertical: 'top' }}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            style={[styles.primary, busy && { opacity: 0.6 }]}
            disabled={busy}
            onPress={saveReview}>
            <Text style={styles.primaryText}>{busy ? t('working') : t('reviewSave')}</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.note}>{t('feedSignIn')}</Text>
      )}

      <Text style={styles.section}>{t('reviewsTitle')}</Text>
      {reviews.length === 0 ? <Text style={styles.note}>{t('noReviews')}</Text> : null}
      {reviews.map((r) => (
        <View key={r.id} style={styles.card}>
          <Text style={styles.rating}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</Text>
          {r.body ? <Text style={styles.body}>{r.body}</Text> : null}
          <Text style={styles.meta}>
            {r.author ?? t('pilgrimAuthor')} · {new Date(r.created_at).toLocaleDateString()}
          </Text>
          {!r.mine && userId ? (
            <Pressable onPress={() => setReporting(`r-${r.id}`)}>
              <Text style={styles.link}>{t('report')}</Text>
            </Pressable>
          ) : null}
          {reporting === `r-${r.id}` ? (
            <View style={styles.chips}>
              {REASONS.map((x) => (
                <Pressable key={x.value} style={styles.chip} onPress={() => sendReport('place_review', r.id, x.value)}>
                  <Text style={styles.chipText}>{t(x.key)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ))}

      {userId ? (
        <>
          <Pressable onPress={() => setReporting('place')}>
            <Text style={styles.link}>{t('reportPlace')}</Text>
          </Pressable>
          {reporting === 'place' ? (
            <View style={styles.chips}>
              {REASONS.map((x) => (
                <Pressable key={x.value} style={styles.chip} onPress={() => sendReport('place', place.id, x.value)}>
                  <Text style={styles.chipText}>{t(x.key)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  photo: { width: '100%', height: 200, borderRadius: 16, marginBottom: 14 },
  title: { fontSize: 26, fontWeight: '800', color: colors.forest },
  meta: { color: colors.muted, marginTop: 4, fontSize: 13 },
  rating: { color: colors.terracotta, fontWeight: '800', fontSize: 16, marginTop: 6 },
  unverified: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 8, marginBottom: 14 },
  note: { color: colors.muted, lineHeight: 20, marginVertical: 10 },
  success: { color: colors.forest, fontWeight: '700', marginTop: 12 },
  error: { color: '#B3261E', marginBottom: 8 },
  section: { fontSize: 18, fontWeight: '700', color: colors.forest, marginTop: 22, marginBottom: 8 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginTop: 10,
  },
  body: { color: colors.text, lineHeight: 22, marginTop: 6 },
  stars: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  star: { fontSize: 34, color: colors.terracotta },
  link: { color: colors.terracotta, textDecorationLine: 'underline', fontSize: 14, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  chipText: { color: colors.text, fontSize: 13 },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
  },
  outlineText: { color: colors.forest, fontSize: 16, fontWeight: '700' },
  primary: { backgroundColor: colors.forest, padding: 14, borderRadius: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});