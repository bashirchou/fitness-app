import React from 'react';
import {
  Image,
  KeyboardTypeOptions,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { BANNER_HEIGHT, FONT, MAX_WIDTH, colors } from '../../theme';

export function Txt({ style, ...rest }: React.ComponentProps<typeof Text>) {
  return <Text {...rest} style={[styles.text, style]} />;
}

export function Triangle({ dir, size = 14, color = colors.white }: { dir: 'left' | 'right' | 'down'; size?: number; color?: string }) {
  const clear = 'transparent';
  const shape: ViewStyle =
    dir === 'left'
      ? { borderTopWidth: size, borderBottomWidth: size, borderRightWidth: size * 1.4, borderTopColor: clear, borderBottomColor: clear, borderRightColor: color }
      : dir === 'right'
        ? { borderTopWidth: size, borderBottomWidth: size, borderLeftWidth: size * 1.4, borderTopColor: clear, borderBottomColor: clear, borderLeftColor: color }
        : { borderLeftWidth: size, borderRightWidth: size, borderTopWidth: size * 1.2, borderLeftColor: clear, borderRightColor: clear, borderTopColor: color };
  return <View style={[{ width: 0, height: 0, borderStyle: 'solid' }, shape]} />;
}

type ScreenProps = {
  title?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  banner?: number;
  scroll?: boolean;
  footer?: React.ReactNode;
  children?: React.ReactNode;
};

// Red banner + centered title + dark body. Every view is built on this.
export function Screen({ title, onBack, right, banner = BANNER_HEIGHT, scroll, footer, children }: ScreenProps) {
  return (
    <View style={styles.root}>
      <View style={[styles.banner, { height: banner }]}>
        <View style={[styles.inner, styles.bannerInner]}>
          {onBack ? (
            <Pressable onPress={onBack} hitSlop={16} accessibilityLabel="Back" style={styles.backHit}>
              <Triangle dir="left" size={16} />
            </Pressable>
          ) : (
            <View />
          )}
          {right}
        </View>
      </View>
      <View style={[styles.inner, styles.body]}>
        {title ? (
          <Txt numberOfLines={1} adjustsFontSizeToFit style={styles.title}>
            {title}
          </Txt>
        ) : null}
        {scroll ? (
          <ScrollView style={styles.flex} contentContainerStyle={styles.scrollContent}>
            {children}
          </ScrollView>
        ) : (
          <View style={styles.flex}>{children}</View>
        )}
        {footer}
      </View>
    </View>
  );
}

type Variant = 'light' | 'dark' | 'red';

export function Button({
  label,
  onPress,
  variant = 'light',
  disabled,
  loading,
  size = 26,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  disabled?: boolean;
  loading?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    light: { bg: colors.light, fg: colors.dark },
    dark: { bg: colors.dark, fg: colors.white },
    red: { bg: colors.red, fg: colors.white },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={off ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.button, { backgroundColor: palette.bg }, pressed && styles.pressed, off && styles.disabled, style]}
    >
      <Txt style={{ color: palette.fg, fontSize: size }}>{loading ? '...' : label}</Txt>
    </Pressable>
  );
}

export const BannerButton = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Button label={label} onPress={onPress} variant="dark" size={24} style={styles.bannerButton} />
);

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secure,
  keyboardType,
  error,
  editable = true,
  maxLength,
  style,
}: {
  label?: string;
  value: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: KeyboardTypeOptions;
  error?: string;
  editable?: boolean;
  maxLength?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.fieldWrap, style]}>
      {label ? <Txt style={styles.label}>{label}</Txt> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.gray}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        editable={editable}
        maxLength={maxLength}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={label ?? placeholder}
        style={[styles.input, !!error && styles.inputError]}
      />
      {error ? <Txt style={styles.error}>{error}</Txt> : null}
    </View>
  );
}

// Looks like a Field but opens something (dropdown, calendar) when pressed.
export function PickerField({ label, value, onPress, dropdown }: { label?: string; value: string; onPress: () => void; dropdown?: boolean }) {
  return (
    <View style={styles.fieldWrap}>
      {label ? <Txt style={styles.label}>{label}</Txt> : null}
      <Pressable onPress={onPress} accessibilityLabel={label} style={[styles.input, styles.pickerRow]}>
        <Txt style={styles.inputText}>{value}</Txt>
        {dropdown ? <Triangle dir="down" size={9} color={colors.dark} /> : null}
      </Pressable>
    </View>
  );
}

export function FilterChips({ options, selected, onSelect }: { options: string[]; selected: string; onSelect: (option: string) => void }) {
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onSelect(o)} style={[styles.chip, o === selected && styles.chipOn]} accessibilityLabel={`filter ${o}`}>
          <Txt style={[styles.chipText, o === selected && { color: colors.white }]}>{o}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

export function SegmentedControl({ options, selected, onSelect }: { options: string[]; selected: string; onSelect: (option: string) => void }) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onSelect(o)} style={[styles.segment, o === selected && styles.chipOn]} accessibilityLabel={o}>
          <Txt style={[styles.chipText, { fontSize: 26 }, o === selected && { color: colors.white }]}>{o}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

