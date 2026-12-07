import { useState } from 'react';
import {
    Modal,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CAMINO_ROUTES } from '../data/camino';
import { useLanguage } from '../i18n';
import { colors } from '../theme';

type Props = { value: string; onChange: (value: string) => void };

export default function CaminoPicker({ value, onChange }: Props) {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [routeName, setRouteName] = useState<string | null>(null);
  const [custom, setCustom] = useState(false);
  const [town, setTown] = useState('');
  const route = CAMINO_ROUTES.find((r) => r.name === routeName);

  function close() {
    setOpen(false);
    setRouteName(null);
    setCustom(false);
    setTown('');
  }
  function pick(v: string) {
    onChange(v);
    close();
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{t('caminoLocation')}</Text>
      <Pressable style={styles.button} onPress={() => setOpen(true)}>
        <Text style={value ? styles.value : styles.placeholder}>
          📍 {value || t('chooseCaminoPlace')}
        </Text>
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <View
          style={[
            styles.modal,
            { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 },
          ]}>
          <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>{route ? route.name : t('chooseRouteTitle')}</Text>

            {!route ? (
              <>
                {CAMINO_ROUTES.map((r) => (
                  <Pressable key={r.id} style={styles.row} onPress={() => setRouteName(r.name)}>
                    <Text style={styles.rowText}>{r.name}</Text>
                  </Pressable>
                ))}
                <Pressable style={styles.row} onPress={() => pick(t('routeOther'))}>
                  <Text style={styles.rowText}>{t('routeOther')}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Pressable style={styles.row} onPress={() => pick(route.name)}>
                  <Text style={styles.rowText}>{t('wholeRoute')}</Text>
                </Pressable>
                {route.cities.map((c) => (
                  <Pressable
                    key={c}
                    style={styles.row}
                    onPress={() => pick(`${route.name} · ${c}`)}>
                    <Text style={styles.rowText}>{c}</Text>
                  </Pressable>
                ))}

                <Pressable style={styles.row} onPress={() => setCustom(true)}>
                  <Text style={styles.rowText}>{t('somewhereElse')}</Text>
                </Pressable>
                {custom ? (
                  <>
                    <TextInput
                      value={town}
                      onChangeText={setTown}
                      placeholder={t('otherTownPlaceholder')}
                      placeholderTextColor={colors.muted}
                      maxLength={30}
                      style={styles.input}
                    />
                    <Pressable
                      style={[styles.primary, town.trim().length < 2 && { opacity: 0.5 }]}
                      disabled={town.trim().length < 2}
                      onPress={() => pick(`${route.name} · ${town.trim()}`)}>
                      <Text style={styles.primaryText}>{t('useThisPlace')}</Text>
                    </Pressable>
                  </>
                ) : null}

                <Pressable
                  style={styles.link}
                  onPress={() => {
                    setRouteName(null);
                    setCustom(false);
                    setTown('');
                  }}>
                  <Text style={styles.linkText}>← {t('back')}</Text>
                </Pressable>
              </>
            )}

            {value ? (
              <Pressable style={styles.link} onPress={() => pick('')}>
                <Text style={[styles.linkText, { color: '#B3261E' }]}>{t('clearChoice')}</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.link} onPress={close}>
              <Text style={styles.linkText}>{t('closeBtn')}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 6 },
  button: {
    borderWidth: 1.5,
    borderColor: colors.sage,
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#fff',
  },
  value: { color: colors.text, fontSize: 16 },
  placeholder: { color: colors.muted, fontSize: 16 },
  modal: { flex: 1, backgroundColor: colors.cream },
  title: { fontSize: 26, fontWeight: '800', color: colors.forest, marginBottom: 14 },
  row: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 10,
  },
  rowText: { fontSize: 17, color: colors.text, fontWeight: '600' },
  input: {
    borderWidth: 1.5,
    borderColor: colors.sage,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    backgroundColor: '#fff',
    color: colors.text,
    marginBottom: 10,
  },
  primary: {
    backgroundColor: colors.forest,
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  link: { alignItems: 'center', padding: 14 },
  linkText: { color: colors.terracotta, fontWeight: '700', fontSize: 16 },
});