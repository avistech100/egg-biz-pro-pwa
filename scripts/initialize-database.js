const admin = require('firebase-admin');
const serviceAccount = require('./service-account-key.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();
const auth = admin.auth();

async function initializeDatabase() {
  try {
    console.log('Starting database initialization...');
    
    // 1. 创建管理员用户
    const adminEmail = 'admin@eggbiz.com';
    const adminPassword = 'Admin@123456';
    
    let adminUser;
    try {
      adminUser = await auth.createUser({
        email: adminEmail,
        password: adminPassword,
        emailVerified: true,
        displayName: 'System Administrator'
      });
      console.log('Admin user created in Firebase Auth');
    } catch (error) {
      if (error.code === 'auth/email-already-exists') {
        console.log('Admin user already exists in Firebase Auth');
        // 获取现有用户
        adminUser = await auth.getUserByEmail(adminEmail);
      } else {
        throw error;
      }
    }
    
    // 2. 创建用户文档
    await db.collection('users').doc(adminUser.uid).set({
      name: 'System Administrator',
      email: adminEmail,
      role: 'admin',
      phone: '',
      branch: 'main',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      active: true,
      createdBy: 'system',
      lastLogin: null
    });
    
    console.log('Admin user document created');
    
    // 3. 初始化设置
    const defaultSettings = {
      pieces_per_crate: 30,
      selling_price_per_crate: 3000,
      selling_price_per_piece: 100,
      cost_per_crate: 2500,
      currency: '₦',
      business_name: 'Egg Business Pro',
      low_stock_threshold: 10,
      created_at: admin.firestore.FieldValue.serverTimestamp(),
      updated_at: admin.firestore.FieldValue.serverTimestamp()
    };
    
    await db.collection('settings').doc('pricing').set(defaultSettings);
    console.log('Pricing settings initialized');
    
    // 4. 初始化现金账户
    await db.collection('cash').doc('main').set({
      cash_at_hand: 100000,
      cash_in_wallet: 500000,
      total_cash: 600000,
      branch: 'main',
      last_updated: admin.firestore.FieldValue.serverTimestamp(),
      last_reconciled: admin.firestore.FieldValue.serverTimestamp()
    });
    
    console.log('Cash accounts initialized');
    
    // 5. 创建示例库存层（用于 FIFO）
    const stockLayers = [
      {
        layer_id: `layer_${Date.now()}_1`,
        egg_type: 'standard',
        pieces_added: 3000, // 100 crates
        cost_per_crate: 2500,
        cost_per_piece: 2500 / 30,
        added_by: adminUser.uid,
        added_by_name: 'System Administrator',
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        pieces_remaining: 3000,
        branch: 'main',
        status: 'active'
      },
      {
        layer_id: `layer_${Date.now()}_2`,
        egg_type: 'standard',
        pieces_added: 1500, // 50 crates
        cost_per_crate: 2600,
        cost_per_piece: 2600 / 30,
        added_by: adminUser.uid,
        added_by_name: 'System Administrator',
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        pieces_remaining: 1500,
        branch: 'main',
        status: 'active'
      }
    ];
    
    for (const layer of stockLayers) {
      await db.collection('stock_layers').doc(layer.layer_id).set(layer);
    }
    
    console.log('Stock layers initialized for FIFO');
    
    // 6. 初始化库存汇总
    await db.collection('inventory').doc('main_standard').set({
      egg_type: 'standard',
      total_pieces: 4500,
      total_crates: 150,
      pieces_per_crate: 30,
      last_updated: admin.firestore.FieldValue.serverTimestamp(),
      branch: 'main',
      valuation: (3000 * (2500/30)) + (1500 * (2600/30))
    });
    
    console.log('Inventory summary initialized');
    
    // 7. 创建活动日志
    await db.collection('activities').add({
      action: 'system_initialized',
      details: 'Database initialized with admin user and default settings',
      user_id: adminUser.uid,
      user_name: 'System Administrator',
      user_role: 'admin',
      branch: 'main',
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      reference: 'system_init'
    });
    
    console.log('\n✅ Database initialization completed successfully!');
    console.log('\n=== ADMIN CREDENTIALS ===');
    console.log('Email: admin@eggbiz.com');
    console.log('Password: Admin@123456');
    console.log('\n=== NEXT STEPS ===');
    console.log('1. Login with admin credentials');
    console.log('2. Create Manager and Sales users from Admin panel');
    console.log('3. Update pricing settings if needed');
    console.log('4. Start adding stock and making sales');
    
  } catch (error) {
    console.error('❌ Error initializing database:', error);
    process.exit(1);
  }
}

initializeDatabase();