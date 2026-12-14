// Replace with your Firebase project's config from Project Settings
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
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
