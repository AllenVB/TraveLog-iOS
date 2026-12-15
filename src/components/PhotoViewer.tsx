import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { photoUri } from '@/services/photos';
import { GlassButton } from './GlassButton';

type Props = { photos: string[]; start: number; onClose: () => void };

/** Full-screen photos: swipe between them, pinch to zoom (iOS). */
export function PhotoViewer({ photos, start, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(start);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: start * width, y: 0 }}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        >
          {photos.map((p) => (
            <ScrollView
              key={p}
              style={{ width, height }}
              contentContainerStyle={styles.page}
              maximumZoomScale={4}
              minimumZoomScale={1}
              centerContent
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
            >
              <Image source={{ uri: photoUri(p) }} style={{ width, height }} contentFit="contain" />
            </ScrollView>
          ))}
        </ScrollView>
        <View style={[styles.top, { top: insets.top + 6 }]} pointerEvents="box-none">
          <GlassButton icon="xmark" label="Kapat" variant="clear" color="#fff" onPress={onClose} />
          {photos.length > 1 ? (
            <Text style={styles.counter}>
              {index + 1} / {photos.length}
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  page: { alignItems: 'center', justifyContent: 'center' },
  top: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
