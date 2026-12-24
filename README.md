# 🥚 Egg Business Pro (EggBiz Pro)

A high-performance, offline-first **Progressive Web App (PWA)** designed for egg retail, distribution, and inventory management. Powered by **Firebase** (Firestore & Auth) and **IndexedDB**, it provides role-based access, FIFO (First-In, First-Out) cost accounting, real-time Profit & Loss reporting in Nigerian Naira (₦), and background offline synchronization.

---

## 🚀 Key Features

### 🔐 Authentication & Role-Based Access Control (RBAC)
* **Pre-seeded Admin Account:** Public self-registration is disabled for maximum security.
* **Granular Permissions:**
  * **Admin:** Full access across all branches, accounts, pricing configuration, user management, cash adjustments, and company-wide financial reports.
  * **Manager:** Access to branch sales, inventory additions, price viewing/updating, and team performance reports.
  * **Sales:** Streamlined POS interface to record crate and piece sales, view personal sales history, and track individual performance. Read-only price display.

### 📦 Inventory & FIFO Cost Accounting
* **Flexible Unit Tracking:** Real-time stock tracked across both **crates** and **pieces** (e.g., 30 pieces per crate).
* **True FIFO Valuation:** Calculates Cost of Goods Sold (COGS) based on the exact purchase cost layer of the eggs sold, preventing profit distortion from fluctuating supply prices.
* **Immutable Stock Logs:** Every stock addition records purchase cost, quantity, timestamp, and the responsible user.

### 💰 Cash & Expense Management
* **Dual Cash Ledgers:** Dedicated tracking for **Cash at Hand** and **Cash in Wallet / Bank Account**.
* **Automated Ledger Updates:** Recording sales instantly updates the appropriate cash ledger according to customer payment method.
* **Expense Recording:** Log operational expenses that immediately impact cash balances and net profit margins.

### 📊 Real-Time Financial Reports & Analytics
* **Profit & Loss Statements:** Instant calculation of:
  $$\text{Net Profit} = \text{Total Revenue} - (\text{FIFO COGS} + \text{Expenses})$$
* **Visual Dashboards:** Built-in **Chart.js** visualizations for revenue trends, inventory levels, and top-selling sales reps.
* **Date Range Filters:** Analyze performance across Daily, Weekly, Monthly, or Custom date intervals.
* **Export Options:** Ready-to-use CSV and PDF statement generation.

### 📱 Offline-First PWA Capabilities
* **Full Offline Operation:** Record sales and stock purchases seamlessly with no internet connection.
* **Dexie (IndexedDB) Storage:** Queues transactions locally with timestamps and unique transaction IDs.
* **Automatic Background Sync:** Automatically detects restored connectivity, synchronizes pending transactions with Firestore, and resolves any data conflicts.
* **Installable App:** Progressive Web App with service worker caching, installable on mobile devices (Android/iOS) and desktop browsers.

---

## 🛠️ Tech Stack

* **Frontend:** Vanilla JavaScript (Modular ES6+ architecture), HTML5, Modern CSS3
* **Libraries:** Chart.js, Dexie.js (IndexedDB wrapper), Toastr, FontAwesome, date-fns
* **Backend & Cloud:** Google Firebase (Firestore Database, Firebase Authentication, Firebase Hosting)
* **Offline / PWA:** Service Worker (Cache Storage API), Web App Manifest
* **Build / Dev Server:** Vite

---

## 📁 Project Structure

