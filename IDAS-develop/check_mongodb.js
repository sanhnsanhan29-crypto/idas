const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
async function checkDatabase() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/idas');
    console.log('✅ Connected to MongoDB');
    
    // Get database name
    const dbName = mongoose.connection.db.databaseName;
    console.log(`📊 Database: ${dbName}`);
    
    // List all collections
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log('\n📁 Collections in database:');
    collections.forEach(collection => {
      console.log(`  - ${collection.name}`);
    });
    
    // Check baseunits collection
    const baseUnitsCollection = mongoose.connection.db.collection('baseunits');
    const baseUnitsCount = await baseUnitsCollection.countDocuments();
    console.log(`\n🏭 Base Units Collection: ${baseUnitsCount} documents`);
    
    if (baseUnitsCount > 0) {
      const sampleBaseUnit = await baseUnitsCollection.findOne();
      console.log('📄 Sample Base Unit:');
      console.log(JSON.stringify(sampleBaseUnit, null, 2));
    }
    
    // Check sensorreadings collection
    const sensorReadingsCollection = mongoose.connection.db.collection('sensorreadings');
    const sensorReadingsCount = await sensorReadingsCollection.countDocuments();
    console.log(`\n🌡️ Sensor Readings Collection: ${sensorReadingsCount} documents`);
    
    if (sensorReadingsCount > 0) {
      const sampleReading = await sensorReadingsCollection.findOne();
      console.log('📄 Sample Sensor Reading:');
      console.log(JSON.stringify(sampleReading, null, 2));
    }
    
    // Get recent sensor readings
    const recentReadings = await sensorReadingsCollection
      .find()
      .sort({ timestamp: -1 })
      .limit(5)
      .toArray();
    
    if (recentReadings.length > 0) {
      console.log('\n🕒 Recent Sensor Readings:');
      recentReadings.forEach((reading, index) => {
        console.log(`${index + 1}. Base: ${reading.base}, Time: ${reading.timestamp}`);
        console.log(`   Temperatures: ${JSON.stringify(reading.temperatures)}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error connecting to MongoDB:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 MongoDB connection closed');
  }
}

checkDatabase();
