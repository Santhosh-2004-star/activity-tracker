const mongoose = require('mongoose');
require('dotenv').config();

async function testConnection() {
  console.log('🔄 Testing MongoDB Atlas connection...');
  console.log('Connection string:', process.env.MONGO_URI);
  
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('\n✅ SUCCESS! Connected to MongoDB Atlas');
    console.log('📊 Database:', mongoose.connection.name);
    console.log('🌐 Host:', mongoose.connection.host);
    await mongoose.disconnect();
    console.log('\n✅ Test completed successfully!');
  } catch (error) {
    console.error('\n❌ Connection failed:', error.message);
    console.log('\n💡 Troubleshooting:');
    console.log('1. Go to MongoDB Atlas → Network Access');
    console.log('2. Add your IP address or allow all (0.0.0.0/0)');
    console.log('3. Wait 1-2 minutes for changes to apply');
  }
}

testConnection();