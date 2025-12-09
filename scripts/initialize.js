const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function initializeData() {
  try {
    console.log('Starting data initialization...');
    
    // Create admin user
    const adminUser = await admin.auth().createUser({
      email: 'admin@eggbiz.com',
      password: 'Admin@123',
      displayName: 'System Administrator'
    });
    
    await db.collection('users').doc(adminUser.uid).set({
      name: 'System Administrator',
      email: 'admin@eggbiz.com',
      role: 'admin',
      branch: 'main',
      active: true,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    // Create initial inventory
    const inventoryItems = [
      {
        eggType: 'standard',
        eggName: 'Standard Grade A',
        crates: 100,
        pieces: 0,
        pricePerCrate: 300,
        piecesPerCrate: 30,
        branch: 'main',
        lastUpdated: admin.firestore.FieldValue.serverTimestamp()
      },
      {
        eggType: 'premium',
        eggName: 'Premium Grade AA',
        crates: 50,
        pieces: 0,
        pricePerCrate: 350,
        piecesPerCrate: 30,
        branch: 'main',
        lastUpdated: admin.firestore.FieldValue.serverTimestamp()
      },
      {
        eggType: 'organic',
        eggName: 'Organic Free-range',
        crates: 30,
        pieces: 0,
        pricePerCrate: 400,
        piecesPerCrate: 30,
        branch: 'main',
        lastUpdated: admin.firestore.FieldValue.serverTimestamp()
      }
    ];
    
    for (const item of inventoryItems) {
      await db.collection('inventory').add(item);
    }
    
    // Create default settings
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
    
    // Create notification settings
    await db.collection('settings').doc('notifications').set({
      enablePush: true,
      enableEmail: true,
      notifyLowStock: true,
      notifyDebtDue: true,
      notifyNewSale: true,
      dailyReportTime: '18:00',
      debtReminderDays: 3,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    
    console.log('✅ Data initialization completed successfully!');
    console.log('Admin credentials:');
    console.log('Email: admin@eggbiz.com');
    console.log('Password: Admin@123');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error initializing data:', error);
    process.exit(1);
  }
}

initializeData();