```text
EggBusinessPWA/
├── public/
│   ├── index.html                 # Main Single Page Application shell
│   ├── manifest.json              # PWA Web App Manifest
│   ├── service-worker.js          # Service Worker for offline asset caching
│   ├── create_admin.html          # Web utility to create default admin & initial data
│   └── src/
│       ├── css/                   # Custom stylesheets
│       └── js/
│           ├── app.js             # Application bootstrap & event orchestration
│           ├── auth.js            # Firebase authentication & session state
│           ├── database.js        # Firestore operations & data listeners
│           ├── firebase-config.js # Firebase client configuration
│           ├── offline-sync.js    # IndexedDB queue & background sync engine
│           ├── ui.js              # DOM updates, modals, alerts & toasts
│           └── modules/           # Feature modules
│               ├── cash.js        # Cash accounts, ledgers & expenses
│               ├── inventory.js   # Stock replenishment & FIFO layer deduction
│               ├── reports.js     # P&L calculations, aggregations & charts
│               └── settings.js    # Business settings (prices, crate sizing)
├── scripts/
│   ├── initialize-database.js     # Node.js Firebase Admin SDK initialization script
│   └── service-account-key.json   # (Optional) Service account credentials for Admin SDK
├── tests/
│   └── profit-calculations.test.js# Automated test suite for FIFO & profit math
├── firebase.json                  # Firebase Hosting and Firestore configuration
├── firestore.rules                # Firestore security rules enforcing RBAC
├── firestore.indexes.json         # Composite indexes for queries & filtering
└── package.json                   # Project dependencies and npm scripts
```

---

## ⚙️ Installation & Setup

### 1. Prerequisites
* [Node.js](https://nodejs.org/) (version 16 or higher)
* [Firebase CLI](https://firebase.google.com/docs/cli) installed globally:
  ```bash
  npm install -g firebase-tools
  ```

### 2. Clone the Repository
```bash
git clone https://github.com/avistech100/egg-biz-pro-pwa.git
cd egg-biz-pro-pwa
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Firebase Configuration
Open `public/src/js/firebase-config.js` and update it with your project credentials from the [Firebase Console](https://console.firebase.google.com/):

```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
```

### 5. Initialize the Database & Seed Admin
You can initialize the database using either of the following methods:

#### Option A: Via Web Browser (Easiest)
1. Serve the project or open `public/create_admin.html` in your browser.
2. Enter your desired Admin Email and Password, then click **Create Admin**.
3. This creates the Firebase Auth user, initializes user claims, sets up the default cash accounts, and configures base pricing.

#### Option B: Via Firebase Admin SDK (Node.js)
1. Place your Firebase Service Account JSON key inside `scripts/service-account-key.json`.
2. Run the initialization script:
   ```bash
   node scripts/initialize-database.js
   ```

### 6. Deploy Security Rules & Indexes
Ensure strict RBAC and fast queries by deploying the Firestore rules and indexes:
```bash
firebase login
firebase use YOUR_PROJECT_ID
firebase deploy --only firestore:rules,firestore:indexes
```

---

## 💻 Running the Application

### Local Development Server
To launch Vite's hot-reloading development server:
```bash
npm run dev
```
Navigate to `http://localhost:5173` (or the URL printed in your terminal).

### Testing Offline Functionality
1. Open DevTools in Chrome/Edge (`F12`).
2. Go to the **Network** or **Application** tab and tick **Offline**.
3. Record a sale or add stock — notice the instant UI update and offline queue toast.
4. Switch back to **Online** — the queue will automatically synchronize with Firestore.

### Running Unit Tests
To verify the FIFO inventory math and profit calculation engine:
```bash
node tests/profit-calculations.test.js
```

---

## 🚀 Deployment to Firebase Hosting

Build and deploy directly to Google Firebase Hosting:
```bash
# Build the application
npm run build

# Deploy to Firebase
npm run deploy
```
Your app will be live at `https://<YOUR_PROJECT_ID>.web.app`.

---

## 🛡️ Security & Privacy

* **Zero Public Sign-ups:** Unauthenticated users cannot create accounts.
* **Server-Side Authorization:** Firestore rules (`firestore.rules`) strictly enforce permissions so sales roles cannot tamper with pricing or read unauthorized financial ledgers.
* **Audited Transactions:** Every sale, stock batch, and cash transfer is permanently timestamped with the acting user's ID.

---
<img width="1366" height="768" alt="image" src="https://github.com/user-attachments/assets/bb1901fe-963c-4c4d-b21c-9f182031535e" />


## 📄 License
This project is licensed under the [MIT License](LICENSE).
