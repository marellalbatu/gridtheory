// Replace with your Firebase project's config from Project Settings
const firebaseConfig = {
    apiKey: "AIzaSyBB1B1cIh5pX0mueoF-_ydaeyb0_p7zu5o",
    authDomain: "grid-theory.firebaseapp.com",
    projectId: "grid-theory",
    storageBucket: "grid-theory.firebasestorage.app",
    messagingSenderId: "22467104468",
    appId: "1:22467104468:web:26ad3d84b673dbeca17541",
    measurementId: "G-JEBWV7BV68"
  };

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const firestore = firebase.firestore();
const storage = firebase.storage();

// Scopes all collections and documents to the logged-in company's UID
function makeDatabase(uid) {
  const root = firestore.collection('companies').doc(uid);
  return {
    doc: path => {
      // path format: "meta/brand" -> subcollection "meta", doc "brand"
      const [col, id] = path.split('/');
      return root.collection(col).doc(id);
    },
    collection: name => root.collection(name)
  };
}

// Resizes photos client-side for fast loading, then uploads to Firebase Cloud Storage
function makePhotoStore(uid) {
  return {
    async upload(file) {
      const img = await createImageBitmap(file);
      const scale = Math.min(1, 1080 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.82));
      const fileName = `companies/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
      const ref = storage.ref(fileName);
      await ref.put(blob);
      const url = await ref.getDownloadURL();
      return { id: url, url };
    }
  };
}