export function Avatar({ uri, size = 60 }: { uri?: string | null; size?: number }) {
  const circle = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={[styles.avatar, circle]}>
      {uri ? (
        <Image source={{ uri }} style={circle} />
      ) : (
        <>
          <View style={{ width: size * 0.3, height: size * 0.3, borderRadius: size * 0.15, backgroundColor: colors.gray, marginTop: size * 0.2 }} />
          <View style={{ width: size * 0.6, height: size * 0.3, borderTopLeftRadius: size * 0.3, borderTopRightRadius: size * 0.3, backgroundColor: colors.gray, marginTop: size * 0.05 }} />
        </>
      )}
    </View>
  );
}

export const Divider = () => <View style={styles.divider} />;

export function CalendarIcon() {
  return (
    <View style={styles.calIcon}>
      <View style={styles.calTop} />
      <View style={styles.calGrid}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={styles.calDot} />
        ))}
      </View>
    </View>
  );
}

// A tiny camera drawn from boxes (no image file), used as the "change photo" badge on your avatar.
export function CameraIcon({ size = 22 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size * 0.72, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.42, height: size * 0.42, borderRadius: size * 0.21, backgroundColor: colors.dark }} />
    </View>
  );
}

// Bottom-left: calendar button. Middle: page label. Bottom-right: pagination arrows.
export function BottomNav({
  onCalendarPress,
  onPrev,
  onNext,
  pageLabel,
  prevDisabled,
  nextDisabled,
}: {
  onCalendarPress: () => void;
  onPrev: () => void;
  onNext: () => void;
  pageLabel: string;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
}) {
  return (
    <View style={styles.bottomNav}>
      <Pressable onPress={onCalendarPress} accessibilityLabel="Calendar" style={[styles.navButton, { width: 70 }]}>
        <CalendarIcon />
      </Pressable>
      <Txt>{pageLabel}</Txt>
      <View style={styles.arrows}>
        <Pressable onPress={prevDisabled ? undefined : onPrev} accessibilityLabel="Previous page" style={[styles.navButton, { width: 65 }, prevDisabled && styles.disabled]}>
          <Triangle dir="left" size={13} color={colors.dark} />
        </Pressable>
        <Pressable onPress={nextDisabled ? undefined : onNext} accessibilityLabel="Next page" style={[styles.navButton, { width: 65 }, nextDisabled && styles.disabled]}>
          <Triangle dir="right" size={13} color={colors.dark} />
        </Pressable>
      </View>
    </View>
  );
}

// Shows loading / error / empty text, or nothing when there is content to render.
export function Status({ loading, error, empty, emptyText }: { loading?: boolean; error?: string; empty?: boolean; emptyText?: string }) {
  if (error) return <Txt style={styles.statusError}>{error}</Txt>;
  if (loading && empty) return <Txt style={styles.status}>loading...</Txt>;
  if (empty) return <Txt style={styles.status}>{emptyText ?? 'nothing here yet'}</Txt>;
  return null;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  banner: { backgroundColor: colors.banner, alignItems: 'center', justifyContent: 'center' },
  inner: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 28 },
  bannerInner: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backHit: { padding: 8 },
  body: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 24 },
  title: { fontSize: 52, textAlign: 'center', marginTop: 14, marginBottom: 16 },
  text: { fontFamily: FONT, fontSize: 28, color: colors.white },
  button: { minHeight: 50, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  bannerButton: { minHeight: 46, minWidth: 100 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  fieldWrap: { marginBottom: 16 },
  label: { fontSize: 24, marginBottom: 4 },
  input: { backgroundColor: colors.light, minHeight: 50, paddingHorizontal: 14, fontFamily: FONT, fontSize: 28, color: colors.dark },
  inputText: { fontSize: 28, color: colors.dark },
  inputError: { borderWidth: 2, borderColor: colors.red },
  pickerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  error: { color: colors.red, fontSize: 22, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { backgroundColor: colors.light, minHeight: 42, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.red },
  chipText: { color: colors.dark, fontSize: 24 },
  segmented: { flexDirection: 'row', gap: 8 },
  segment: { flex: 1, backgroundColor: colors.light, minHeight: 58, alignItems: 'center', justifyContent: 'center' },
  avatar: { backgroundColor: colors.light, borderWidth: 3, borderColor: colors.dark, alignItems: 'center', overflow: 'hidden' },
  divider: { height: 3, backgroundColor: colors.divider, alignSelf: 'stretch' },
  calIcon: { width: 40, height: 34, borderWidth: 3, borderColor: colors.dark },
  calTop: { height: 9, backgroundColor: colors.dark },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 3, paddingTop: 3, gap: 3 },
  calDot: { width: 7, height: 5, backgroundColor: colors.dark },
  bottomNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 18 },
  navButton: { height: 56, backgroundColor: colors.light, alignItems: 'center', justifyContent: 'center' },
  arrows: { flexDirection: 'row', gap: 10 },
  status: { color: colors.gray, fontSize: 24, textAlign: 'center', marginTop: 20 },
  statusError: { color: colors.red, fontSize: 24, textAlign: 'center', marginTop: 20 },
});
