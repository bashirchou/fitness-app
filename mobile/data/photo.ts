import { Platform } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type PhotoSource = 'camera' | 'library';

const SIZE = 400; // profile pictures are small circles, so 400 px is plenty and keeps uploads tiny

// Lets the person take or choose a photo, crops it to a centred square, shrinks it to 400 px and saves it
// as a JPEG. Returns the new file's address, or null if they cancelled.
export async function pickSquarePhoto(source: PhotoSource): Promise<string | null> {
  // Phones ask for camera permission; browsers ask for it themselves. The photo library needs none.
  if (source === 'camera' && Platform.OS !== 'web') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera permission is needed to take a photo');
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.9,
  };
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;

  const { uri, width, height } = result.assets[0];
  const side = Math.min(width, height);
  const out = await ImageManipulator.manipulateAsync(
    uri,
    [
      { crop: { originX: Math.floor((width - side) / 2), originY: Math.floor((height - side) / 2), width: side, height: side } },
      { resize: { width: SIZE, height: SIZE } },
    ],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
  );
  return out.uri;
}
