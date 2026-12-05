import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAuth } from '../../auth';
import ScreenShell from '../../components/ScreenShell';
import {
  cacheJson,
  discardDraft,
  DiscoverPost,
  DraftPost,
  loadCachedJson,
  loadDiscoverOutbox,
  photoUrl,
  PLACE_CATEGORIES,
  PlaceRow,
} from '../../discover/store';
import { TKey, useLanguage } from '../../i18n';
import { supabase } from '../../lib/supabase';
import { useSync } from '../../offline/SyncProvider';
import { colors } from '../../theme';

const REASONS: { value: string; key: TKey }[] = [
  { value: 'spam', key: 'reasonSpam' },
  { value: 'unkind or unsafe', key: 'reasonUnkind' },
  { value: 'private information', key: 'reasonPrivate' },
  { value: 'other', key: 'reasonOther' },
];

export default function DiscoverScreen() {
  const { t } = useLanguage();
  const { session } = useAuth();
  const { version } = useSync();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const userId = session?.user.id;

  const [tab, setTab] = useState<'photos' | 'places'>('photos');
  const [query, setQuery] = useState('');
  const [posts, setPosts] = useState<DiscoverPost[]>([]);
  const [places, setPlaces] = useState<PlaceRow[]>([]);
  const [drafts, setDrafts] = useState<DraftPost[]>([]);
  const [offline, setOffline] = useState(false);
  const [reporting, setReporting] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const [p, pl] = await Promise.all([
      supabase.rpc('discover_feed', { p_limit: 50 }),
      supabase.rpc('places_list'),
    ]);
    if (p.error || !p.data) {
      setPosts(await loadCachedJson<DiscoverPost[]>('posts', []));
      setOffline(true);
    } else {
      setOffline(false);
      setPosts(p.data as DiscoverPost[]);
      cacheJson('posts', p.data);
    }
    if (pl.error || !pl.data) {
      setPlaces(await loadCachedJson<PlaceRow[]>('places', []));
    } else {
      setPlaces(pl.data as PlaceRow[]);
      cacheJson('places', pl.data);
    }
    setDrafts(userId ? await loadDiscoverOutbox(userId) : []);
  }, [userId, version]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function appreciate(p: DiscoverPost) {
    if (!userId) return router.push('/');
    const { data, error } = await supabase.rpc('toggle_discover_appreciation', {
      p_post_id: p.id,
    });
    if (error) return;
    const now = data === true;
    setPosts((list) =>
      list.map((x) =>
        x.id === p.id
          ? { ...x, appreciated: now, appreciations: x.appreciations + (now ? 1 : -1) }
          : x
      )
    );
  }

  async function sendReport(postId: string, reason: string) {
    setReporting(null);
    const { error } = await supabase.rpc('report_content', {
      p_type: 'discover_post',
      p_id: postId,
      p_reason: reason,
    });
    setMessage(error ? error.message : t('reportThanks'));
  }

  const q = query.trim().toLowerCase();
  const shownPosts = q
    ? posts.filter((p) =>
        `${p.title} ${p.caption} ${p.place_text ?? ''} ${p.author ?? ''}`
          .toLowerCase()
          .includes(q)
      )
    : posts;
  const shownPlaces = q
    ? places.filter((p) =>
        `${p.name} ${p.category} ${p.address_text ?? ''}`.toLowerCase().includes(q)
      )
    : places;
  const photoWidth = width - 48 - 2;

  return (
    <ScreenShell title={t('tabDiscover')} subtitle={t('discoverSubtitle')}>
      <View style={styles.actions}>
        <Pressable
          style={styles.primary}
          onPress={() => router.push(userId ? '/share-post' : '/')}>
          <Text style={styles.primaryText}>📷 {t('discoverShare')}</Text>
        </Pressable>
        <Pressable
          style={styles.outline}
          onPress={() => router.push(userId ? '/add-place' : '/')}>
          <Text style={styles.outlineText}>＋ {t('discoverAddPlace')}</Text>
        </Pressable>
        <Pressable style={styles.outline} onPress={() => router.push('/places-map')}>
          <Text style={styles.outlineText}>🗺️ {t('discoverMap')}</Text>
        </Pressable>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('discoverSearch')}
        placeholderTextColor={colors.muted}
        accessibilityLabel={t('discoverSearch')}
        style={styles.search}
      />

      <View style={styles.tabs}>
        {(['photos', 'places'] as const).map((k) => (
          <Pressable
            key={k}
            onPress={() => setTab(k)}
            style={[styles.tab, tab === k && styles.tabOn]}>
            <Text style={[styles.tabText, tab === k && styles.tabTextOn]}>
              {k === 'photos' ? t('tabPhotos') : t('tabPlaces')}
            </Text>
          </Pressable>
        ))}
      </View>

      {offline ? <Text style={styles.offline}>{t('feedOffline')}</Text> : null}
      {message ? <Text style={styles.message}>{message}</Text> : null}

      {tab === 'photos' ? (
        <>
          {drafts.map((d) => (
            <View key={d.id} style={[styles.card, styles.cardWaiting]}>
              <Text style={styles.waiting}>{t('sharedWaiting')}</Text>
              <Text style={styles.cardTitle}>{d.title}</Text>
              {d.error ? <Text style={styles.err}>{d.error}</Text> : null}
              <Pressable
                onPress={async () => {
                  await discardDraft(d.id);
                  await load();
                }}>
                <Text style={styles.danger}>{t('discard')}</Text>
              </Pressable>
            </View>
          ))}

          {shownPosts.length === 0 && drafts.length === 0 ? (
            <Text style={styles.note}>{t('noPosts')}</Text>
          ) : null}

          {shownPosts.map((p) => (
            <View key={p.id} style={styles.card}>
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
                {p.photo_paths.map((path) => (
                  <Image
                    key={path}
                    source={{ uri: photoUrl(path) }}
                    style={{ width: photoWidth, height: photoWidth * 0.75 }}
                    resizeMode="cover"
                  />
                ))}
              </ScrollView>
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{p.title}</Text>
                {p.caption ? <Text style={styles.caption}>{p.caption}</Text> : null}
                <Text style={styles.meta}>
                  {p.author ?? t('pilgrimAuthor')}
                  {p.place_text ? ` · ${p.place_text}` : ''} ·{' '}
                  {new Date(p.created_at).toLocaleDateString()}
                </Text>
                <View style={styles.rowActions}>
                  <Pressable onPress={() => appreciate(p)}>
                    <Text style={[styles.action, p.appreciated && { color: colors.terracotta }]}>
                      {p.appreciated ? '♥' : '♡'} {p.appreciations}
                    </Text>
                  </Pressable>
                  {!p.mine ? (
                    <Pressable onPress={() => (userId ? setReporting(p.id) : router.push('/'))}>
                      <Text style={styles.action}>{t('report')}</Text>
                    </Pressable>
                  ) : null}
                </View>
                {reporting === p.id ? (
                  <View style={styles.chips}>
                    {REASONS.map((r) => (
                      <Pressable
                        key={r.value}
                        style={styles.chip}
                        onPress={() => sendReport(p.id, r.value)}>
                        <Text style={styles.chipText}>{t(r.key)}</Text>
                      </Pressable>
                    ))}
                    <Pressable style={styles.chip} onPress={() => setReporting(null)}>
                      <Text style={styles.chipText}>{t('cancel')}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            </View>
          ))}
        </>
      ) : (
        <>
          {shownPlaces.length === 0 ? <Text style={styles.note}>{t('noPlaces')}</Text> : null}
          {shownPlaces.map((p) => {
            const cat = PLACE_CATEGORIES.find((c) => c.value === p.category);
            return (
              <Pressable
                key={p.id}
                style={styles.placeCard}
                onPress={() => router.push({ pathname: '/place', params: { id: p.id } })}>
                {p.photo_path ? (
                  <Image source={{ uri: photoUrl(p.photo_path) }} style={styles.placeThumb} />
                ) : (
                  <View style={[styles.placeThumb, styles.placeThumbEmpty]}>
                    <Text style={{ fontSize: 26 }}>📍</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{p.name}</Text>
                  <Text style={styles.meta}>
                    {cat ? t(cat.key) : p.category}
                    {p.address_text ? ` · ${p.address_text}` : ''}
                  </Text>
                  <Text style={styles.rating}>
                    {p.avg_rating !== null ? `★ ${p.avg_rating} (${p.review_count})` : t('noRatings')}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 10, marginBottom: 14 },
  primary: { backgroundColor: colors.forest, padding: 14, borderRadius: 14, alignItems: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  outline: {
    borderWidth: 2,
    borderColor: colors.forest,
    padding: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  outlineText: { color: colors.forest, fontSize: 15, fontWeight: '700' },
  search: {
    borderWidth: 1.5,
    borderColor: colors.sage,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    backgroundColor: '#fff',
    color: colors.text,
    marginBottom: 12,
  },
  tabs: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  tab: {
    flex: 1,
    padding: 10,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  tabOn: { backgroundColor: colors.forest, borderColor: colors.forest },
  tabText: { color: colors.text, fontWeight: '600' },
  tabTextOn: { color: '#fff' },
  offline: { color: colors.terracotta, fontWeight: '600', marginBottom: 10 },
  message: { color: colors.forest, fontWeight: '600', marginBottom: 10 },
  note: { color: colors.muted, lineHeight: 20 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: 14,
  },
  cardWaiting: { borderColor: colors.terracotta, padding: 14 },
  cardBody: { padding: 14 },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.forest },
  caption: { color: colors.text, lineHeight: 22, marginTop: 6 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 6 },
  waiting: { color: colors.terracotta, fontWeight: '700', marginBottom: 4 },
  err: { color: '#B3261E', fontSize: 12, marginTop: 4 },
  danger: { color: '#B3261E', fontWeight: '700', marginTop: 8 },
  rowActions: { flexDirection: 'row', gap: 22, marginTop: 10 },
  action: { color: colors.muted, fontWeight: '700', fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.sage,
    backgroundColor: '#fff',
  },
  chipText: { color: colors.text, fontSize: 13 },
  placeCard: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    marginBottom: 10,
  },
  placeThumb: { width: 72, height: 72, borderRadius: 12 },
  placeThumbEmpty: { backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  rating: { color: colors.terracotta, fontWeight: '700', marginTop: 4 },
});