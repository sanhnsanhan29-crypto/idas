const mongoose = require('mongoose');
require('dotenv').config();

async function checkCollections() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/idas');
    console.log('✅ Connected to MongoDB');
    
    const db = mongoose.connection.db;
    const dbName = db.databaseName;
    console.log(`📊 Database: ${dbName}`);
    
    // Check baseunits collection
    const baseUnitsCollection = db.collection('baseunits');
    const baseUnitsCount = await baseUnitsCollection.countDocuments();
    console.log(`\n🏭 Base Units Collection: ${baseUnitsCount} documents`);
    
    if (baseUnitsCount > 0) {
      const baseUnits = await baseUnitsCollection.find().toArray();
      console.log('📄 Base Units Data:');
      baseUnits.forEach(unit => {
        console.log(`  Base Unit ${unit.id}:`);
        console.log(`    Status: ${unit.status}`);
        console.log(`    Last Update: ${unit.lastUpdate}`);
        console.log(`    Temperatures: ${JSON.stringify(unit.temperatures)}`);
        console.log(`    Total Readings: ${unit.totalReadings}`);
        console.log(`    Valid Readings: ${unit.validReadings}`);
        console.log('    ---');
      });
    }
    
    // Check sensorreadings collection
    const sensorReadingsCollection = db.collection('sensorreadings');
    const sensorReadingsCount = await sensorReadingsCollection.countDocuments();
    console.log(`\n🌡️ Sensor Readings Collection: ${sensorReadingsCount} documents`);
    
    if (sensorReadingsCount > 0) {
      const recentReadings = await sensorReadingsCollection
        .find()
        .sort({ timestamp: -1 })
        .limit(5)
        .toArray();
      
      console.log('📄 Recent Sensor Readings:');
      recentReadings.forEach((reading, index) => {
        console.log(`  ${index + 1}. Base: ${reading.base}, Node: ${reading.node}`);
        console.log(`     Time: ${reading.timestamp}`);
        console.log(`     Temperatures: ${JSON.stringify(reading.temperatures)}`);
        console.log(`     Average: ${reading.averageTemperature}°C`);
        console.log(`     Valid Count: ${reading.validReadingCount}/6`);
        console.log('     ---');
      });
    } else {
      console.log('❌ No sensor readings found in database');
    }
    
    // Get collection statistics
    const collections = await db.listCollections().toArray();
    console.log('\n📁 All Collections:');
    for (const collection of collections) {
      const count = await db.collection(collection.name).countDocuments();
      console.log(`  - ${collection.name}: ${count} documents`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 MongoDB connection closed');
  }
}

checkCollections();
