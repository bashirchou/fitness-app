import { Modal, Pressable, StyleSheet } from 'react-native';
import { PhotoSource } from '../../data/photo';
import { colors, MAX_WIDTH } from '../../theme';
import { Button, Txt } from '../ui';

// The "Profile photo" menu that slides up over the Edit Profile screen.
export default function PhotoSheet({
  visible,
  hasPhoto,
  onClose,
  onPick,
  onRemove,
}: {
  visible: boolean;
  hasPhoto: boolean;
  onClose: () => void;
  onPick: (source: PhotoSource) => void;
  onRemove: () => void;
}) {
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      {/* tapping the dark area closes the sheet; tapping the sheet itself does not */}
      <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="Close photo menu">
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Txt style={styles.title}>Profile photo</Txt>
          <Button label="Take photo" style={styles.button} onPress={() => onPick('camera')} />
          <Button label="Choose from library" style={styles.button} onPress={() => onPick('library')} />
          {hasPhoto ? <Button label="Remove photo" variant="red" style={styles.button} onPress={onRemove} /> : null}
          <Pressable style={styles.cancel} onPress={onClose} accessibilityLabel="Cancel">
            <Txt style={styles.cancelText}>cancel</Txt>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopWidth: 4,
    borderTopColor: colors.banner,
    padding: 24,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  title: { fontSize: 32, textAlign: 'center', marginBottom: 16 },
  button: { marginBottom: 12 },
  cancel: { alignSelf: 'center', padding: 12 },
  cancelText: { color: colors.gray, fontSize: 26 },
});
