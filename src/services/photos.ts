import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking } from 'react-native';

/**
 * Photos are copied into the app's document directory and referenced by file name only.
 * iOS can move the app container between updates, so absolute URIs must never be stored.
 */
function photosDir(): Directory {
  const dir = new Directory(Paths.document, 'photos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function photoUri(fileName: string): string {
  return new File(photosDir(), fileName).uri;
}

const newPhotoName = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

/** Size of a stored photo in bytes, or null when the file is missing. */
export function photoSize(fileName: string): number | null {
  const file = new File(photosDir(), fileName);
  return file.exists ? file.size : null;
}

export function readPhoto(fileName: string): Promise<Uint8Array> {
  return new File(photosDir(), fileName).bytes();
}

/** Stores JPEG bytes under a new name and returns it. */
export async function writePhoto(bytes: Uint8Array): Promise<string> {
  const name = newPhotoName();
  const file = new File(photosDir(), name);
  file.create();
  await file.write(bytes);
  return name;
}

const MAX_EDGE = 2048;

/** Re-encodes to JPEG (also converts HEIC) and caps the long edge to keep storage small. */
async function importAsset(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_EDGE) {
    context.resize(asset.width >= asset.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });
  const name = newPhotoName();
  const temp = new File(saved.uri);
  await temp.copy(new File(photosDir(), name));
  if (temp.exists) temp.delete();
  return name;
}

/** Small JPEG as a data URI, for embedding into the PDF export. */
export async function thumbnailDataUri(fileName: string, width = 640): Promise<string | null> {
  const file = new File(photosDir(), fileName);
  if (!file.exists) return null;
  const image = await ImageManipulator.manipulate(file.uri).resize({ width }).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  return saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : null;
}

export function deletePhotoFile(fileName: string): void {
  const file = new File(photosDir(), fileName);
  if (file.exists) file.delete();
}

export function deleteAllPhotoFiles(): void {
  const dir = new Directory(Paths.document, 'photos');
  if (dir.exists) dir.delete();
}

function explainDenied(what: string) {
  Alert.alert(
    `${what} izni kapalı`,
    `${what} erişimini Ayarlar > TraveLog bölümünden açabilirsin.`,
    [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Ayarları Aç', onPress: () => void Linking.openSettings() },
    ],
  );
}

/** Opens the system photo picker. Returns imported file names (empty when cancelled). */
export async function pickFromLibrary(limit = 10): Promise<string[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true,
    quality: 0.85,
  });
  if (result.canceled) return [];
  return Promise.all(result.assets.map(importAsset));
}

/** Asks for camera access when needed, then opens the camera. */
export async function takePhoto(): Promise<string | null> {
  const current = await ImagePicker.getCameraPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) {
    granted = (await ImagePicker.requestCameraPermissionsAsync()).granted;
  }
  if (!granted) {
    explainDenied('Kamera');
    return null;
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 });
  if (result.canceled || result.assets.length === 0) return null;
  return importAsset(result.assets[0]);
}

export { explainDenied };
