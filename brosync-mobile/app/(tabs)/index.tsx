import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity, SafeAreaView } from 'react-native';
import { Play } from 'lucide-react-native';
import { useRouter } from 'expo-router';

export default function HomeScreen() {
  const router = useRouter();

  const recentlyPlayed = [
    { id: '1', title: 'Midnight City', artist: 'M83', image: 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=500&q=80' },
    { id: '2', title: 'Starboy', artist: 'The Weeknd', image: 'https://images.unsplash.com/photo-1493225457124-a1a2a5f5f9af?w=500&q=80' },
    { id: '3', title: 'Get Lucky', artist: 'Daft Punk', image: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&q=80' },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        
        <View style={styles.header}>
          <Text style={styles.greeting}>Good Evening</Text>
        </View>

        {/* RECENTLY PLAYED GRID */}
        <View style={styles.gridContainer}>
          {recentlyPlayed.map((item) => (
            <TouchableOpacity 
              key={item.id} 
              style={styles.gridItem}
              onPress={() => router.push('/player')}
            >
              <Image source={{ uri: item.image }} style={styles.gridImage} />
              <Text style={styles.gridText}>{item.title}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* VIBE MIXES */}
        <Text style={styles.sectionTitle}>Vibe Mixes</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
          {recentlyPlayed.map((item, index) => (
            <TouchableOpacity key={index} style={styles.mixCard} onPress={() => router.push('/player')}>
              <Image source={{ uri: item.image }} style={styles.mixImage} />
              <View style={styles.playButton}>
                <Play size={20} color="#fff" fill="#fff" />
              </View>
              <Text style={styles.mixTitle}>{item.artist} Mix</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        
        {/* PADDING FOR BOTTOM NAV */}
        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#121212' },
  container: { flex: 1 },
  content: { padding: 20 },
  header: { marginBottom: 24, marginTop: 10 },
  greeting: { fontSize: 28, fontWeight: 'bold', color: '#fff', letterSpacing: 0.5 },
  
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 30 },
  gridItem: {
    width: '48%',
    backgroundColor: '#1f1f1f',
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#333',
  },
  gridImage: { width: 56, height: 56 },
  gridText: { color: '#fff', fontWeight: '600', marginLeft: 10, flex: 1, fontSize: 13 },
  
  sectionTitle: { fontSize: 22, fontWeight: 'bold', color: '#fff', marginBottom: 16 },
  horizontalScroll: { overflow: 'visible' },
  
  mixCard: { width: 150, marginRight: 16 },
  mixImage: { width: 150, height: 150, borderRadius: 12, marginBottom: 10 },
  mixTitle: { color: '#e0e0e0', fontWeight: '500', fontSize: 14 },
  
  playButton: {
    position: 'absolute',
    right: 10,
    bottom: 35,
    backgroundColor: '#d35400',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 5,
    elevation: 8,
  }
});
