# ShareYourMomentsApp 💕

A web application for special occasions where guests can share photos, videos, voice messages, and text messages. Perfect for engagements, weddings, and other memorable events.

## ✨ Features

- 📸 **Photo Sharing**: Upload and share photos
- 🎥 **Video Messages**: Record and share video messages
- 🎤 **Voice Messages**: Record audio messages
- 💬 **Text Messages**: Send written messages
- ☁️ **Cloud Storage**: All content stored securely in Firebase
- 📱 **Mobile Responsive**: Works on phones, tablets, and desktops

## 🚀 Setup

### 1. Clone the Repository
```bash
git clone https://github.com/[your-username]/ShareYourMomentsApp.git
cd ShareYourMomentsApp
```

### 2. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project
3. Enable **Authentication** (Anonymous sign-in)
4. Enable **Firestore Database** (test mode)
5. Enable **Storage** (test mode)
6. Get your config from Project Settings > General > Your apps

### 3. Configure Firebase

Update `firebase.js` with your Firebase config:

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 4. Install Dependencies and Run

```bash
npm install
npm start
```

The app will open in your browser automatically.

## 🎯 Deployment

- **Netlify**: Connect your GitHub repo for automatic deployment
- **Firebase Hosting**: `firebase deploy`

---

Made with ❤️ for special moments
