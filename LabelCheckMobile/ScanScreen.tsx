// LabelCheckMobile/ScanScreen.tsx
import React, { useState } from 'react';
import { View, Button, Image, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { launchCamera, launchImageLibrary, Asset } from 'react-native-image-picker';

export default function ScanScreen() {
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const selectPhoto = () => {
    launchImageLibrary({ mediaType: 'photo' }, (resp) => {
      const asset: Asset | undefined = resp.assets?.[0];
      if (asset?.uri) {
        setPhotoUri(asset.uri);
        setResult(null);
      }
    });
  };

  const takePhoto = () => {
    launchCamera({ mediaType: 'photo' }, (resp) => {
      const asset: Asset | undefined = resp.assets?.[0];
      if (asset?.uri) {
        setPhotoUri(asset.uri);
        setResult(null);
      }
    });
  };

  const uploadAndScan = async () => {
    if (!photoUri) return;
    setLoading(true);

    const form = new FormData();
    form.append('labelImage', {
      uri: photoUri,
      name: 'label.jpg',
      type: 'image/jpeg',
    } as any);

    try {
      const res = await fetch('http://192.168.1.2:3000/scan', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      setResult(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      setResult({ error: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Button title="Select Photo" onPress={selectPhoto} />
      <Button title="Take Photo" onPress={takePhoto} />
      {photoUri && <Image source={{ uri: photoUri }} style={styles.image} />}
      <Button title="Scan Label" onPress={uploadAndScan} disabled={!photoUri || loading} />

      {loading && <ActivityIndicator size="large" style={styles.spinner} />}

      {result && (
        <View style={styles.result}>
          {'error' in result && <Text>Error: {result.error}</Text>}
          {!('error' in result) && (
            <>
              <Text>Total Carb: {result.totalCarb} g — {result.detail.totalCarb === 'GREEN' ? '✅' : '❌'}</Text>
              <Text>Sodium: {result.sodium} mg — {result.detail.sodium === 'GREEN' ? '✅' : '❌'}</Text>
              <Text>Saturated Fat: {result.satFat} g — {result.detail.satFat === 'GREEN' ? '✅' : '❌'}</Text>
              <Text>Trans Fat: {result.transFat} g — {result.detail.transFat === 'GREEN' ? '✅' : '❌'}</Text>
              <Text>Category: {result.category}</Text>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  image: { width: '100%', height: 200, marginVertical: 16 },
  spinner: { margin: 20 },
  result: { marginTop: 24 },
});
