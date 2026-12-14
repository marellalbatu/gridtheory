// Replace with your Firebase project's config from Project Settings
const firebaseConfig = {
  apiKey: "paste-your-real-api-key-here",
  authDomain: "paste-your-real-auth-domain-here",
  projectId: "paste-your-real-project-id-here",
  storageBucket: "paste-your-real-storage-bucket-here",
  messagingSenderId: "paste-your-real-sender-id-here",
  appId: "paste-your-real-app-id-here"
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
