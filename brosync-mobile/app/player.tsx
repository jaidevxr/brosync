import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, SafeAreaView, Dimensions } from 'react-native';
import { ChevronDown, Play, Pause, SkipBack, SkipForward, Repeat, Shuffle } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');

export default function PlayerScreen() {
  const router = useRouter();
  const [isPlaying, setIsPlaying] = useState(false);
  
  // Reanimated values for rotating reels
  const rotation = useSharedValue(0);

  const togglePlay = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!isPlaying) {
      rotation.value = withRepeat(
        withTiming(rotation.value + 360, { duration: 3000, easing: Easing.linear }),
        -1, // infinite
        false
      );
    } else {
      // Stop the rotation roughly where it is
      rotation.value = rotation.value; 
    }
    setIsPlaying(!isPlaying);
  };

  const animatedReelStyle = useAnimatedStyle(() => {
    return { transform: [{ rotate: `${rotation.value}deg` }] };
  });

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <ChevronDown color="#fff" size={32} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>CASSETTE MODE</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Luxury Cassette Deck */}
      <View style={styles.cassetteContainer}>
        <View style={styles.cassetteTape}>
          <View style={styles.tapeLabel}>
            <Text style={styles.tapeBrand}>BROSYNC C-90</Text>
            
            {/* The transparent window */}
            <View style={styles.tapeWindow}>
              <View style={styles.tapeReels}>
                
                {/* Left Reel */}
                <Animated.View style={[styles.reel, animatedReelStyle]}>
                  <View style={styles.spokeHorizontal} />
                  <View style={styles.spokeVertical} />
                  <View style={styles.spokeDiagonal1} />
                  <View style={styles.spokeDiagonal2} />
                  <View style={styles.reelCenter} />
                </Animated.View>

                {/* Right Reel */}
                <Animated.View style={[styles.reel, animatedReelStyle]}>
                  <View style={styles.spokeHorizontal} />
                  <View style={styles.spokeVertical} />
                  <View style={styles.spokeDiagonal1} />
                  <View style={styles.spokeDiagonal2} />
                  <View style={styles.reelCenter} />
                </Animated.View>
                
              </View>
            </View>
          </View>
          
          {/* Screws */}
          <View style={[styles.screw, { top: 8, left: 8 }]} />
          <View style={[styles.screw, { top: 8, right: 8 }]} />
          <View style={[styles.screw, { bottom: 8, left: 8 }]} />
          <View style={[styles.screw, { bottom: 8, right: 8 }]} />
        </View>
      </View>

      {/* Track Info */}
      <View style={styles.trackInfo}>
        <Text style={styles.title}>Starboy</Text>
        <Text style={styles.artist}>The Weeknd, Daft Punk</Text>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: '45%' }]} />
          <View style={[styles.progressThumb, { left: '45%' }]} />
        </View>
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>1:42</Text>
          <Text style={styles.timeText}>3:50</Text>
        </View>
      </View>

      {/* Controls */}
      <View style={styles.controlsRow}>
        <TouchableOpacity onPress={() => Haptics.selectionAsync()} style={styles.iconBtn}>
          <Shuffle color="#888" size={24} />
        </TouchableOpacity>
        
        <TouchableOpacity onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)} style={styles.iconBtn}>
          <SkipBack color="#fff" size={36} fill="#fff" />
        </TouchableOpacity>
        
        <TouchableOpacity onPress={togglePlay} style={styles.playButton}>
          {isPlaying ? <Pause color="#fff" size={32} fill="#fff" /> : <Play color="#fff" size={32} fill="#fff" />}
        </TouchableOpacity>
        
        <TouchableOpacity onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)} style={styles.iconBtn}>
          <SkipForward color="#fff" size={36} fill="#fff" />
        </TouchableOpacity>
        
        <TouchableOpacity onPress={() => Haptics.selectionAsync()} style={styles.iconBtn}>
          <Repeat color="#888" size={24} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', justifyContent: 'space-between', paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20 },
  headerTitle: { color: '#888', fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  iconBtn: { padding: 10 },
  
  cassetteContainer: { alignItems: 'center', marginVertical: 30 },
  cassetteTape: {
    width: width * 0.85,
    height: (width * 0.85) * 0.63,
    backgroundColor: '#242424',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#333',
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 20,
  },
  tapeLabel: {
    flex: 1,
    backgroundColor: '#e0e0e0',
    borderRadius: 6,
    alignItems: 'center',
    paddingTop: 10,
    borderWidth: 1,
    borderColor: '#999',
  },
  tapeBrand: {
    color: '#d35400',
    fontWeight: '900',
    fontSize: 16,
    letterSpacing: 1,
    marginBottom: 15,
  },
  tapeWindow: {
    width: '60%',
    height: 60,
    backgroundColor: '#0a0a0a',
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#555',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  tapeReels: { flexDirection: 'row', gap: 30 },
  reel: {
    width: 44,
    height: 44,
    backgroundColor: '#fff',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#ddd',
    justifyContent: 'center',
    alignItems: 'center',
  },
  spokeHorizontal: { position: 'absolute', width: '100%', height: 4, backgroundColor: '#e0e0e0' },
  spokeVertical: { position: 'absolute', height: '100%', width: 4, backgroundColor: '#e0e0e0' },
  spokeDiagonal1: { position: 'absolute', width: '100%', height: 4, backgroundColor: '#e0e0e0', transform: [{ rotate: '45deg' }] },
  spokeDiagonal2: { position: 'absolute', width: '100%', height: 4, backgroundColor: '#e0e0e0', transform: [{ rotate: '-45deg' }] },
  reelCenter: { width: 14, height: 14, backgroundColor: '#222', borderRadius: 7, zIndex: 2 },
  screw: {
    position: 'absolute',
    width: 8,
    height: 8,
    backgroundColor: '#555',
    borderRadius: 4,
  },
  
  trackInfo: { paddingHorizontal: 30, marginBottom: 20 },
  title: { color: '#fff', fontSize: 24, fontWeight: 'bold', marginBottom: 5 },
  artist: { color: '#888', fontSize: 16 },
  
  progressContainer: { paddingHorizontal: 30, marginBottom: 30 },
  progressBarBg: { height: 4, backgroundColor: '#333', borderRadius: 2, position: 'relative', marginBottom: 10 },
  progressBarFill: { height: 4, backgroundColor: '#fff', borderRadius: 2, position: 'absolute', left: 0 },
  progressThumb: { width: 12, height: 12, backgroundColor: '#fff', borderRadius: 6, position: 'absolute', top: -4, marginLeft: -6 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  timeText: { color: '#888', fontSize: 12 },
  
  controlsRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingHorizontal: 20 },
  playButton: {
    width: 70,
    height: 70,
    backgroundColor: '#d35400',
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#d35400',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
  }
});
