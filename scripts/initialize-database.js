// This script should be run once to initialize the database
// Run: node scripts/initialize-database.js

const admin = require('firebase-admin');
const serviceAccount = require('./service-account-key.json'); // You need to download this from Firebase

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function initializeDatabase() {
  try {
    console.log('Starting database initialization...');
    
    // Create admin user in Firebase Auth (this should be done in Firebase Console)
    console.log('Note: Create admin user in Firebase Console with email: admin@eggbiz.com');
    
    // Initialize cash for main branch
    await db.collection('cash').doc('main').set({
      cashAtHand: 10000,
      cashInAccount: 50000,
      branch: 'main',
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
      lastReconciled: admin.firestore.FieldValue.serverTimestamp()
    });
    
    console.log('Cash initialized for main branch');
    
    // Initialize default inventory
    const defaultInventory = [
      {
        eggType: 'standard',
        eggName: 'Standard Grade A',
        crates: 100,
        pieces: 0,
        pricePerCrate: 300,
        branch: 'main',
        lastUpdated: admin.firestore.FieldValue.serverTimestamp()
      },
      {
        eggType: 'premium',
        eggName: 'Premium Grade AA',
        crates: 50,
        pieces: 0,
        pricePerCrate: 350,
        branch: 'main',
        lastUpdated: admin.firestore.FieldValue.serverTimestamp()
      },
      {
        eggType: 'organic',
        eggName: 'Organic Free-range',
        crates: 30,
        pieces: 0,
        pricePerCrate: 400,
        branch: 'main',
        lastUpdated: admin.firestore.FieldValue.serverTimestamp()
      }
    ];
    
    for (const item of defaultInventory) {
      await db.collection('inventory').add(item);
    }
    
    console.log('Default inventory initialized');
    
    // Initialize settings
    await db.collection('settings').doc('general').set({
      businessName: 'Egg Business Pro',
      defaultBranch: 'main',
      currency: 'INR',
      piecesPerCrate: 30,
      lowStockThreshold: 10,
      themeColor: '#FFD700',
      enableDarkMode: false,
      autoBackup: false,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    await db.collection('settings').doc('notifications').set({
      enablePush: true,
      enableEmail: true,
      notifyLowStock: true,
      notifyDebtDue: true,
      notifyNewSale: true,
      notifyNewCustomer: true,
      notifyDailyReport: true,
      dailyReportTime: '18:00',
      debtReminderDays: 3,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    await db.collection('settings').doc('security').set({
      minPasswordLength: 8,
      requireUppercase: true,
      requireLowercase: true,
      requireNumbers: true,
      requireSpecialChars: false,
      sessionTimeout: 30,
      allowMultipleSessions: true,
      maxLoginAttempts: 5,
      lockoutDuration: 15,
      enable2FA: false,
      encryptSensitiveData: true,
      logAllActivities: true,
      dataRetentionPeriod: 365,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    console.log('Settings initialized');
    
    // Create sample customers
    const sampleCustomers = [
      {
        name: 'Restaurant A',
        phone: '9876543210',
        email: 'restaurant@example.com',
        customerType: 'restaurant',
        creditLimit: 10000,
        currentDebt: 0,
        totalPurchases: 0,
        totalSpent: 0,
        active: true,
        branch: 'main',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      },
      {
        name: 'Hotel B',
        phone: '9876543211',
        email: 'hotel@example.com',
        customerType: 'hotel',
        creditLimit: 20000,
        currentDebt: 0,
        totalPurchases: 0,
        totalSpent: 0,
        active: true,
        branch: 'main',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      },
      {
        name: 'Retail Customer',
        phone: '9876543212',
        email: 'retail@example.com',
        customerType: 'retail',
        creditLimit: 5000,
        currentDebt: 0,
        totalPurchases: 0,
        totalSpent: 0,
        active: true,
        branch: 'main',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      }
    ];
    
    for (const customer of sampleCustomers) {
      await db.collection('customers').add(customer);
    }
    
    console.log('Sample customers created');
    
    // Create sample suppliers
    const sampleSuppliers = [
      {
        name: 'Fresh Egg Farms',
        phone: '9876543201',
        type: 'egg_supplier',
        currentCredit: 0,
        totalPurchases: 0,
        active: true,
        branch: 'main',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      },
      {
        name: 'Organic Egg Co.',
        phone: '9876543202',
        type: 'egg_supplier',
        currentCredit: 0,
        totalPurchases: 0,
        active: true,
        branch: 'main',
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      }
    ];
    
    for (const supplier of sampleSuppliers) {
      await db.collection('suppliers').add(supplier);
    }
    
    console.log('Sample suppliers created');
    
    console.log('✅ Database initialization completed successfully!');
    console.log('\nNext steps:');
    console.log('1. Create admin user in Firebase Console:');
    console.log('   - Email: admin@eggbiz.com');
    console.log('   - Password: Admin@123');
    console.log('2. Deploy Firebase Rules: firebase deploy --only firestore:rules');
    console.log('3. Deploy Hosting: firebase deploy --only hosting');
    
  } catch (error) {
    console.error('❌ Error initializing database:', error);
    process.exit(1);
  }
}

initializeDatabase();