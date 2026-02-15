// Firebase Configuration
// Replace with your own Firebase config
const firebaseConfig = {
    apiKey: "AIzaSyCMNEltmD3TZuVDpYnkkPDwFGIgbPoC_CA",
    authDomain: "saylani-hub.firebaseapp.com",
    projectId: "saylani-hub",
    storageBucket: "saylani-hub.appspot.com",
    messagingSenderId: "123456789012",
    appId: "1:123456789012:web:abc123def456"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Initialize services
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// Enable persistence for offline support
db.enablePersistence()
    .catch((err) => {
        if (err.code == 'failed-precondition') {
            console.log('Multiple tabs open, persistence disabled');
        } else if (err.code == 'unimplemented') {
            console.log('Browser doesn\'t support persistence');
        }
    });

// Export for use in other files
window.auth = auth;
window.db = db;
window.storage = storage;